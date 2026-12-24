<?php

namespace Modules\AduanHarga\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Resources\OfficerAduanResource;
use App\Models\BeritaLaporan;
use App\Services\AuditLogger;
use App\Services\ReferencePriceResolver;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Modules\AduanHarga\Http\Requests\StoreAduanRequest;
use Modules\AduanHarga\Http\Requests\UpdateAduanRequest;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\AduanHarga\Models\AduanStatusHistory;
use Modules\Komoditas\Models\KomoditasHarga;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AduanHargaController extends Controller
{
    private const ALLOWED_TRANSITIONS = [
        'Menunggu Verifikasi' => ['Menunggu Verifikasi', 'Dalam Pemeriksaan', 'Terverifikasi', 'Ditolak'],
        'Dalam Pemeriksaan' => ['Dalam Pemeriksaan', 'Terverifikasi', 'Dalam Tindak Lanjut', 'Ditolak'],
        'Terverifikasi' => ['Terverifikasi', 'Dalam Tindak Lanjut', 'Ditindaklanjuti', 'Selesai'],
        'Dalam Tindak Lanjut' => ['Dalam Tindak Lanjut', 'Ditindaklanjuti', 'Selesai'],
        'Ditindaklanjuti' => ['Ditindaklanjuti', 'Selesai'],
        'Selesai' => ['Selesai'],
        'Ditolak' => ['Ditolak'],
    ];
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $scopedKawasan = $user?->scopedKawasan();
        $search = $request->string('search')->trim()->toString();
        $status = $request->string('status')->trim()->toString();
        $kawasan = $scopedKawasan ?? $request->string('kawasan')->trim()->toString();
        $perPage = $request->integer('per_page');

        $query = AduanHarga::query()
            ->with(['user:id,name,email,role', 'verifier:id,name,role', 'assignee:id,name,role,wilayah_kerja'])
            ->when($search !== '', function ($query) use ($search) {
                $normalizedId = null;
                if (preg_match('/^(?:#?NC-?)?0*(\d+)$/i', $search, $matches)) {
                    $normalizedId = (int) $matches[1];
                }

                $query->where(function ($q) use ($search, $normalizedId) {
                    $q->where('nama_pelapor', 'like', "%{$search}%")
                        ->orWhere('kawasan', 'like', "%{$search}%")
                        ->orWhere('provinsi', 'like', "%{$search}%")
                        ->orWhere('wilayah', 'like', "%{$search}%")
                        ->orWhere('lokasi_pasar', 'like', "%{$search}%")
                        ->orWhere('nama_komoditas', 'like', "%{$search}%");

                    if ($normalizedId !== null) {
                        $q->orWhere('id', $normalizedId);
                    }
                });
            })
            ->when($status !== '', fn ($query) => $query->where('status_verifikasi', $status))
            ->when($kawasan !== '', fn ($query) => $query->where('kawasan', $kawasan))
            ->latest();

        if ($perPage > 0) {
            $paginator = $query->paginate(min($perPage, 100));
            $paginator->setCollection(
                $paginator->getCollection()->map(fn ($row) => OfficerAduanResource::make($row)->resolve($request))
            );

            return response()->json($paginator);
        }

        return response()->json(OfficerAduanResource::collection($query->get())->resolve($request));
    }

    public function show(Request $request, int|string $id): JsonResponse
    {
        $aduan = $this->findAduan($id);
        $this->authorizeKawasan($request, $aduan->kawasan);

        $aduan->load([
            'user:id,name,email,role',
            'verifier:id,name,role,instansi',
            'assignee:id,name,role,instansi,wilayah_kerja',
            'komoditas:id,nama_komoditas,kawasan,provinsi,wilayah,het_resmi,jenis_harga_acuan,zona_het,nomor_sk_bapanas,sumber_harga,harga_pasar,stok_ton,ketahanan_hari,status_stok,satuan',
            'statusHistories.user:id,name,role',
        ]);

        return response()->json(OfficerAduanResource::make($aduan)->resolve($request));
    }

    public function store(StoreAduanRequest $request): JsonResponse
    {
        $raw = $request->safe()->except('foto_bukti');
        $user = $request->user();

        $resolver = app(ReferencePriceResolver::class);
        $resolved = $resolver->resolve(
            komoditasId: isset($raw['komoditas_id']) ? (int) $raw['komoditas_id'] : null,
            wilayah: $raw['wilayah'],
            namaKomoditas: $raw['nama_komoditas'],
            satuan: $raw['satuan'] ?? null,
            jenisAcuan: $raw['jenis_harga_acuan'] ?? null,
            reportedAtRaw: $raw['reported_at'] ?? null,
        );

        if ($resolved['status'] === ReferencePriceResolver::STATUS_INVALID_KOMODITAS) {
            return response()->json([
                'message' => $resolved['error_message'] ?? 'ID komoditas tidak sesuai dengan data laporan.',
                'errors' => [
                    'komoditas_id' => [$resolved['error_message'] ?? 'komoditas_id tidak cocok.'],
                ],
            ], 422);
        }

        $matchedKomoditas = $resolved['komoditas'];
        $targetKawasan = $raw['kawasan'] ?? $matchedKomoditas?->kawasan ?? $user?->scopedKawasan() ?? 'Kawasan Tengah';
        $this->authorizeKawasan($request, $targetKawasan);

        $data = collect($raw)->except(['het_acuan', 'reported_at', 'jenis_harga_acuan'])->toArray();
        $data['user_id'] = $user?->id;
        $data['komoditas_id'] = $resolved['komoditas_id'];
        $data['kawasan'] = $targetKawasan;
        $data['provinsi'] = $data['provinsi'] ?? $matchedKomoditas?->provinsi;
        $data['satuan'] = trim((string) ($raw['satuan'] ?? $matchedKomoditas?->satuan ?? 'kg')) ?: 'kg';
        $data['reported_at'] = $resolved['reported_at'];
        if (blank($data['nama_pelapor'] ?? null)) {
            $data['nama_pelapor'] = $user?->name ?? 'Petugas Disperindag';
        }

        // Otoritatif: abaikan het_acuan klien; simpan snapshot versi acuan resmi
        $data['het_acuan'] = $resolved['het_acuan'];
        $data['jenis_harga_acuan'] = $resolved['jenis_harga_acuan'];
        $data['sumber_harga_acuan'] = $resolved['sumber_harga_acuan'];
        $data['dasar_regulasi_acuan'] = $resolved['dasar_regulasi_acuan'];
        $data['versi_acuan'] = $resolved['versi_acuan'];
        $data['status_acuan'] = $resolved['status'];

        if (empty($data['status_verifikasi'])) {
            $data['status_verifikasi'] = 'Menunggu Verifikasi';
        }

        if ($data['status_verifikasi'] !== 'Menunggu Verifikasi' && $user) {
            $data['verified_by'] = $user->id;
            $data['verified_at'] = now();
        }
        if ($data['status_verifikasi'] === 'Selesai') {
            $data['selesai_at'] = now();
        }

        if ($request->hasFile('foto_bukti')) {
            $data = [...$data, ...$this->storeFile($request->file('foto_bukti'), 'bukti_harga')];
        }

        $aduan = DB::transaction(function () use ($data, $user) {
            $created = AduanHarga::create($data);

            AduanStatusHistory::create([
                'aduan_harga_id' => $created->id,
                'user_id' => $user?->id,
                'from_status' => null,
                'to_status' => $created->status_verifikasi,
                'catatan' => $created->catatan_disposisi ?: 'Temuan dicatat oleh petugas.',
                'created_at' => now(),
            ]);

            return $created;
        });

        AuditLogger::log($request, 'aduan.created', 'AduanHarga', $aduan->id, $aduan->kawasan, [
            'kode_tiket' => $aduan->kode_tiket,
            'status' => $aduan->status_verifikasi,
            'status_acuan' => $aduan->status_acuan,
        ]);

        $aduan->load(['user:id,name,email,role', 'verifier:id,name,role', 'assignee:id,name,role,wilayah_kerja']);

        return response()->json(OfficerAduanResource::make($aduan)->resolve($request), 201);
    }

    public function update(UpdateAduanRequest $request, int|string $id): JsonResponse
    {
        $aduan = $this->findAduan($id);
        $this->authorizeKawasan($request, $aduan->kawasan);

        $oldStatus = $aduan->status_verifikasi;
        $data = $request->safe()->except(['foto_bukti', 'bukti_tindak_lanjut', 'remove_foto', 'publikasikan_berita']);

        if (isset($data['kawasan'])) {
            $this->authorizeKawasan($request, $data['kawasan']);
        }

        if (array_key_exists('nama_komoditas', $data) && empty($data['komoditas_id'])) {
            $targetWilayah = $data['wilayah'] ?? $aduan->wilayah;
            $matchedKomoditas = KomoditasHarga::query()
                ->whereRaw('LOWER(TRIM(wilayah)) = ?', [mb_strtolower(trim((string) $targetWilayah))])
                ->whereRaw('LOWER(TRIM(nama_komoditas)) = ?', [mb_strtolower(trim((string) $data['nama_komoditas']))])
                ->first();
            if ($matchedKomoditas) {
                $data['komoditas_id'] = $matchedKomoditas->id;
                $data['kawasan'] = $data['kawasan'] ?? $matchedKomoditas->kawasan ?? $aduan->kawasan;
                $data['provinsi'] = $data['provinsi'] ?? $matchedKomoditas->provinsi ?? $aduan->provinsi;
            }
        }
        // Jangan pernah menimpa snapshot het_acuan historis pada laporan yang sudah tercatat
        unset($data['het_acuan']);

        $newStatus = $data['status_verifikasi'] ?? $oldStatus;
        $allowedNext = self::ALLOWED_TRANSITIONS[$oldStatus] ?? AduanHarga::STATUS_LIST;
        if (! in_array($newStatus, $allowedNext, true)) {
            return response()->json([
                'message' => "Transisi status dari \"{$oldStatus}\" ke \"{$newStatus}\" tidak diizinkan.",
                'errors' => [
                    'status_verifikasi' => ["Status \"{$oldStatus}\" tidak dapat diubah menjadi \"{$newStatus}\"."],
                ],
            ], 422);
        }

        if (in_array($newStatus, ['Dalam Pemeriksaan', 'Terverifikasi', 'Dalam Tindak Lanjut', 'Ditindaklanjuti', 'Selesai', 'Ditolak'], true)) {
            $data['verified_by'] = $request->user()->id;
            $data['verified_at'] = now();
        }
        if ($newStatus === 'Selesai' && $aduan->selesai_at === null) {
            $data['selesai_at'] = now();
        }

        if ($request->hasFile('foto_bukti')) {
            $this->deleteFile($aduan->foto_bukti);
            $data = [...$data, ...$this->storeFile($request->file('foto_bukti'), 'bukti_harga')];
        } elseif ($request->boolean('remove_foto')) {
            $this->deleteFile($aduan->foto_bukti);
            $data = [...$data, 'foto_bukti' => null, 'nama_foto' => null];
        }

        if ($request->hasFile('bukti_tindak_lanjut')) {
            $this->deleteFile($aduan->bukti_tindak_lanjut_path);
            $stored = $this->storeFile($request->file('bukti_tindak_lanjut'), 'bukti_tindak_lanjut');
            $data['bukti_tindak_lanjut_path'] = $stored['foto_bukti'];
            $data['bukti_tindak_lanjut_nama'] = $stored['nama_foto'];
        }

        $fresh = DB::transaction(function () use ($aduan, $data, $oldStatus, $newStatus, $request) {
            $aduan->update($data);
            $updated = $aduan->fresh();

            if ($newStatus !== $oldStatus) {
                $catatan = $data['alasan_penolakan']
                    ?? $data['catatan_investigasi']
                    ?? $data['catatan_disposisi']
                    ?? null;

                AduanStatusHistory::create([
                    'aduan_harga_id' => $updated->id,
                    'user_id' => $request->user()->id,
                    'from_status' => $oldStatus,
                    'to_status' => $newStatus,
                    'catatan' => $catatan,
                    'created_at' => now(),
                ]);
            }

            if (
                $request->boolean('publikasikan_berita')
                && in_array($updated->status_verifikasi, ['Terverifikasi', 'Dalam Tindak Lanjut', 'Ditindaklanjuti', 'Selesai'], true)
            ) {
                $summaryText = $updated->ringkasan_publik
                    ?: $updated->catatan_disposisi
                    ?: "Aduan warga {$updated->kode_tiket} telah diperbarui ke status {$updated->status_verifikasi}.";

                $acuanText = $updated->het_acuan !== null
                    ? ($updated->jenis_harga_acuan ?: 'HET').' Rp '.number_format($updated->het_acuan, 0, ',', '.')
                    : 'Harga acuan belum tersedia';

                BeritaLaporan::create([
                    'judul' => "Tindak Lanjut Tiket {$updated->kode_tiket}: {$updated->nama_komoditas} di {$updated->lokasi_pasar}",
                    'kategori' => 'Tindak Lanjut',
                    'kawasan' => $updated->kawasan ?? 'Kawasan Tengah',
                    'wilayah' => $updated->wilayah,
                    'ringkasan' => $summaryText,
                    'isi_lengkap' => $summaryText.' Harga temuan: Rp '.number_format($updated->harga_dilaporkan, 0, ',', '.')." dibanding harga acuan {$acuanText}.",
                    'dampak_sebelum' => 'Rp '.number_format($updated->harga_dilaporkan, 0, ',', '.'),
                    'dampak_sesudah' => $updated->status_verifikasi,
                    'jumlah_aduan_terkait' => 1,
                    'sumber' => $request->user()->instansi ?: 'Disperindag & Satgas Pangan',
                    'tanggal_terbit' => now()->toDateString(),
                ]);
            }

            return $updated;
        });

        AuditLogger::log($request, 'aduan.updated', 'AduanHarga', $fresh->id, $fresh->kawasan, [
            'kode_tiket' => $fresh->kode_tiket,
            'from_status' => $oldStatus,
            'to_status' => $fresh->status_verifikasi,
            'kategori_penyebab' => $fresh->kategori_penyebab,
        ]);

        $fresh->load([
            'user:id,name,email,role',
            'verifier:id,name,role,instansi',
            'assignee:id,name,role,instansi,wilayah_kerja',
            'statusHistories.user:id,name,role',
        ]);

        return response()->json(OfficerAduanResource::make($fresh)->resolve($request));
    }

    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $aduan = $this->findAduan($id);
        $this->authorizeKawasan($request, $aduan->kawasan);

        $kodeTiket = $aduan->kode_tiket;
        $kawasan = $aduan->kawasan;
        $aduanId = $aduan->id;

        $this->deleteFile($aduan->foto_bukti);
        $this->deleteFile($aduan->bukti_tindak_lanjut_path);
        $aduan->delete();

        AuditLogger::log($request, 'aduan.deleted', 'AduanHarga', $aduanId, $kawasan, [
            'kode_tiket' => $kodeTiket,
        ]);

        return response()->json([
            'message' => 'Aduan harga berhasil dihapus.',
        ]);
    }

    public function foto(Request $request, int|string $id): StreamedResponse
    {
        $aduan = $this->findAduan($id);
        $this->authorizeSignedViewer($request, $aduan->kawasan);

        return $this->streamStoredFile($aduan->foto_bukti, $aduan->nama_foto);
    }

    public function buktiTindakLanjut(Request $request, int|string $id): StreamedResponse
    {
        $aduan = $this->findAduan($id);
        $this->authorizeSignedViewer($request, $aduan->kawasan);

        return $this->streamStoredFile($aduan->bukti_tindak_lanjut_path, $aduan->bukti_tindak_lanjut_nama);
    }

    private function authorizeSignedViewer(Request $request, ?string $kawasan): void
    {
        $uid = $request->query('uid');
        if ($uid === null) {
            return;
        }

        $viewer = \App\Models\User::find($uid);
        if (! $viewer || ! $viewer->is_active || ! $viewer->canAccessKawasan($kawasan)) {
            abort(403, 'Akses lampiran telah dicabut atau di luar wilayah penugasan Anda.');
        }
    }

    private function streamStoredFile(?string $path, ?string $name): StreamedResponse
    {
        if (! $path) {
            abort(404, 'File bukti tidak ditemukan.');
        }

        if (Storage::disk('local')->exists($path)) {
            return Storage::disk('local')->response($path, $name, [], 'inline');
        }

        if (Storage::disk('public')->exists($path)) {
            return Storage::disk('public')->response($path, $name, [], 'inline');
        }

        abort(404, 'File bukti tidak ditemukan.');
    }

    private function authorizeKawasan(Request $request, ?string $kawasan): void
    {
        if (! $request->user()?->canAccessKawasan($kawasan)) {
            abort(403, 'Anda tidak memiliki akses untuk laporan di luar wilayah penugasan Anda.');
        }
    }

    private function findAduan(int|string $id): AduanHarga
    {
        $aduan = AduanHarga::find($id);

        if (! $aduan) {
            abort(404, 'Aduan harga tidak ditemukan.');
        }

        return $aduan;
    }

    private function storeFile(UploadedFile $file, string $directory): array
    {
        return [
            'foto_bukti' => $file->store($directory, 'local'),
            'nama_foto' => $file->getClientOriginalName(),
        ];
    }

    private function deleteFile(?string $path): void
    {
        if (! $path) {
            return;
        }

        Storage::disk('local')->delete($path);
        Storage::disk('public')->delete($path);
    }
}
