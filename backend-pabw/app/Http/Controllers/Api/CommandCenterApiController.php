<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\BeritaLaporan;
use App\Models\PeringatanKrisisLog;
use App\Services\AuditLogger;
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
    public function overview(Request $request): JsonResponse
    {
        $scopedKawasan = $request->user()?->scopedKawasan();
        $kawasan = $scopedKawasan ?? $request->string('kawasan')->trim()->toString();

        $kapals = KapalLogistik::query()
            ->when($kawasan !== '', fn ($q) => $q->where('kawasan', $kawasan))
            ->orderBy('eta_tiba')
            ->get();
        $komoditas = KomoditasHarga::query()
            ->when($kawasan !== '', fn ($q) => $q->where('kawasan', $kawasan))
            ->orderBy('ketahanan_hari')
            ->get();
        $aduans = AduanHarga::query()
            ->when($kawasan !== '', fn ($q) => $q->where('kawasan', $kawasan))
            ->get();

        $kapalTertunda = $kapals->where('status_pelayaran', 'Tertunda Cuaca')->values();
        $kapalBerlayar = $kapals->where('status_pelayaran', 'Berlayar')->count();
        $kapalBersandar = $kapals->where('status_pelayaran', 'Bersandar')->count();
        $maxGelombang = (float) ($kapals->max('tinggi_gelombang_m') ?? 0.0);
        $ketahananTerendah = (int) ($komoditas->min('ketahanan_hari') ?? 0);
        $totalStokTon = round((float) $komoditas->sum('stok_ton'), 1);
        $totalKapasitasTon = round((float) $komoditas->sum('kapasitas_gudang_ton'), 1);
        $topDisparitas = $komoditas->sortByDesc('persen_disparitas')->first();
        $nextKapal = $kapalTertunda->first() ?? $kapals->first();

        // Evaluasi prioritas per komoditas+satuan+wilayah agar kelangkaan gula tidak memengaruhi beras
        $prioritasKomoditas = $komoditas
            ->map(function ($item) use ($kapals, $aduans) {
                $konsumsi = (float) ($item->konsumsi_harian_ton ?? 0);
                $dataTidakLengkap = $konsumsi <= 0;
                $ketahanan = $dataTidakLengkap ? null : (int) $item->ketahanan_hari;
                $delayedForRegion = $kapals->where('status_pelayaran', 'Tertunda Cuaca')
                    ->filter(fn ($v) => stripos((string) $v->rute_tujuan, (string) strtok($item->wilayah, ' (')) !== false);
                $pendingForCommodity = $aduans
                    ->where('wilayah', $item->wilayah)
                    ->where('nama_komoditas', $item->nama_komoditas)
                    ->whereIn('status_verifikasi', ['Menunggu Verifikasi', 'Dalam Pemeriksaan'])
                    ->count();
                $disparity = (float) $item->persen_disparitas;

                $level = 'Normal';
                if ($dataTidakLengkap) {
                    $level = 'Data Belum Lengkap';
                } elseif ($ketahanan < 4 && $delayedForRegion->isNotEmpty()) {
                    $level = 'Siaga 1';
                } elseif ($ketahanan < 4 || $delayedForRegion->isNotEmpty()) {
                    $level = 'Waspada';
                } elseif ($pendingForCommodity > 0 || $disparity > 10) {
                    $level = 'Pantau';
                }

                return [
                    'komoditas_id' => $item->id,
                    'wilayah' => $item->wilayah,
                    'kawasan' => $item->kawasan,
                    'nama_komoditas' => $item->nama_komoditas,
                    'satuan' => $item->satuan,
                    'jenis_harga_acuan' => $item->jenis_harga_acuan ?? 'HET',
                    'level' => $level,
                    'data_tidak_lengkap' => $dataTidakLengkap,
                    'ketahanan_hari' => $ketahanan,
                    'kapal_tertunda' => $delayedForRegion->count(),
                    'aduan_menunggu' => $pendingForCommodity,
                    'disparitas_persen' => $disparity,
                    'sumber_data' => $item->sumber_data ?? 'Manual Petugas',
                ];
            })
            ->values();

        // Evaluasi prioritas per wilayah secara akurat (tidak mencampur wilayah berbeda!)
        $wilayahPrioritas = $komoditas
            ->groupBy('wilayah')
            ->map(function ($items, $wilayah) use ($kapals, $aduans) {
                $minDays = (int) $items->min('ketahanan_hari');
                $delayedForRegion = $kapals->where('status_pelayaran', 'Tertunda Cuaca')
                    ->filter(fn ($v) => stripos((string) $v->rute_tujuan, (string) strtok($wilayah, ' (')) !== false);
                $pendingComplaints = $aduans->where('wilayah', $wilayah)
                    ->whereIn('status_verifikasi', ['Menunggu Verifikasi', 'Dalam Pemeriksaan'])
                    ->count();
                $maxDisparity = (float) ($items->max('persen_disparitas') ?? 0);
                $first = $items->first();

                $level = 'Normal';
                $score = 0;
                if ($minDays < 4 && $delayedForRegion->isNotEmpty()) {
                    $level = 'Siaga 1';
                    $score = 100 + $pendingComplaints * 5 + $maxDisparity;
                } elseif ($minDays < 4 || $delayedForRegion->isNotEmpty()) {
                    $level = 'Waspada';
                    $score = 50 + $pendingComplaints * 5 + $maxDisparity;
                } elseif ($pendingComplaints > 0 || $maxDisparity > 10) {
                    $level = 'Pantau';
                    $score = 20 + $pendingComplaints * 5 + $maxDisparity;
                }

                return [
                    'wilayah' => $wilayah,
                    'kawasan' => $first?->kawasan,
                    'provinsi' => $first?->provinsi,
                    'level' => $level,
                    'ketahanan_terendah_hari' => $minDays,
                    'kapal_tertunda' => $delayedForRegion->count(),
                    'aduan_menunggu' => $pendingComplaints,
                    'disparitas_maks_persen' => $maxDisparity,
                    'skor' => round($score, 1),
                ];
            })
            ->sortByDesc('skor')
            ->values();

        $topRegion = $wilayahPrioritas->first();
        $scopeLabel = $kawasan !== '' ? $kawasan : 'Nasional';
        $hasRegionalSiaga1 = $wilayahPrioritas->contains(fn ($r) => $r['level'] === 'Siaga 1');
        $hasRegionalWaspada = $wilayahPrioritas->contains(fn ($r) => $r['level'] === 'Waspada');

        if ($hasRegionalSiaga1 && $topRegion) {
            $ewsLevel = 'siaga_1';
            $ewsCode = 'SIAGA KRISIS 1';
            $ewsTitle = "Siaga Krisis 1 ({$topRegion['wilayah']}) · Ketahanan {$topRegion['ketahanan_terendah_hari']} Hari & Kapal Tertunda";
            $ewsDescription = "Wilayah {$topRegion['wilayah']} ({$topRegion['kawasan']}) mengalami stok penyangga kritis (< 4 hari) bersamaan dengan penundaan pengiriman.";
            $rekomendasiOtomatis = "Prioritaskan evaluasi distribusi dan pertimbangkan Operasi Pasar Murah di {$topRegion['wilayah']} berdasarkan verifikasi lapangan.";
        } elseif ($hasRegionalWaspada) {
            $ewsLevel = 'waspada';
            $ewsCode = 'WASPADA TINGKAT II';
            $ewsTitle = "Waspada Tingkat II ({$scopeLabel}) · Perlu Evaluasi Pasokan";
            $ewsDescription = 'Terdapat wilayah dengan stok < 4 hari atau hambatan pengiriman pada koridor terkait.';
            $rekomendasiOtomatis = 'Pantau perkembangan distribusi dan konfirmasi kondisi stok fisik sebelum menentukan intervensi.';
        } else {
            $ewsLevel = 'normal';
            $ewsCode = 'NORMAL';
            $ewsTitle = "Status Logistik Normal ({$scopeLabel}) · Pelayaran Lancar";
            $ewsDescription = 'Seluruh koridor logistik berjalan sesuai jadwal dan stok wilayah dalam batas aman.';
            $rekomendasiOtomatis = 'Pertahankan pemantauan rutin harian dan verifikasi harga pasar mingguan.';
        }

        $recentLogs = PeringatanKrisisLog::query()
            ->with('user:id,name,role,instansi,wilayah_kerja')
            ->when($kawasan !== '', fn ($q) => $q->where('kawasan', $kawasan))
            ->latest()
            ->take(5)
            ->get();

        return response()->json([
            'kawasan_aktif' => $kawasan !== '' ? $kawasan : 'Seluruh Indonesia',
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
            'aduan_menunggu' => $aduans->whereIn('status_verifikasi', ['Menunggu Verifikasi', 'Dalam Pemeriksaan'])->count(),
            'aduan_terverifikasi' => $aduans->whereIn('status_verifikasi', ['Terverifikasi', 'Dalam Tindak Lanjut', 'Ditindaklanjuti', 'Selesai'])->count(),
            'next_vessel' => $nextKapal,
            'top_disparity' => $topDisparitas,
            'wilayah_prioritas' => $wilayahPrioritas,
            'prioritas_komoditas' => $prioritasKomoditas,
            'recent_ews_logs' => $recentLogs,
        ]);
    }

    public function auditLogs(Request $request): JsonResponse
    {
        $action = $request->string('action')->trim()->toString();
        $logs = AuditLog::query()
            ->with('user:id,name,email,role')
            ->when($action !== '', fn ($q) => $q->where('action', 'like', "%{$action}%"))
            ->latest('created_at')
            ->paginate(min(max($request->integer('per_page', 30), 1), 100));

        return response()->json($logs);
    }

    public function ewsIndex(Request $request): JsonResponse
    {
        $scopedKawasan = $request->user()?->scopedKawasan();
        $kawasan = $scopedKawasan ?? $request->string('kawasan')->trim()->toString();

        $logs = PeringatanKrisisLog::query()
            ->with('user:id,name,role,instansi,wilayah_kerja')
            ->when($kawasan !== '', fn ($q) => $q->where('kawasan', $kawasan))
            ->latest()
            ->get();

        return response()->json($logs);
    }

    public function ewsStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'kawasan' => ['sometimes', 'nullable', Rule::in(KomoditasHarga::KAWASAN_LIST)],
            'provinsi' => ['sometimes', 'nullable', 'string', 'max:80'],
            'wilayah' => ['required', 'string', 'max:100'],
            'level_krisis' => ['required', 'string', 'max:50'],
            'tindakan' => ['required', Rule::in(PeringatanKrisisLog::TINDAKAN_LIST)],
            'komoditas_fokus' => ['required', 'string', 'max:120'],
            'kuota_rekomendasi_ton' => ['nullable', 'numeric', 'min:0', 'max:10000'],
            'lokasi_intervensi' => ['nullable', 'string', 'max:150'],
            'catatan_keputusan' => ['required', 'string', 'max:1000'],
            'publikasikan_berita' => ['sometimes', 'boolean'],
            'dokumen' => ['nullable', 'file', 'max:5120', 'mimes:pdf,jpg,jpeg,png,webp', 'mimetypes:application/pdf,image/jpeg,image/png,image/webp'],
        ], [
            'tindakan.in' => 'Tindakan harus berupa Operasi Pasar Murah atau Tunda Peringatan.',
            'dokumen.max' => 'Ukuran dokumen lampiran maksimal 5 MB.',
            'dokumen.mimes' => 'Format dokumen harus PDF, JPG, JPEG, PNG, atau WEBP.',
        ]);

        $matchedKomoditas = KomoditasHarga::query()
            ->where('wilayah', $validated['wilayah'])
            ->first();

        $kawasan = $validated['kawasan'] ?? $matchedKomoditas?->kawasan ?? $request->user()?->scopedKawasan() ?? 'Kawasan Tengah';
        if (! $request->user()?->canAccessKawasan($kawasan)) {
            abort(403, 'Anda tidak memiliki akses untuk wilayah di luar penugasan Anda.');
        }

        $data = [
            'user_id' => $request->user()->id,
            'kawasan' => $kawasan,
            'provinsi' => $validated['provinsi'] ?? $matchedKomoditas?->provinsi,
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

        $log = PeringatanKrisisLog::create($data)->load('user:id,name,role,instansi,wilayah_kerja');

        AuditLogger::log($request, 'ews.created', 'PeringatanKrisisLog', $log->id, $log->kawasan, [
            'wilayah' => $log->wilayah,
            'tindakan' => $log->tindakan,
            'level_krisis' => $log->level_krisis,
        ]);

        if ($request->boolean('publikasikan_berita') && $log->tindakan === 'Operasi Pasar Murah') {
            $lokasi = $log->lokasi_intervensi ?: $log->wilayah;
            BeritaLaporan::create([
                'judul' => "Rekomendasi Operasi Pasar Murah {$log->komoditas_fokus} di {$lokasi}",
                'kategori' => 'Operasi Pasar',
                'kawasan' => $log->kawasan,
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

    public function ewsDokumen(Request $request, int|string $id): StreamedResponse
    {
        $log = PeringatanKrisisLog::find($id);

        if (! $log || ! $log->dokumen_path || ! Storage::disk('local')->exists($log->dokumen_path)) {
            abort(404, 'Dokumen berita acara tidak ditemukan.');
        }

        $uid = $request->query('uid');
        if ($uid !== null) {
            $viewer = \App\Models\User::find($uid);
            if (! $viewer || ! $viewer->is_active || ! $viewer->canAccessKawasan($log->kawasan)) {
                abort(403, 'Akses dokumen telah dicabut atau di luar wilayah penugasan Anda.');
            }
        }

        return Storage::disk('local')->response($log->dokumen_path, $log->dokumen_nama, [], 'inline');
    }

    public function beritaStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'judul' => ['required', 'string', 'max:200'],
            'kategori' => ['required', 'string', 'max:60'],
            'kawasan' => ['sometimes', 'nullable', Rule::in(KomoditasHarga::KAWASAN_LIST)],
            'wilayah' => ['required', 'string', 'max:100'],
            'ringkasan' => ['required', 'string', 'max:500'],
            'isi_lengkap' => ['required', 'string', 'max:5000'],
            'dampak_sebelum' => ['nullable', 'string', 'max:80'],
            'dampak_sesudah' => ['nullable', 'string', 'max:80'],
            'jumlah_aduan_terkait' => ['nullable', 'integer', 'min:0'],
            'sumber' => ['nullable', 'string', 'max:120'],
            'tanggal_terbit' => ['nullable', 'date'],
        ]);

        if ($request->user()->isLogistik() && $validated['kategori'] !== 'Info Pelayaran') {
            return response()->json([
                'message' => 'Petugas Logistik hanya dapat menerbitkan berita kategori Info Pelayaran.',
            ], 403);
        }

        $kawasan = $validated['kawasan']
            ?? KomoditasHarga::where('wilayah', $validated['wilayah'])->value('kawasan')
            ?? $request->user()?->scopedKawasan()
            ?? 'Kawasan Tengah';

        if (! $request->user()?->canAccessKawasan($kawasan)) {
            abort(403, 'Anda tidak memiliki akses menerbitkan berita di luar wilayah penugasan Anda.');
        }

        $validated['dampak_sebelum'] = filled($validated['dampak_sebelum'] ?? null)
            ? trim($validated['dampak_sebelum'])
            : null;
        $validated['dampak_sesudah'] = filled($validated['dampak_sesudah'] ?? null)
            ? trim($validated['dampak_sesudah'])
            : null;
        $validated['kawasan'] = $kawasan;
        $validated['jumlah_aduan_terkait'] = $validated['jumlah_aduan_terkait'] ?? 0;
        $validated['sumber'] = filled($validated['sumber'] ?? null)
            ? trim($validated['sumber'])
            : ($request->user()->instansi ?: ($request->user()->isLogistik()
                ? 'Syahbandar & Koordinator Tol Laut'
                : 'Disperindag & Satgas Pangan'));
        $validated['tanggal_terbit'] = $validated['tanggal_terbit'] ?? now()->toDateString();

        $berita = BeritaLaporan::create($validated);

        AuditLogger::log($request, 'berita.created', 'BeritaLaporan', $berita->id, $berita->kawasan, [
            'kategori' => $berita->kategori,
        ]);

        return response()->json($berita, 201);
    }

    public function beritaUpdate(Request $request, int|string $id): JsonResponse
    {
        $berita = BeritaLaporan::find($id);
        if (! $berita) {
            abort(404, 'Berita tidak ditemukan.');
        }

        if (! $request->user()?->canAccessKawasan($berita->kawasan)) {
            abort(403, 'Anda tidak memiliki akses mengubah berita di luar wilayah penugasan Anda.');
        }

        $validated = $request->validate([
            'judul' => ['sometimes', 'required', 'string', 'max:200'],
            'kategori' => ['sometimes', 'required', 'string', 'max:60'],
            'kawasan' => ['sometimes', 'nullable', Rule::in(KomoditasHarga::KAWASAN_LIST)],
            'wilayah' => ['sometimes', 'required', 'string', 'max:100'],
            'ringkasan' => ['sometimes', 'required', 'string', 'max:500'],
            'isi_lengkap' => ['sometimes', 'required', 'string', 'max:5000'],
            'dampak_sebelum' => ['sometimes', 'nullable', 'string', 'max:80'],
            'dampak_sesudah' => ['sometimes', 'nullable', 'string', 'max:80'],
            'jumlah_aduan_terkait' => ['sometimes', 'integer', 'min:0'],
            'sumber' => ['sometimes', 'nullable', 'string', 'max:120'],
            'tanggal_terbit' => ['sometimes', 'date'],
        ]);

        if (
            $request->user()->isLogistik()
            && ($berita->kategori !== 'Info Pelayaran'
                || (isset($validated['kategori']) && $validated['kategori'] !== 'Info Pelayaran'))
        ) {
            return response()->json([
                'message' => 'Petugas Logistik hanya dapat mengubah berita kategori Info Pelayaran.',
            ], 403);
        }

        if (array_key_exists('dampak_sebelum', $validated)) {
            $validated['dampak_sebelum'] = filled($validated['dampak_sebelum'])
                ? trim($validated['dampak_sebelum'])
                : null;
        }
        if (array_key_exists('dampak_sesudah', $validated)) {
            $validated['dampak_sesudah'] = filled($validated['dampak_sesudah'])
                ? trim($validated['dampak_sesudah'])
                : null;
        }

        $berita->update($validated);

        AuditLogger::log($request, 'berita.updated', 'BeritaLaporan', $berita->id, $berita->kawasan, [
            'kategori' => $berita->kategori,
        ]);

        return response()->json($berita->fresh());
    }

    public function beritaDestroy(Request $request, int|string $id): JsonResponse
    {
        $berita = BeritaLaporan::find($id);
        if (! $berita) {
            abort(404, 'Berita tidak ditemukan.');
        }

        if (! $request->user()?->canAccessKawasan($berita->kawasan)) {
            abort(403, 'Anda tidak memiliki akses menghapus berita di luar wilayah penugasan Anda.');
        }

        if ($request->user()->isLogistik() && $berita->kategori !== 'Info Pelayaran') {
            return response()->json([
                'message' => 'Petugas Logistik hanya dapat menghapus berita kategori Info Pelayaran.',
            ], 403);
        }

        $beritaId = $berita->id;
        $kawasan = $berita->kawasan;
        $berita->delete();

        AuditLogger::log($request, 'berita.deleted', 'BeritaLaporan', $beritaId, $kawasan);

        return response()->json([
            'message' => 'Rilis berita berhasil dihapus.',
        ]);
    }
}
