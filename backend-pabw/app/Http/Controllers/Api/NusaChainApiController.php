<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BeritaLaporan;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Modules\AduanHarga\Models\AduanHarga;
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
            ->get();
        $komoditas = KomoditasHarga::query()
            ->when($kawasan !== '', fn (Builder $query) => $query->where('kawasan', $kawasan))
            ->get();

        $kapalTertunda = $kapals->where('status_pelayaran', 'Tertunda Cuaca')->first();
        $nextKapal = $kapalTertunda ?? $kapals->first();
        $topDisparitas = $komoditas->sortByDesc('persen_disparitas')->first();
        $maxGelombang = $kapals->max('tinggi_gelombang_m') ?? 1.0;

        return response()->json([
            'ews_level' => $kapalTertunda ? 'waspada' : 'normal',
            'ews_title' => $kapalTertunda
                ? 'Status Waspada Tingkat II · Gelombang '.number_format($maxGelombang, 1).' m'
                : 'Status Logistik Normal · Pelayaran Lancar',
            'ews_description' => $kapalTertunda
                ? "{$kapalTertunda->nama_kapal} menuju {$kapalTertunda->rute_tujuan} tertahan sementara. {$kapalTertunda->catatan}"
                : 'Seluruh kapal logistik Tol Laut berlayar sesuai jadwal dan stok wilayah aman.',
            'total_kapal' => $kapals->count(),
            'kapal_tertunda' => $kapals->where('status_pelayaran', 'Tertunda Cuaca')->count(),
            'komoditas_diatas_het' => $komoditas->filter(fn ($c) => $c->selisih_het > 0)->count(),
            'ketahanan_terendah_hari' => $komoditas->min('ketahanan_hari') ?? 0,
            'total_aduan' => AduanHarga::query()->when($kawasan !== '', fn (Builder $query) => $query->where('kawasan', $kawasan))->count(),
            'next_vessel' => $nextKapal,
            'top_disparity' => $topDisparitas,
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
            ->get();

        return response()->json($rows);
    }

    public function komoditas(Request $request): JsonResponse
    {
        $wilayah = $request->string('wilayah')->trim()->toString();
        $kawasan = $request->string('kawasan')->trim()->toString();
        $zonaHet = $request->string('zona_het')->trim()->toString();
        $search = $request->string('search')->trim()->toString();

        $rows = KomoditasHarga::query()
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

        return response()->json($rows);
    }

    public function aduanIndex(Request $request): JsonResponse
    {
        $kawasan = $request->string('kawasan')->trim()->toString();

        $rows = AduanHarga::query()
            ->with('user:id,name,email')
            ->when($kawasan !== '', fn (Builder $query) => $query->where('kawasan', $kawasan))
            ->latest()
            ->get()
            ->makeHidden('no_telepon_pelapor');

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
            'nama_pelapor' => ['required', 'string', 'max:100'],
            'no_telepon_pelapor' => ['nullable', 'string', 'max:25'],
            'kawasan' => ['nullable', 'string', 'max:40'],
            'provinsi' => ['nullable', 'string', 'max:80'],
            'wilayah' => ['required', 'string', 'max:100'],
            'lokasi_pasar' => ['required', 'string', 'max:150'],
            'nama_komoditas' => ['required', 'string', 'max:120'],
            'komoditas_id' => ['nullable', 'integer', 'exists:komoditas_hargas,id'],
            'harga_dilaporkan' => ['required', 'integer', 'min:100'],
            'het_acuan' => ['required', 'integer', 'min:100'],
            'keterangan' => ['nullable', 'string', 'max:1000'],
            'foto_bukti' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);

        $data = collect($validated)->except('foto_bukti')->toArray();
        $data['status_verifikasi'] = 'Menunggu Verifikasi';
        $data['user_id'] = $request->user()?->id;

        $matchedKomoditas = ! empty($data['komoditas_id'])
            ? KomoditasHarga::find($data['komoditas_id'])
            : (KomoditasHarga::query()
                ->where('wilayah', $data['wilayah'])
                ->where('nama_komoditas', $data['nama_komoditas'])
                ->first()
                ?? KomoditasHarga::query()->where('wilayah', $data['wilayah'])->first()
                ?? KomoditasHarga::query()->where('nama_komoditas', $data['nama_komoditas'])->first());

        $data['komoditas_id'] = $data['komoditas_id'] ?? $matchedKomoditas?->id;
        $data['kawasan'] = $data['kawasan'] ?? $matchedKomoditas?->kawasan ?? 'Kawasan Tengah';
        $data['provinsi'] = $data['provinsi'] ?? $matchedKomoditas?->provinsi;

        if ($request->hasFile('foto_bukti')) {
            $file = $request->file('foto_bukti');
            $data['foto_bukti'] = $file->store('bukti_harga', 'local');
            $data['nama_foto'] = $file->getClientOriginalName();
        }

        $aduan = AduanHarga::create($data)->load('user:id,name,email');

        return response()->json([
            'message' => 'Aduan harga berhasil dikirim dan masuk ke Command Center.',
            'data' => $aduan,
        ], 201);
    }
}
