<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BeritaLaporan;
use App\Services\AuditLogger;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\AduanHarga\Models\AduanStatusHistory;
use Modules\Komoditas\Models\KomoditasHarga;
use Modules\Logistik\Models\KapalLogistik;

class NusaChainApiController extends Controller
{
    public function summary(Request $request): JsonResponse
    {
        $kawasan = $request->string('kawasan')->trim()->toString();

        $kapals = KapalLogistik::query()
            ->when($kawasan !== '', fn (Builder $query) => $query->where('kawasan', $kawasan))
            ->orderBy('eta_tiba')
            ->get()
            ->makeHidden(['latitude', 'longitude', 'mmsi', 'kecepatan_knot', 'haluan_derajat']);
        $komoditas = KomoditasHarga::query()
            ->when($kawasan !== '', fn (Builder $query) => $query->where('kawasan', $kawasan))
            ->get();

        $kapalTertunda = $kapals->where('status_pelayaran', 'Tertunda Cuaca')->first();
        $nextKapal = $kapalTertunda ?? $kapals->first();
        $topDisparitas = $komoditas->sortByDesc('persen_disparitas')->first();

        return response()->json([
            'ews_level' => $kapalTertunda ? 'waspada' : 'normal',
            'ews_title' => $kapalTertunda
                ? 'Pengiriman Pasokan Tertunda Sementara'
                : 'Distribusi Pasokan Berjalan Normal',
            'ews_description' => $kapalTertunda
                ? "Pengiriman {$kapalTertunda->nama_kapal} menuju {$kapalTertunda->rute_tujuan} mengalami penundaan. Pantau perkiraan pasokan tiba dan stok wilayah."
                : 'Pasokan pangan ke wilayah pantauan dalam pengiriman sesuai jadwal.',
            'total_kapal' => $kapals->count(),
            'kapal_tertunda' => $kapals->where('status_pelayaran', 'Tertunda Cuaca')->count(),
            'komoditas_diatas_het' => $komoditas->filter(fn ($c) => $c->selisih_het > 0)->count(),
            'ketahanan_terendah_hari' => $komoditas->min('ketahanan_hari') ?? 0,
            'total_aduan' => AduanHarga::query()->when($kawasan !== '', fn (Builder $query) => $query->where('kawasan', $kawasan))->count(),
            'next_vessel' => $nextKapal,
            'top_disparity' => $topDisparitas,
            'sumber_data' => 'Data Terverifikasi Petugas NusaChain',
            'generated_at' => now()->toIso8601String(),
        ]);
    }

    public function logistik(Request $request): JsonResponse
    {
        $status = $request->string('status')->trim()->toString();
        $kawasan = $request->string('kawasan')->trim()->toString();

        $rows = KapalLogistik::query()
            ->when($status !== '', fn (Builder $query) => $query->where('status_pelayaran', $status))
            ->when($kawasan !== '', fn (Builder $query) => $query->where('kawasan', $kawasan))
            ->orderBy('eta_tiba')
            ->get()
            ->makeHidden(['latitude', 'longitude', 'mmsi', 'kecepatan_knot', 'haluan_derajat']);

        return response()->json($rows);
    }

    public function komoditas(Request $request): JsonResponse
    {
        $wilayah = $request->string('wilayah')->trim()->toString();
        $kawasan = $request->string('kawasan')->trim()->toString();
        $zonaHet = $request->string('zona_het')->trim()->toString();
        $search = $request->string('search')->trim()->toString();

        $rows = KomoditasHarga::query()
            ->with(['histories' => fn ($q) => $q->orderByDesc('recorded_at')->limit(14)])
            ->when($wilayah !== '', fn (Builder $query) => $query->where('wilayah', $wilayah))
            ->when($kawasan !== '', fn (Builder $query) => $query->where('kawasan', $kawasan))
            ->when($zonaHet !== '', fn (Builder $query) => $query->where('zona_het', $zonaHet))
            ->when($search !== '', function (Builder $query) use ($search) {
                $query->where(function (Builder $q) use ($search) {
                    $q->where('nama_komoditas', 'like', "%{$search}%")
                        ->orWhere('wilayah', 'like', "%{$search}%")
                        ->orWhere('provinsi', 'like', "%{$search}%")
                        ->orWhere('kawasan', 'like', "%{$search}%");
                });
            })
            ->orderBy('ketahanan_hari')
            ->get();

        $rows->each(function (KomoditasHarga $item) {
            $sorted = $item->histories->sortBy('recorded_at')->values();
            $item->setRelation('histories', $sorted);
        });

        return response()->json($rows);
    }

    public function aduanIndex(Request $request): JsonResponse
    {
        $kawasan = $request->string('kawasan')->trim()->toString();

        $rows = AduanHarga::query()
            ->when($kawasan !== '', fn (Builder $query) => $query->where('kawasan', $kawasan))
            ->latest()
            ->get()
            ->makeHidden([
                'no_telepon_pelapor',
                'foto_url',
                'bukti_tindak_lanjut_url',
                'catatan_disposisi',
                'catatan_investigasi',
                'alasan_penolakan',
                'user_id',
                'verified_by',
                'assigned_to',
                'client_submission_id',
            ]);

        return response()->json($rows);
    }

    public function berita(Request $request): JsonResponse
    {
        $kawasan = $request->string('kawasan')->trim()->toString();

        $rows = BeritaLaporan::query()
            ->when($kawasan !== '', fn (Builder $query) => $query->where('kawasan', $kawasan))
            ->orderByDesc('tanggal_terbit')
            ->orderByDesc('id')
            ->get();

        return response()->json($rows);
    }

    public function beritaShow(int|string $id): JsonResponse
    {
        $berita = BeritaLaporan::find($id);

        if (! $berita) {
            abort(404, 'Berita tidak ditemukan.');
        }

        return response()->json($berita);
    }

    public function aduanStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'client_submission_id' => ['nullable', 'string', 'max:100'],
            'nama_pelapor' => ['required', 'string', 'max:100'],
            'no_telepon_pelapor' => ['nullable', 'string', 'max:25'],
            'kawasan' => ['nullable', 'string', 'max:40'],
            'provinsi' => ['nullable', 'string', 'max:80'],
            'wilayah' => ['required', 'string', 'max:100'],
            'lokasi_pasar' => ['required', 'string', 'max:150'],
            'nama_komoditas' => ['required', 'string', 'max:120'],
            'komoditas_id' => ['nullable', 'integer', 'exists:komoditas_hargas,id'],
            'harga_dilaporkan' => ['required', 'integer', 'min:100'],
            'het_acuan' => ['nullable', 'integer', 'min:100'],
            'reported_at' => ['nullable', 'date'],
            'keterangan' => ['nullable', 'string', 'max:1000'],
            'foto_bukti' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'mimetypes:image/jpeg,image/png,image/webp,application/pdf', 'max:5120'],
        ]);

        // Idempotency: cegah duplikasi & konflik isi saat antrean offline dikirim ulang
        if (! empty($validated['client_submission_id'])) {
            $existing = AduanHarga::query()
                ->where('client_submission_id', $validated['client_submission_id'])
                ->first();

            if ($existing) {
                $samePayload = strcasecmp(trim($existing->lokasi_pasar), trim($validated['lokasi_pasar'])) === 0
                    && strcasecmp(trim($existing->nama_komoditas), trim($validated['nama_komoditas'])) === 0
                    && (int) $existing->harga_dilaporkan === (int) $validated['harga_dilaporkan'];

                if (! $samePayload) {
                    return response()->json([
                        'message' => 'ID pengiriman sudah digunakan untuk laporan berbeda dan tidak boleh menimpa data sebelumnya.',
                    ], 409);
                }

                return response()->json([
                    'message' => 'Laporan sudah pernah diterima sebelumnya.',
                    'duplicate' => true,
                    'data' => $existing->makeHidden(['no_telepon_pelapor', 'foto_url', 'bukti_tindak_lanjut_url']),
                ], 200);
            }
        }

        $matchedKomoditas = ! empty($validated['komoditas_id'])
            ? KomoditasHarga::find($validated['komoditas_id'])
            : (KomoditasHarga::query()
                ->where('wilayah', $validated['wilayah'])
                ->where('nama_komoditas', $validated['nama_komoditas'])
                ->first()
                ?? KomoditasHarga::query()->where('wilayah', $validated['wilayah'])->first()
                ?? KomoditasHarga::query()->where('nama_komoditas', $validated['nama_komoditas'])->first());

        $reportedAt = $validated['reported_at'] ?? null;
        $data = collect($validated)->except(['foto_bukti', 'reported_at'])->toArray();
        $data['status_verifikasi'] = 'Menunggu Verifikasi';
        $data['user_id'] = $request->user()?->id;
        $data['komoditas_id'] = $data['komoditas_id'] ?? $matchedKomoditas?->id;
        $data['kawasan'] = $data['kawasan'] ?? $matchedKomoditas?->kawasan ?? 'Kawasan Tengah';
        $data['provinsi'] = $data['provinsi'] ?? $matchedKomoditas?->provinsi;

        // Otoritatif: selalu gunakan HET resmi dari backend jika komoditas terdaftar
        if ($matchedKomoditas) {
            $data['het_acuan'] = (int) $matchedKomoditas->het_resmi;
        } elseif (empty($data['het_acuan'])) {
            return response()->json([
                'message' => 'Komoditas belum memiliki harga acuan resmi di wilayah ini.',
                'errors' => [
                    'nama_komoditas' => ['Komoditas tidak ditemukan pada daftar harga acuan resmi.'],
                ],
            ], 422);
        }

        if ($request->hasFile('foto_bukti')) {
            $file = $request->file('foto_bukti');
            $data['foto_bukti'] = $file->store('bukti_harga', 'local');
            $data['nama_foto'] = $file->getClientOriginalName();
        }

        $aduan = DB::transaction(function () use ($data, $reportedAt) {
            $created = AduanHarga::create($data);

            $note = 'Laporan diterima dari masyarakat melalui aplikasi publik.';
            if ($reportedAt) {
                $note .= " Waktu pencatatan offline perangkat: {$reportedAt}.";
            }

            AduanStatusHistory::create([
                'aduan_harga_id' => $created->id,
                'user_id' => $created->user_id,
                'from_status' => null,
                'to_status' => 'Menunggu Verifikasi',
                'catatan' => $note,
                'created_at' => now(),
            ]);

            return $created;
        });

        AuditLogger::log($request, 'aduan.public_submitted', 'AduanHarga', $aduan->id, $aduan->kawasan, [
            'kode_tiket' => $aduan->kode_tiket,
            'has_foto' => $aduan->has_foto,
            'wilayah' => $aduan->wilayah,
        ]);

        return response()->json([
            'message' => 'Aduan harga berhasil dikirim dan masuk ke Command Center.',
            'duplicate' => false,
            'data' => $aduan->makeHidden(['no_telepon_pelapor', 'foto_url', 'bukti_tindak_lanjut_url']),
        ], 201);
    }
}
