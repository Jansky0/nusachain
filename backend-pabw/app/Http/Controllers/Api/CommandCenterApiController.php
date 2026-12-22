<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BeritaLaporan;
use App\Models\PeringatanKrisisLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\Komoditas\Models\KomoditasHarga;
use Modules\Logistik\Models\KapalLogistik;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CommandCenterApiController extends Controller
{
    public function overview(): JsonResponse
    {
        $kapals = KapalLogistik::query()->orderBy('eta_tiba')->get();
        $komoditas = KomoditasHarga::query()->orderBy('ketahanan_hari')->get();
        $aduans = AduanHarga::query()->get();

        $kapalTertunda = $kapals->where('status_pelayaran', 'Tertunda Cuaca')->values();
        $kapalBerlayar = $kapals->where('status_pelayaran', 'Berlayar')->count();
        $kapalBersandar = $kapals->where('status_pelayaran', 'Bersandar')->count();
        $maxGelombang = (float) ($kapals->max('tinggi_gelombang_m') ?? 0.0);
        $ketahananTerendah = (int) ($komoditas->min('ketahanan_hari') ?? 0);
        $totalStokTon = round((float) $komoditas->sum('stok_ton'), 1);
        $totalKapasitasTon = round((float) $komoditas->sum('kapasitas_gudang_ton'), 1);
        $topDisparitas = $komoditas->sortByDesc('persen_disparitas')->first();
        $nextKapal = $kapals->firstWhere('rute_tujuan', 'Kalabahi (Alor)') ?? $kapals->first();

        $isSiaga1 = $ketahananTerendah < 4 && $kapalTertunda->count() > 0;
        $isWaspada = $ketahananTerendah < 4 || $maxGelombang >= 2.5 || $kapalTertunda->count() > 0;

        if ($isSiaga1) {
            $ewsLevel = 'siaga_1';
            $ewsCode = 'SIAGA KRISIS 1';
            $firstDelay = $kapalTertunda->first();
            $ewsTitle = 'Siaga Krisis 1 · Ketahanan '.$ketahananTerendah.' Hari & Gelombang '.number_format($maxGelombang, 1).' m';
            $ewsDescription = "{$firstDelay->nama_kapal} menuju {$firstDelay->rute_tujuan} tertahan cuaca. Stok penyangga kritis (< 4 hari).";
            $rekomendasiOtomatis = 'Disarankan segera menerbitkan Operasi Pasar Murah SPHP (10–15 ton) di Kalabahi (Alor) atau mengalihkan pasokan darurat dari Depo Tenau (Kupang).';
        } elseif ($isWaspada) {
            $ewsLevel = 'waspada';
            $ewsCode = 'WASPADA TINGKAT II';
            $ewsTitle = 'Waspada Tingkat II · Gelombang '.number_format($maxGelombang, 1).' m';
            $ewsDescription = 'Terdapat potensi hambatan cuaca atau stok wilayah mendekati ambang batas aman 4 hari.';
            $rekomendasiOtomatis = 'Tingkatkan pemantauan telemetri AIS kapal pengumpan dan siapkan opsi operasi pasar bila gelombang bertahan > 48 jam.';
        } else {
            $ewsLevel = 'normal';
            $ewsCode = 'NORMAL';
            $ewsTitle = 'Status Logistik Normal · Pelayaran Lancar';
            $ewsDescription = 'Seluruh kapal logistik Tol Laut berlayar sesuai jadwal dan stok wilayah dalam batas aman.';
            $rekomendasiOtomatis = 'Pertahankan jadwal pemantauan rutin harian dan verifikasi harga pasar mingguan.';
        }

        $recentLogs = PeringatanKrisisLog::query()
            ->with('user:id,name,role,instansi')
            ->latest()
            ->take(5)
            ->get();

        return response()->json([
            'ews_level' => $ewsLevel,
            'ews_code' => $ewsCode,
            'ews_title' => $ewsTitle,
            'ews_description' => $ewsDescription,
            'rekomendasi_otomatis' => $rekomendasiOtomatis,
            'max_gelombang' => $maxGelombang,
            'total_kapal' => $kapals->count(),
            'kapal_berlayar' => $kapalBerlayar,
            'kapal_tertunda' => $kapalTertunda->count(),
            'kapal_bersandar' => $kapalBersandar,
            'komoditas_diatas_het' => $komoditas->filter(fn ($c) => $c->selisih_het > 0)->count(),
            'max_disparitas_persen' => $topDisparitas ? (float) $topDisparitas->persen_disparitas : 0.0,
            'ketahanan_terendah_hari' => $ketahananTerendah,
            'total_stok_ton' => $totalStokTon,
            'total_kapasitas_ton' => $totalKapasitasTon,
            'total_aduan' => $aduans->count(),
            'aduan_menunggu' => $aduans->where('status_verifikasi', 'Menunggu Verifikasi')->count(),
            'aduan_terverifikasi' => $aduans->whereIn('status_verifikasi', ['Terverifikasi', 'Ditindaklanjuti'])->count(),
            'next_vessel' => $nextKapal,
            'top_disparity' => $topDisparitas,
            'recent_ews_logs' => $recentLogs,
        ]);
    }

    public function ewsIndex(): JsonResponse
    {
        $logs = PeringatanKrisisLog::query()
            ->with('user:id,name,role,instansi')
            ->latest()
            ->get();

        return response()->json($logs);
    }

    public function ewsStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'wilayah' => ['required', 'string', 'max:100'],
            'level_krisis' => ['required', 'string', 'max:50'],
            'tindakan' => ['required', Rule::in(PeringatanKrisisLog::TINDAKAN_LIST)],
            'komoditas_fokus' => ['required', 'string', 'max:120'],
            'kuota_rekomendasi_ton' => ['nullable', 'numeric', 'min:0', 'max:10000'],
            'lokasi_intervensi' => ['nullable', 'string', 'max:150'],
            'catatan_keputusan' => ['required', 'string', 'max:1000'],
            'publikasikan_berita' => ['sometimes', 'boolean'],
            'dokumen' => ['nullable', 'file', 'max:5120', 'mimes:pdf,jpg,jpeg,png,webp'],
        ], [
            'tindakan.in' => 'Tindakan harus berupa Operasi Pasar Murah atau Tunda Peringatan.',
            'dokumen.max' => 'Ukuran dokumen lampiran maksimal 5 MB.',
            'dokumen.mimes' => 'Format dokumen harus PDF, JPG, JPEG, PNG, atau WEBP.',
        ]);

        $data = [
            'user_id' => $request->user()->id,
            'wilayah' => $validated['wilayah'],
            'level_krisis' => $validated['level_krisis'],
            'tindakan' => $validated['tindakan'],
            'komoditas_fokus' => $validated['komoditas_fokus'],
            'kuota_rekomendasi_ton' => $validated['kuota_rekomendasi_ton'] ?? 0,
            'lokasi_intervensi' => $validated['lokasi_intervensi'] ?? null,
            'catatan_keputusan' => $validated['catatan_keputusan'],
        ];

        if ($request->hasFile('dokumen')) {
            $file = $request->file('dokumen');
            $data['dokumen_path'] = $file->store('ews_dokumen', 'local');
            $data['dokumen_nama'] = $file->getClientOriginalName();
        }

        $log = PeringatanKrisisLog::create($data)->load('user:id,name,role,instansi');

        if ($request->boolean('publikasikan_berita') && $log->tindakan === 'Operasi Pasar Murah') {
            $lokasi = $log->lokasi_intervensi ?: $log->wilayah;
            BeritaLaporan::create([
                'judul' => "Rekomendasi Operasi Pasar Murah {$log->komoditas_fokus} di {$lokasi}",
                'kategori' => 'Operasi Pasar',
                'wilayah' => $log->wilayah,
                'ringkasan' => "Satgas Pangan menerbitkan kuota {$log->kuota_rekomendasi_ton} ton {$log->komoditas_fokus} merespons status {$log->level_krisis}.",
                'isi_lengkap' => $log->catatan_keputusan,
                'dampak_sebelum' => $log->level_krisis,
                'dampak_sesudah' => "Intervensi {$log->kuota_rekomendasi_ton} ton",
                'jumlah_aduan_terkait' => AduanHarga::where('wilayah', $log->wilayah)->count(),
                'sumber' => $request->user()->instansi ?: 'Disperindag & Satgas Pangan',
                'tanggal_terbit' => now()->toDateString(),
            ]);
        }

        return response()->json($log, 201);
    }

    public function ewsDokumen(int|string $id): StreamedResponse
    {
        $log = PeringatanKrisisLog::find($id);

        if (! $log || ! $log->dokumen_path || ! Storage::disk('local')->exists($log->dokumen_path)) {
            abort(404, 'Dokumen berita acara tidak ditemukan.');
        }

        return Storage::disk('local')->response($log->dokumen_path, $log->dokumen_nama, [], 'inline');
    }

    public function beritaStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'judul' => ['required', 'string', 'max:200'],
            'kategori' => ['required', 'string', 'max:60'],
            'wilayah' => ['required', 'string', 'max:100'],
            'ringkasan' => ['required', 'string', 'max:500'],
            'isi_lengkap' => ['required', 'string', 'max:5000'],
            'dampak_sebelum' => ['nullable', 'string', 'max:80'],
            'dampak_sesudah' => ['nullable', 'string', 'max:80'],
            'jumlah_aduan_terkait' => ['nullable', 'integer', 'min:0'],
            'sumber' => ['nullable', 'string', 'max:120'],
            'tanggal_terbit' => ['nullable', 'date'],
        ]);

        $validated['jumlah_aduan_terkait'] = $validated['jumlah_aduan_terkait'] ?? 0;
        $validated['sumber'] = $validated['sumber'] ?: ($request->user()->instansi ?: 'Disperindag & Satgas Pangan');
        $validated['tanggal_terbit'] = $validated['tanggal_terbit'] ?? now()->toDateString();

        $berita = BeritaLaporan::create($validated);

        return response()->json($berita, 201);
    }

    public function beritaUpdate(Request $request, int|string $id): JsonResponse
    {
        $berita = BeritaLaporan::find($id);
        if (! $berita) {
            abort(404, 'Berita tidak ditemukan.');
        }

        $validated = $request->validate([
            'judul' => ['sometimes', 'required', 'string', 'max:200'],
            'kategori' => ['sometimes', 'required', 'string', 'max:60'],
            'wilayah' => ['sometimes', 'required', 'string', 'max:100'],
            'ringkasan' => ['sometimes', 'required', 'string', 'max:500'],
            'isi_lengkap' => ['sometimes', 'required', 'string', 'max:5000'],
            'dampak_sebelum' => ['sometimes', 'nullable', 'string', 'max:80'],
            'dampak_sesudah' => ['sometimes', 'nullable', 'string', 'max:80'],
            'jumlah_aduan_terkait' => ['sometimes', 'integer', 'min:0'],
            'sumber' => ['sometimes', 'nullable', 'string', 'max:120'],
            'tanggal_terbit' => ['sometimes', 'date'],
        ]);

        $berita->update($validated);

        return response()->json($berita->fresh());
    }

    public function beritaDestroy(int|string $id): JsonResponse
    {
        $berita = BeritaLaporan::find($id);
        if (! $berita) {
            abort(404, 'Berita tidak ditemukan.');
        }

        $berita->delete();

        return response()->json([
            'message' => 'Rilis berita berhasil dihapus.',
        ]);
    }
}
