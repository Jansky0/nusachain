<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OwnerAduanResource;
use App\Http\Resources\PublicAduanResource;
use App\Http\Resources\PublicBeritaResource;
use App\Http\Resources\PublicLogistikResource;
use App\Models\BeritaLaporan;
use App\Services\AuditLogger;
use App\Services\ReferencePriceResolver;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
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
            ->get();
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
            'next_vessel' => $nextKapal ? PublicLogistikResource::make($nextKapal)->resolve($request) : null,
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
            ->get();

        return response()->json(PublicLogistikResource::collection($rows)->resolve($request));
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
            ->get();

        return response()->json(PublicAduanResource::collection($rows)->resolve($request));
    }

    public function aduanTrack(Request $request, ?string $token = null): JsonResponse
    {
        // Keep the legacy URL for installed clients. New clients avoid tokens in server access logs.
        $token ??= $request->bearerToken() ?? '';
        if (! preg_match('/^[a-f0-9]{48}$/', $token)) {
            abort(404, 'Tiket tidak ditemukan atau token pelacakan tidak valid.');
        }

        $aduan = AduanHarga::query()
            ->with('statusHistories')
            ->where('tracking_token_hash', hash('sha256', $token))
            ->first();

        if (! $aduan) {
            abort(404, 'Tiket tidak ditemukan atau token pelacakan tidak valid.');
        }

        return response()->json(OwnerAduanResource::make($aduan)->resolve($request))
            ->header('Cache-Control', 'private, no-store');
    }

    public function berita(Request $request): JsonResponse
    {
        $kawasan = $request->string('kawasan')->trim()->toString();

        $rows = BeritaLaporan::query()
            ->when($kawasan !== '', fn (Builder $query) => $query->where('kawasan', $kawasan))
            ->orderByDesc('tanggal_terbit')
            ->orderByDesc('id')
            ->get();

        return response()->json(PublicBeritaResource::collection($rows)->resolve($request));
    }

    public function beritaShow(Request $request, int|string $id): JsonResponse
    {
        $berita = BeritaLaporan::find($id);

        if (! $berita) {
            abort(404, 'Berita tidak ditemukan.');
        }

        return response()->json(PublicBeritaResource::make($berita)->resolve($request));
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
            'satuan' => ['nullable', 'string', 'max:20'],
            'jenis_harga_acuan' => ['nullable', Rule::in(KomoditasHarga::JENIS_HARGA_ACUAN_LIST)],
            'komoditas_id' => ['nullable', 'integer', 'exists:komoditas_hargas,id'],
            'harga_dilaporkan' => ['required', 'integer', 'min:100'],
            'het_acuan' => ['nullable', 'integer', 'min:100'],
            'reported_at' => ['nullable', 'date'],
            'keterangan' => ['nullable', 'string', 'max:1000'],
            'foto_bukti' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'mimetypes:image/jpeg,image/png,image/webp,application/pdf', 'max:5120'],
        ]);

        $fotoSha256 = null;
        if ($request->hasFile('foto_bukti')) {
            $realPath = $request->file('foto_bukti')->getRealPath();
            if ($realPath !== false && is_file($realPath)) {
                $fotoSha256 = hash_file('sha256', $realPath) ?: null;
            }
        }

        $resolver = app(ReferencePriceResolver::class);
        $resolved = $resolver->resolve(
            komoditasId: isset($validated['komoditas_id']) ? (int) $validated['komoditas_id'] : null,
            wilayah: $validated['wilayah'],
            namaKomoditas: $validated['nama_komoditas'],
            satuan: $validated['satuan'] ?? null,
            jenisAcuan: $validated['jenis_harga_acuan'] ?? null,
            reportedAtRaw: $validated['reported_at'] ?? null,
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
        $reportedAt = $validated['reported_at'] ?? null;
        $normalizedSatuan = trim((string) ($validated['satuan'] ?? $matchedKomoditas?->satuan ?? 'kg')) ?: 'kg';

        $canonicalPayload = [
            'wilayah' => mb_strtolower(trim((string) $validated['wilayah'])),
            'lokasi_pasar' => mb_strtolower(trim((string) $validated['lokasi_pasar'])),
            'nama_komoditas' => mb_strtolower(trim((string) $validated['nama_komoditas'])),
            'satuan' => mb_strtolower($normalizedSatuan),
            'harga_dilaporkan' => (int) $validated['harga_dilaporkan'],
            'nama_pelapor' => mb_strtolower(trim((string) $validated['nama_pelapor'])),
            'no_telepon_pelapor' => preg_replace('/\s+/', '', trim((string) ($validated['no_telepon_pelapor'] ?? ''))),
            'keterangan' => trim((string) ($validated['keterangan'] ?? '')),
            'reported_at' => trim((string) ($reportedAt ?? '')),
            'foto_sha256' => $fotoSha256 ?? '',
        ];
        $payloadHash = hash('sha256', (string) json_encode($canonicalPayload, JSON_UNESCAPED_UNICODE));

        // Idempotency: cegah duplikasi & konflik isi saat antrean offline dikirim ulang
        if (! empty($validated['client_submission_id'])) {
            $existing = AduanHarga::query()
                ->where('client_submission_id', $validated['client_submission_id'])
                ->first();

            if ($existing) {
                return $this->resolveExistingSubmission($request, $existing, $canonicalPayload, $payloadHash);
            }
        }

        $data = collect($validated)->except(['foto_bukti', 'reported_at', 'het_acuan', 'jenis_harga_acuan'])->toArray();
        $data['satuan'] = $normalizedSatuan;
        $data['status_verifikasi'] = 'Menunggu Verifikasi';
        $data['user_id'] = $request->user()?->id;
        $data['komoditas_id'] = $resolved['komoditas_id'];
        $data['kawasan'] = $data['kawasan'] ?? $matchedKomoditas?->kawasan ?? 'Kawasan Tengah';
        $data['provinsi'] = $data['provinsi'] ?? $matchedKomoditas?->provinsi;
        $data['reported_at'] = $resolved['reported_at'];
        $data['payload_hash'] = $payloadHash;
        $data['foto_sha256'] = $fotoSha256;

        // Otoritatif: abaikan het_acuan dari klien; simpan snapshot versi acuan resmi
        $data['het_acuan'] = $resolved['het_acuan'];
        $data['jenis_harga_acuan'] = $resolved['jenis_harga_acuan'];
        $data['sumber_harga_acuan'] = $resolved['sumber_harga_acuan'];
        $data['dasar_regulasi_acuan'] = $resolved['dasar_regulasi_acuan'];
        $data['versi_acuan'] = $resolved['versi_acuan'];
        $data['status_acuan'] = $resolved['status'];

        $trackingToken = $this->recoveryToken($request) ?? bin2hex(random_bytes(24));
        $data['tracking_token_hash'] = hash('sha256', $trackingToken);

        $storedFotoPath = null;
        if ($request->hasFile('foto_bukti')) {
            $file = $request->file('foto_bukti');
            $storedFotoPath = $file->store('bukti_harga', 'local');
            $data['foto_bukti'] = $storedFotoPath;
            $data['nama_foto'] = $file->getClientOriginalName();
        }

        try {
            $aduan = DB::transaction(function () use ($data, $reportedAt, $resolved) {
                $created = AduanHarga::create($data);

                $note = 'Laporan diterima dari masyarakat melalui aplikasi publik.';
                if ($reportedAt) {
                    $note .= " Waktu pencatatan offline perangkat: {$reportedAt}.";
                }
                if ($resolved['clock_note']) {
                    $note .= ' '.$resolved['clock_note'];
                }
                if ($resolved['status'] !== ReferencePriceResolver::STATUS_TERSEDIA) {
                    $note .= ' Harga acuan belum tersedia untuk verifikasi otomatis.';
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
        } catch (QueryException $e) {
            if ($storedFotoPath) {
                Storage::disk('local')->delete($storedFotoPath);
            }

            $sqlState = (string) ($e->errorInfo[0] ?? $e->getCode());
            if (! empty($validated['client_submission_id']) && in_array($sqlState, ['23000', '23505'], true)) {
                $existing = AduanHarga::query()
                    ->where('client_submission_id', $validated['client_submission_id'])
                    ->first();

                if ($existing) {
                    return $this->resolveExistingSubmission($request, $existing, $canonicalPayload, $payloadHash);
                }
            }

            throw $e;
        } catch (\Throwable $e) {
            if ($storedFotoPath) {
                Storage::disk('local')->delete($storedFotoPath);
            }
            throw $e;
        }

        $aduan->load('statusHistories');

        AuditLogger::log($request, 'aduan.public_submitted', 'AduanHarga', $aduan->id, $aduan->kawasan, [
            'kode_tiket' => $aduan->kode_tiket,
            'has_foto' => $aduan->has_foto,
            'wilayah' => $aduan->wilayah,
            'status_acuan' => $aduan->status_acuan,
        ]);

        $responseMessage = $resolved['status'] === ReferencePriceResolver::STATUS_TERSEDIA
            ? 'Aduan harga berhasil dikirim dan masuk ke Command Center.'
            : 'Laporan diterima. Harga acuan belum tersedia untuk verifikasi otomatis.';

        return response()->json([
            'message' => $responseMessage,
            'duplicate' => false,
            'tracking_token' => $trackingToken,
            'data' => OwnerAduanResource::make($aduan)->resolve($request),
        ], 201)->header('Cache-Control', 'private, no-store');
    }

    // The installation persists a separate random secret before the first POST.
    // Knowledge of a submission ID or an identical payload alone never grants access.
    private function recoveryToken(Request $request): ?string
    {
        $proof = $request->header('X-Submission-Proof');
        $id = $request->input('client_submission_id');
        if (! is_string($id) || $id === '' || ! is_string($proof) || ! preg_match('/^[a-f0-9]{64}$/D', $proof)) {
            return null;
        }

        return substr(hash_hmac('sha256', "aduan:v1:$id:$proof", app('encrypter')->getKey()), 0, 48);
    }

    /**
     * Compare canonical payload hash (with legacy null-hash fallback) without leaking existing data.
     */
    private function resolveExistingSubmission(
        Request $request,
        AduanHarga $existing,
        array $canonicalPayload,
        string $payloadHash,
    ): JsonResponse {
        if (! empty($existing->payload_hash)) {
            $samePayload = hash_equals($existing->payload_hash, $payloadHash);
        } else {
            // Backward compatibility untuk baris lama sebelum kolom payload_hash tersedia
            $existingFotoHash = $existing->foto_sha256;
            if ($existingFotoHash === null && $existing->foto_bukti && Storage::disk('local')->exists($existing->foto_bukti)) {
                $existingFotoHash = hash('sha256', (string) Storage::disk('local')->get($existing->foto_bukti));
            }

            $samePayload = mb_strtolower(trim((string) $existing->wilayah)) === $canonicalPayload['wilayah']
                && mb_strtolower(trim((string) $existing->lokasi_pasar)) === $canonicalPayload['lokasi_pasar']
                && mb_strtolower(trim((string) $existing->nama_komoditas)) === $canonicalPayload['nama_komoditas']
                && mb_strtolower(trim((string) ($existing->satuan ?: 'kg'))) === $canonicalPayload['satuan']
                && (int) $existing->harga_dilaporkan === $canonicalPayload['harga_dilaporkan']
                && mb_strtolower(trim((string) $existing->nama_pelapor)) === $canonicalPayload['nama_pelapor']
                && preg_replace('/\s+/', '', trim((string) ($existing->no_telepon_pelapor ?? ''))) === $canonicalPayload['no_telepon_pelapor']
                && trim((string) ($existing->keterangan ?? '')) === $canonicalPayload['keterangan']
                && (string) ($existingFotoHash ?? '') === $canonicalPayload['foto_sha256'];
        }

        if (! $samePayload) {
            return response()->json([
                'message' => 'ID pengiriman sudah digunakan untuk laporan berbeda dan tidak boleh menimpa data sebelumnya.',
            ], 409);
        }

        $token = $this->recoveryToken($request);
        $verified = $token !== null && hash_equals((string) $existing->tracking_token_hash, hash('sha256', $token));

        return response()->json([
            ...($verified ? ['tracking_token' => $token] : []),
            'message' => 'Laporan sudah pernah diterima sebelumnya.',
            'duplicate' => true,
            'data' => PublicAduanResource::make($existing)->resolve($request),
        ], 200);
    }
}
