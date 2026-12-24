<?php

namespace Modules\Logistik\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\BeritaLaporan;
use App\Services\AuditLogger;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Modules\Komoditas\Models\KomoditasHarga;
use Modules\Logistik\Http\Requests\LogistikRequest;
use Modules\Logistik\Models\KapalLogistik;
use Modules\Logistik\Models\PenerimaanPasokan;

class LogistikController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $scopedKawasan = $request->user()?->scopedKawasan();
        $search = $request->string('search')->trim()->toString();
        $status = $request->string('status')->trim()->toString();
        $kawasan = $scopedKawasan ?? $request->string('kawasan')->trim()->toString();

        $kapals = KapalLogistik::query()
            ->with(['updater:id,name,role'])
            ->withCount('penerimaanPasokans')
            ->when($search !== '', function (Builder $query) use ($search) {
                $query->where(function (Builder $q) use ($search) {
                    $q->where('kode_kapal', 'like', "%{$search}%")
                        ->orWhere('mmsi', 'like', "%{$search}%")
                        ->orWhere('kawasan', 'like', "%{$search}%")
                        ->orWhere('nama_kapal', 'like', "%{$search}%")
                        ->orWhere('koridor_trayek', 'like', "%{$search}%")
                        ->orWhere('rute_asal', 'like', "%{$search}%")
                        ->orWhere('rute_tujuan', 'like', "%{$search}%")
                        ->orWhere('lokasi_perairan', 'like', "%{$search}%")
                        ->orWhere('muatan_utama', 'like', "%{$search}%");
                });
            })
            ->when($status !== '', fn (Builder $query) => $query->where('status_pelayaran', $status))
            ->when($kawasan !== '', fn (Builder $query) => $query->where('kawasan', $kawasan))
            ->orderBy('eta_tiba')
            ->get();

        return response()->json($kapals);
    }

    public function show(Request $request, int|string $id): JsonResponse
    {
        $kapal = $this->findKapal($id);
        $this->authorizeKawasan($request, $kapal->kawasan);

        return response()->json($kapal->load(['updater:id,name,role', 'penerimaanPasokans.komoditas:id,nama_komoditas,wilayah']));
    }

    public function store(LogistikRequest $request): JsonResponse
    {
        $data = $request->validated();
        $kawasan = $data['kawasan'] ?? $request->user()?->scopedKawasan() ?? 'Kawasan Tengah';
        $this->authorizeKawasan($request, $kawasan);

        $data['kawasan'] = $kawasan;
        $data['updated_by'] = $request->user()?->id;
        $data['kecepatan_knot'] = $data['kecepatan_knot'] ?? 10.0;
        $data['haluan_derajat'] = $data['haluan_derajat'] ?? 45;
        $data['sumber_data'] = $data['sumber_data'] ?? 'Manual Petugas';
        $data['data_updated_at'] = now();

        $kapal = KapalLogistik::create($data)->load('updater:id,name,role');

        AuditLogger::log($request, 'logistik.created', 'KapalLogistik', $kapal->id, $kapal->kawasan, [
            'kode_kapal' => $kapal->kode_kapal,
        ]);

        return response()->json($kapal, 201);
    }

    public function update(LogistikRequest $request, int|string $id): JsonResponse
    {
        $kapal = $this->findKapal($id);
        $this->authorizeKawasan($request, $kapal->kawasan);

        $data = $request->validated();
        if (isset($data['kawasan'])) {
            $this->authorizeKawasan($request, $data['kawasan']);
        }
        $data['kawasan'] = $data['kawasan'] ?? $kapal->kawasan ?? 'Kawasan Tengah';
        $data['updated_by'] = $request->user()?->id;
        $data['data_updated_at'] = now();

        $kapal->update($data);

        AuditLogger::log($request, 'logistik.updated', 'KapalLogistik', $kapal->id, $kapal->kawasan, [
            'kode_kapal' => $kapal->kode_kapal,
            'status_pelayaran' => $kapal->status_pelayaran,
        ]);

        return response()->json($kapal->fresh()->load('updater:id,name,role'));
    }

    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $kapal = $this->findKapal($id);
        $this->authorizeKawasan($request, $kapal->kawasan);

        $kode = $kapal->kode_kapal;
        $kawasan = $kapal->kawasan;
        $idDeleted = $kapal->id;
        $kapal->delete();

        AuditLogger::log($request, 'logistik.deleted', 'KapalLogistik', $idDeleted, $kawasan, [
            'kode_kapal' => $kode,
        ]);

        return response()->json([
            'message' => 'Data kapal logistik berhasil dihapus.',
        ]);
    }

    public function penerimaanIndex(Request $request): JsonResponse
    {
        $scopedKawasan = $request->user()?->scopedKawasan();
        $kawasan = $scopedKawasan ?? $request->string('kawasan')->trim()->toString();

        $rows = PenerimaanPasokan::query()
            ->with([
                'kapal:id,kode_kapal,nama_kapal,rute_tujuan',
                'komoditas:id,nama_komoditas,wilayah,nama_gudang,satuan',
                'penerima:id,name,role',
            ])
            ->when($kawasan !== '', fn (Builder $q) => $q->where('kawasan', $kawasan))
            ->latest('diterima_at')
            ->get();

        return response()->json($rows);
    }

    public function terimaPasokan(Request $request, int|string $id): JsonResponse
    {
        $kapal = $this->findKapal($id);
        $this->authorizeKawasan($request, $kapal->kawasan);

        $validated = $request->validate([
            'komoditas_harga_id' => ['required', 'integer', 'exists:komoditas_hargas,id'],
            'jumlah_ton' => ['required', 'numeric', 'min:0.1', 'max:5000'],
            'nomor_referensi' => ['required', 'string', 'max:80', 'unique:penerimaan_pasokans,nomor_referensi'],
            'catatan' => ['nullable', 'string', 'max:500'],
            'publikasikan_berita' => ['sometimes', 'boolean'],
        ], [
            'nomor_referensi.unique' => 'Nomor referensi penerimaan sudah pernah dicatat (mencegah duplikasi pasokan).',
        ]);

        $komoditas = KomoditasHarga::findOrFail($validated['komoditas_harga_id']);
        $this->authorizeKawasan($request, $komoditas->kawasan);

        $jumlahTon = (float) $validated['jumlah_ton'];
        $kapasitas = (float) ($komoditas->kapasitas_gudang_ton ?: max(150.0, (float) $komoditas->stok_ton + $jumlahTon));
        $newStok = (float) $komoditas->stok_ton + $jumlahTon;

        if ($newStok > $kapasitas) {
            return response()->json([
                'message' => "Penerimaan {$jumlahTon} ton melebihi kapasitas gudang ({$kapasitas} ton).",
                'errors' => [
                    'jumlah_ton' => ["Total stok ({$newStok} ton) melebihi kapasitas maksimal gudang ({$kapasitas} ton)."],
                ],
            ], 422);
        }

        try {
            $result = DB::transaction(function () use ($kapal, $komoditas, $validated, $jumlahTon, $request) {
                // Lock row to prevent race conditions during concurrent supply receipts
                $lockedKomoditas = KomoditasHarga::whereKey($komoditas->id)->lockForUpdate()->firstOrFail();
                $kapasitas = (float) ($lockedKomoditas->kapasitas_gudang_ton ?: max(150.0, (float) $lockedKomoditas->stok_ton + $jumlahTon));
                $newStok = (float) $lockedKomoditas->stok_ton + $jumlahTon;

                if ($newStok > $kapasitas) {
                    abort(response()->json([
                        'message' => "Penerimaan {$jumlahTon} ton melebihi kapasitas gudang ({$kapasitas} ton).",
                        'errors' => [
                            'jumlah_ton' => ["Total stok ({$newStok} ton) melebihi kapasitas maksimal gudang ({$kapasitas} ton)."],
                        ],
                    ], 422));
                }

                $penerimaan = PenerimaanPasokan::create([
                    'kapal_logistik_id' => $kapal->id,
                    'komoditas_harga_id' => $lockedKomoditas->id,
                    'kawasan' => $lockedKomoditas->kawasan,
                    'wilayah' => $lockedKomoditas->wilayah,
                    'jumlah_ton' => $jumlahTon,
                    'nomor_referensi' => trim($validated['nomor_referensi']),
                    'diterima_oleh' => $request->user()->id,
                    'diterima_at' => now(),
                    'catatan' => $validated['catatan'] ?? null,
                ]);

                $konsumsi = max((float) ($lockedKomoditas->konsumsi_harian_ton ?: 6.0), 0.1);
                $ketahanan = (int) floor($newStok / $konsumsi);
                $statusStok = $ketahanan < 4 ? 'Kritis' : ($ketahanan <= 7 ? 'Waspada' : 'Aman');

                $lockedKomoditas->update([
                    'stok_ton' => $newStok,
                    'ketahanan_hari' => $ketahanan,
                    'status_stok' => $statusStok,
                    'sumber_data' => 'Penerimaan Terkonfirmasi',
                    'updated_by' => $request->user()->id,
                ]);

                $kapal->update([
                    'status_pelayaran' => 'Bersandar',
                    'persentase_progres' => 100,
                    'data_updated_at' => now(),
                    'updated_by' => $request->user()->id,
                ]);

                if ($request->boolean('publikasikan_berita', true)) {
                    $beritaPayload = [
                        'judul' => "Pasokan Tiba: {$kapal->nama_kapal} Bongkar {$jumlahTon} Ton {$lockedKomoditas->nama_komoditas} di {$lockedKomoditas->wilayah}",
                        'kategori' => 'Info Pelayaran',
                        'kawasan' => $lockedKomoditas->kawasan,
                        'wilayah' => $lockedKomoditas->wilayah,
                        'ringkasan' => "Penerimaan pasokan terkonfirmasi (Ref: {$penerimaan->nomor_referensi}). Stok {$lockedKomoditas->nama_gudang} bertambah menjadi {$newStok} ton ({$ketahanan} hari).",
                        'isi_lengkap' => "Kapal {$kapal->nama_kapal} telah tiba dan membongkar {$jumlahTon} ton {$lockedKomoditas->nama_komoditas} di {$lockedKomoditas->wilayah}. Nomor referensi penerimaan: {$penerimaan->nomor_referensi}. Stok gudang diperbarui menjadi {$newStok} ton (cukup sekitar {$ketahanan} hari).",
                        'dampak_sebelum' => null,
                        'dampak_sesudah' => null,
                        'jumlah_aduan_terkait' => 0,
                        'sumber' => $request->user()->instansi ?: 'Perum BULOG & Koordinator Tol Laut',
                        'tanggal_terbit' => now()->toDateString(),
                    ];
                    DB::afterCommit(fn () => BeritaLaporan::create($beritaPayload));
                }

                return [
                    'penerimaan' => $penerimaan->load(['kapal:id,kode_kapal,nama_kapal', 'komoditas:id,nama_komoditas,wilayah,stok_ton,ketahanan_hari,status_stok', 'penerima:id,name,role']),
                    'komoditas' => $lockedKomoditas->fresh(),
                    'kapal' => $kapal->fresh(),
                ];
            });
        } catch (QueryException $e) {
            $sqlState = (string) ($e->errorInfo[0] ?? $e->getCode());
            if (in_array($sqlState, ['23000', '23505'], true)) {
                return response()->json([
                    'message' => 'Nomor referensi penerimaan sudah pernah dicatat (mencegah duplikasi pasokan paralel).',
                ], 409);
            }
            throw $e;
        }

        AuditLogger::log($request, 'pasokan.diterima', 'PenerimaanPasokan', $result['penerimaan']->id, $komoditas->kawasan, [
            'nomor_referensi' => $result['penerimaan']->nomor_referensi,
            'jumlah_ton' => $jumlahTon,
            'kapal_id' => $kapal->id,
            'komoditas_id' => $komoditas->id,
        ]);

        return response()->json([
            'message' => 'Penerimaan pasokan berhasil dikonfirmasi dan stok gudang diperbarui.',
            ...$result,
        ], 201);
    }

    private function authorizeKawasan(Request $request, ?string $kawasan): void
    {
        if (! $request->user()?->canAccessKawasan($kawasan)) {
            abort(403, 'Anda tidak memiliki akses untuk armada di luar wilayah penugasan Anda.');
        }
    }

    private function findKapal(int|string $id): KapalLogistik
    {
        $kapal = KapalLogistik::find($id);

        if (! $kapal) {
            abort(404, 'Data kapal logistik tidak ditemukan.');
        }

        return $kapal;
    }
}
