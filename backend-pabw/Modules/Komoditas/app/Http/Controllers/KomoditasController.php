<?php

namespace Modules\Komoditas\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\BeritaLaporan;
use App\Services\AuditLogger;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Modules\Komoditas\Http\Requests\KomoditasRequest;
use Modules\Komoditas\Models\KomoditasHarga;
use Modules\Komoditas\Models\KomoditasHargaHistory;

class KomoditasController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $scopedKawasan = $request->user()?->scopedKawasan();
        $search = $request->string('search')->trim()->toString();
        $wilayah = $request->string('wilayah')->trim()->toString();
        $kawasan = $scopedKawasan ?? $request->string('kawasan')->trim()->toString();
        $provinsi = $request->string('provinsi')->trim()->toString();
        $zonaHet = $request->string('zona_het')->trim()->toString();
        $status = $request->string('status')->trim()->toString();
        $perPage = $request->integer('per_page');

        $query = KomoditasHarga::query()
            ->with([
                'updater:id,name,role',
                'histories' => fn ($q) => $q->orderByDesc('recorded_at')->limit(14),
            ])
            ->when($search !== '', function (Builder $query) use ($search) {
                $query->where(function (Builder $q) use ($search) {
                    $q->where('nama_komoditas', 'like', "%{$search}%")
                        ->orWhere('kawasan', 'like', "%{$search}%")
                        ->orWhere('provinsi', 'like', "%{$search}%")
                        ->orWhere('zona_het', 'like', "%{$search}%")
                        ->orWhere('wilayah', 'like', "%{$search}%")
                        ->orWhere('nama_gudang', 'like', "%{$search}%")
                        ->orWhere('nomor_sk_bapanas', 'like', "%{$search}%");
                });
            })
            ->when($wilayah !== '', fn (Builder $query) => $query->where('wilayah', $wilayah))
            ->when($kawasan !== '', fn (Builder $query) => $query->where('kawasan', $kawasan))
            ->when($provinsi !== '', fn (Builder $query) => $query->where('provinsi', $provinsi))
            ->when($zonaHet !== '', fn (Builder $query) => $query->where('zona_het', $zonaHet))
            ->when($status !== '', fn (Builder $query) => $query->where('status_stok', $status))
            ->orderBy('ketahanan_hari');

        if ($perPage > 0) {
            return response()->json($query->paginate(min($perPage, 100)));
        }

        $komoditasList = $query->get();
        $komoditasList->each(function (KomoditasHarga $item) {
            $item->setRelation('histories', $item->histories->sortBy('recorded_at')->values());
        });

        return response()->json($komoditasList);
    }

    public function show(Request $request, int|string $id): JsonResponse
    {
        $item = $this->findKomoditas($id);
        $this->authorizeKawasan($request, $item->kawasan);

        return response()->json($item->load(['updater:id,name,role', 'histories']));
    }

    public function store(KomoditasRequest $request): JsonResponse
    {
        $data = $request->validated();
        $kawasan = $data['kawasan'] ?? $request->user()?->scopedKawasan() ?? 'Kawasan Tengah';
        $this->authorizeKawasan($request, $kawasan);

        $data['updated_by'] = $request->user()?->id;
        $data['kawasan'] = $kawasan;
        $data['provinsi'] = $data['provinsi'] ?? 'Nusa Tenggara Timur';
        $data['zona_het'] = $data['zona_het'] ?? 'Zona 2';
        $data['jenis_harga_acuan'] = $data['jenis_harga_acuan'] ?? 'HET';
        $data['sumber_data'] = $data['sumber_data'] ?? 'Manual Petugas';
        $data['nama_gudang'] = $data['nama_gudang'] ?? 'Gudang Bulog '.$data['wilayah'];
        $data['kapasitas_gudang_ton'] = $data['kapasitas_gudang_ton'] ?? max(150.0, (float) $data['stok_ton']);
        $data['konsumsi_harian_ton'] = $data['konsumsi_harian_ton'] ?? 6.0;
        $data['nomor_sk_bapanas'] = $data['nomor_sk_bapanas'] ?? "Perbadan Pangan No. 5/2024 ({$data['zona_het']})";
        $data['sumber_harga'] = $data['sumber_harga'] ?? 'Input Petugas Disperindag';
        $data['tanggal_berlaku_acuan'] = $data['tanggal_berlaku_acuan'] ?? now()->toDateString();

        if (! isset($data['ketahanan_hari'])) {
            $data['ketahanan_hari'] = (int) floor($data['stok_ton'] / max((float) $data['konsumsi_harian_ton'], 0.1));
        }

        if (! isset($data['status_stok'])) {
            $data['status_stok'] = $this->deriveStatusStok((int) $data['ketahanan_hari']);
        }

        $item = DB::transaction(function () use ($data, $request) {
            $created = KomoditasHarga::create($data);

            KomoditasHargaHistory::create([
                'komoditas_harga_id' => $created->id,
                'harga_pasar' => $created->harga_pasar,
                'het_resmi' => $created->het_resmi,
                'jenis_harga_acuan' => $created->jenis_harga_acuan,
                'sumber_data' => $created->sumber_data,
                'updated_by' => $request->user()?->id,
                'catatan' => 'Pencatatan awal komoditas.',
                'recorded_at' => now(),
            ]);

            return $created;
        });

        AuditLogger::log($request, 'komoditas.created', 'KomoditasHarga', $item->id, $item->kawasan, [
            'nama_komoditas' => $item->nama_komoditas,
            'wilayah' => $item->wilayah,
            'het_resmi' => $item->het_resmi,
        ]);

        return response()->json($item->load(['updater:id,name,role', 'histories']), 201);
    }

    public function update(KomoditasRequest $request, int|string $id): JsonResponse
    {
        $item = $this->findKomoditas($id);
        $this->authorizeKawasan($request, $item->kawasan);

        $oldHet = (int) $item->het_resmi;
        $oldHarga = (int) $item->harga_pasar;
        $data = collect($request->validated())
            ->except([
                'publikasikan_berita_het',
                'alasan_perubahan_het',
                'judul_berita_het',
                'ringkasan_berita_het',
                'isi_berita_het',
            ])
            ->toArray();

        if (isset($data['kawasan'])) {
            $this->authorizeKawasan($request, $data['kawasan']);
        }

        $data['updated_by'] = $request->user()?->id;

        if (! isset($data['ketahanan_hari']) && (isset($data['stok_ton']) || isset($data['konsumsi_harian_ton']))) {
            $stok = (float) ($data['stok_ton'] ?? $item->stok_ton);
            $konsumsi = max((float) ($data['konsumsi_harian_ton'] ?? $item->konsumsi_harian_ton ?: 6.0), 0.1);
            $data['ketahanan_hari'] = (int) floor($stok / $konsumsi);
        }

        if (! isset($data['status_stok']) && isset($data['ketahanan_hari'])) {
            $data['status_stok'] = $this->deriveStatusStok((int) $data['ketahanan_hari']);
        }

        [$fresh, $berita] = DB::transaction(function () use ($item, $data, $oldHet, $oldHarga, $request) {
            $item->update($data);
            $updated = $item->fresh();

            if ((int) $updated->het_resmi !== $oldHet || (int) $updated->harga_pasar !== $oldHarga) {
                KomoditasHargaHistory::create([
                    'komoditas_harga_id' => $updated->id,
                    'harga_pasar' => $updated->harga_pasar,
                    'het_resmi' => $updated->het_resmi,
                    'jenis_harga_acuan' => $updated->jenis_harga_acuan ?? 'HET',
                    'sumber_data' => $updated->sumber_data ?? 'Manual Petugas',
                    'updated_by' => $request->user()?->id,
                    'catatan' => trim((string) $request->input('alasan_perubahan_het', 'Pembaruan harga/acuan oleh petugas.')),
                    'recorded_at' => now(),
                ]);
            }

            $published = null;
            if ($request->boolean('publikasikan_berita_het') && (int) $updated->het_resmi !== $oldHet) {
                $arah = $updated->het_resmi > $oldHet ? 'Naik' : 'Turun';
                $oldFmt = 'Rp '.number_format($oldHet, 0, ',', '.').'/'.$updated->satuan;
                $newFmt = 'Rp '.number_format($updated->het_resmi, 0, ',', '.').'/'.$updated->satuan;
                $alasan = trim((string) $request->input('alasan_perubahan_het', ''));
                $jenisAcuan = $updated->jenis_harga_acuan ?? 'HET';

                $judul = filled($request->input('judul_berita_het'))
                    ? trim((string) $request->input('judul_berita_het'))
                    : "Penyesuaian {$jenisAcuan} {$updated->nama_komoditas} di {$updated->wilayah}: {$arah} menjadi {$newFmt}";

                $ringkasan = filled($request->input('ringkasan_berita_het'))
                    ? trim((string) $request->input('ringkasan_berita_het'))
                    : "{$jenisAcuan} resmi {$updated->nama_komoditas} ({$updated->zona_het}) disesuaikan dari {$oldFmt} menjadi {$newFmt}. Alasan: {$alasan}";

                $isiLengkap = filled($request->input('isi_berita_het'))
                    ? trim((string) $request->input('isi_berita_het'))
                    : "Pemerintah melalui pembaruan acuan regulasi ({$updated->nomor_sk_bapanas}) menetapkan penyesuaian {$jenisAcuan} {$updated->nama_komoditas} wilayah {$updated->wilayah}, {$updated->provinsi} ({$updated->zona_het}) dari {$oldFmt} menjadi {$newFmt}.\n\nAlasan penyesuaian: {$alasan}\n\nMasyarakat diimbau melaporkan melalui aplikasi NusaChain apabila menemukan penjualan jauh di atas harga acuan terbaru.";

                $published = BeritaLaporan::create([
                    'judul' => $judul,
                    'kategori' => 'Penyesuaian HET',
                    'kawasan' => $updated->kawasan ?? 'Kawasan Tengah',
                    'wilayah' => $updated->wilayah,
                    'ringkasan' => $ringkasan,
                    'isi_lengkap' => $isiLengkap,
                    'dampak_sebelum' => "{$jenisAcuan} {$oldFmt}",
                    'dampak_sesudah' => "{$jenisAcuan} {$newFmt}",
                    'jumlah_aduan_terkait' => 0,
                    'sumber' => $request->user()->instansi ?: 'Disperindag & Satgas Pangan',
                    'tanggal_terbit' => now()->toDateString(),
                ]);
            }

            return [$updated, $published];
        });

        AuditLogger::log($request, 'komoditas.updated', 'KomoditasHarga', $fresh->id, $fresh->kawasan, [
            'old_het' => $oldHet,
            'new_het' => $fresh->het_resmi,
            'old_harga' => $oldHarga,
            'new_harga' => $fresh->harga_pasar,
        ]);

        $fresh->load(['updater:id,name,role', 'histories']);

        return response()->json($berita ? [...$fresh->toArray(), 'berita_terbit' => $berita] : $fresh);
    }

    /**
     * Endpoint khusus Petugas Logistik & Admin: update volume stok fisik gudang penyangga (UC-07).
     */
    public function updateStok(Request $request, int|string $id): JsonResponse
    {
        $item = $this->findKomoditas($id);
        $this->authorizeKawasan($request, $item->kawasan);

        $validated = $request->validate([
            'nama_gudang' => ['sometimes', 'required', 'string', 'max:120'],
            'kapasitas_gudang_ton' => ['sometimes', 'required', 'numeric', 'min:1'],
            'konsumsi_harian_ton' => ['sometimes', 'required', 'numeric', 'min:0.1'],
            'stok_ton' => ['required', 'numeric', 'min:0'],
        ], [
            'stok_ton.required' => 'Volume stok fisik wajib diisi.',
            'stok_ton.min' => 'Volume stok fisik tidak boleh negatif.',
        ]);

        $kapasitas = (float) ($validated['kapasitas_gudang_ton'] ?? $item->kapasitas_gudang_ton);
        $stok = (float) $validated['stok_ton'];
        $konsumsi = max((float) ($validated['konsumsi_harian_ton'] ?? $item->konsumsi_harian_ton ?: 6.0), 0.1);

        if ($stok > $kapasitas) {
            return response()->json([
                'message' => "Angka stok tidak valid atau melebihi kapasitas maksimal gudang ({$kapasitas} ton).",
                'errors' => [
                    'stok_ton' => ["Melebihi kapasitas maksimal gudang ({$kapasitas} ton)."],
                ],
            ], 422);
        }

        $oldStok = (float) $item->stok_ton;
        $ketahananHari = (int) floor($stok / $konsumsi);

        $item->update([
            'nama_gudang' => $validated['nama_gudang'] ?? $item->nama_gudang,
            'kapasitas_gudang_ton' => $kapasitas,
            'konsumsi_harian_ton' => $konsumsi,
            'stok_ton' => $stok,
            'ketahanan_hari' => $ketahananHari,
            'status_stok' => $this->deriveStatusStok($ketahananHari),
            'sumber_data' => 'Manual Petugas',
            'updated_by' => $request->user()->id,
        ]);

        AuditLogger::log($request, 'stok.updated', 'KomoditasHarga', $item->id, $item->kawasan, [
            'old_stok_ton' => $oldStok,
            'new_stok_ton' => $stok,
            'ketahanan_hari' => $ketahananHari,
        ]);

        return response()->json($item->fresh()->load('updater:id,name,role'));
    }

    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $item = $this->findKomoditas($id);
        $this->authorizeKawasan($request, $item->kawasan);

        $itemId = $item->id;
        $kawasan = $item->kawasan;
        $nama = $item->nama_komoditas;
        $item->delete();

        AuditLogger::log($request, 'komoditas.deleted', 'KomoditasHarga', $itemId, $kawasan, [
            'nama_komoditas' => $nama,
        ]);

        return response()->json([
            'message' => 'Data komoditas berhasil dihapus.',
        ]);
    }

    private function authorizeKawasan(Request $request, ?string $kawasan): void
    {
        if (! $request->user()?->canAccessKawasan($kawasan)) {
            abort(403, 'Anda tidak memiliki akses untuk komoditas di luar wilayah penugasan Anda.');
        }
    }

    private function findKomoditas(int|string $id): KomoditasHarga
    {
        $item = KomoditasHarga::find($id);

        if (! $item) {
            abort(404, 'Data komoditas tidak ditemukan.');
        }

        return $item;
    }

    private function deriveStatusStok(int $ketahananHari): string
    {
        if ($ketahananHari < 4) {
            return 'Kritis';
        }
        if ($ketahananHari <= 7) {
            return 'Waspada';
        }

        return 'Aman';
    }
}
