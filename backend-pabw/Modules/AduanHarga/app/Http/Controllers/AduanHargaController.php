<?php

namespace Modules\AduanHarga\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\BeritaLaporan;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Modules\AduanHarga\Http\Requests\StoreAduanRequest;
use Modules\AduanHarga\Http\Requests\UpdateAduanRequest;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\Komoditas\Models\KomoditasHarga;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AduanHargaController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $search = $request->string('search')->trim()->toString();
        $status = $request->string('status')->trim()->toString();
        $kawasan = $request->string('kawasan')->trim()->toString();

        $rows = AduanHarga::query()
            ->with(['user:id,name,email,role', 'verifier:id,name,role'])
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
            ->latest()
            ->get();

        return response()->json($rows);
    }

    public function show(int|string $id): JsonResponse
    {
        $aduan = $this->findAduan($id)->load([
            'user:id,name,email,role',
            'verifier:id,name,role,instansi',
            'komoditas:id,nama_komoditas,kawasan,provinsi,wilayah,het_resmi,zona_het,nomor_sk_bapanas,harga_pasar,satuan',
        ]);

        return response()->json($aduan);
    }

    public function store(StoreAduanRequest $request): JsonResponse
    {
        $data = $request->safe()->except('foto_bukti');
        $user = $request->user();

        $data['user_id'] = $user?->id;
        if (blank($data['nama_pelapor'] ?? null)) {
            $data['nama_pelapor'] = $user?->name ?? 'Petugas Disperindag';
        }

        if (empty($data['status_verifikasi'])) {
            $data['status_verifikasi'] = 'Menunggu Verifikasi';
        }

        if ($data['status_verifikasi'] !== 'Menunggu Verifikasi' && $user) {
            $data['verified_by'] = $user->id;
            $data['verified_at'] = now();
        }

        $matchedKomoditas = null;
        if (! empty($data['komoditas_id'])) {
            $matchedKomoditas = KomoditasHarga::find($data['komoditas_id']);
        } else {
            $matchedKomoditas = KomoditasHarga::query()
                ->where('wilayah', $data['wilayah'])
                ->where('nama_komoditas', $data['nama_komoditas'])
                ->first()
                ?? KomoditasHarga::query()->where('wilayah', $data['wilayah'])->first()
                ?? KomoditasHarga::query()->where('nama_komoditas', $data['nama_komoditas'])->first();
            $data['komoditas_id'] = $matchedKomoditas?->id;
        }

        $data['kawasan'] = $data['kawasan'] ?? $matchedKomoditas?->kawasan ?? 'Kawasan Tengah';
        $data['provinsi'] = $data['provinsi'] ?? $matchedKomoditas?->provinsi;

        if ($request->hasFile('foto_bukti')) {
            $data = [...$data, ...$this->storeFile($request->file('foto_bukti'))];
        }

        $aduan = AduanHarga::create($data)->load(['user:id,name,email,role', 'verifier:id,name,role']);

        return response()->json($aduan, 201);
    }

    public function update(UpdateAduanRequest $request, int|string $id): JsonResponse
    {
        $aduan = $this->findAduan($id);
        $data = $request->safe()->except(['foto_bukti', 'remove_foto', 'publikasikan_berita']);

        if (array_key_exists('nama_komoditas', $data) && empty($data['komoditas_id'])) {
            $targetWilayah = $data['wilayah'] ?? $aduan->wilayah;
            $matchedKomoditas = KomoditasHarga::query()
                ->where('wilayah', $targetWilayah)
                ->where('nama_komoditas', $data['nama_komoditas'])
                ->first()
                ?? KomoditasHarga::query()->where('nama_komoditas', $data['nama_komoditas'])->first();
            $data['komoditas_id'] = $matchedKomoditas?->id;
            $data['kawasan'] = $data['kawasan'] ?? $matchedKomoditas?->kawasan ?? $aduan->kawasan;
            $data['provinsi'] = $data['provinsi'] ?? $matchedKomoditas?->provinsi ?? $aduan->provinsi;
        }

        if (
            isset($data['status_verifikasi'])
            && in_array($data['status_verifikasi'], ['Terverifikasi', 'Ditindaklanjuti', 'Ditolak'], true)
        ) {
            $data['verified_by'] = $request->user()->id;
            $data['verified_at'] = now();
        }

        if ($request->hasFile('foto_bukti')) {
            $this->deleteFile($aduan);
            $data = [...$data, ...$this->storeFile($request->file('foto_bukti'))];
        } elseif ($request->boolean('remove_foto')) {
            $this->deleteFile($aduan);
            $data = [...$data, 'foto_bukti' => null, 'nama_foto' => null];
        }

        $aduan->update($data);
        $fresh = $aduan->fresh()->load(['user:id,name,email,role', 'verifier:id,name,role,instansi']);

        if (
            $request->boolean('publikasikan_berita')
            && in_array($fresh->status_verifikasi, ['Terverifikasi', 'Ditindaklanjuti'], true)
        ) {
            BeritaLaporan::create([
                'judul' => "Tindak Lanjut Tiket {$fresh->kode_tiket}: {$fresh->nama_komoditas} di {$fresh->lokasi_pasar}",
                'kategori' => 'Tindak Lanjut',
                'kawasan' => $fresh->kawasan ?? 'Kawasan Tengah',
                'wilayah' => $fresh->wilayah,
                'ringkasan' => $fresh->catatan_disposisi ?: "Aduan warga {$fresh->kode_tiket} telah diverifikasi petugas Disperindag.",
                'isi_lengkap' => ($fresh->catatan_disposisi ?: 'Laporan diverifikasi petugas lapangan.')." Harga temuan: Rp ".number_format($fresh->harga_dilaporkan, 0, ',', '.').' dibanding HET acuan Rp '.number_format($fresh->het_acuan, 0, ',', '.').'.',
                'dampak_sebelum' => 'Rp '.number_format($fresh->harga_dilaporkan, 0, ',', '.'),
                'dampak_sesudah' => $fresh->status_verifikasi,
                'jumlah_aduan_terkait' => 1,
                'sumber' => $request->user()->instansi ?: 'Disperindag & Satgas Pangan',
                'tanggal_terbit' => now()->toDateString(),
            ]);
        }

        return response()->json($fresh);
    }

    public function destroy(int|string $id): JsonResponse
    {
        $aduan = $this->findAduan($id);
        $this->deleteFile($aduan);
        $aduan->delete();

        return response()->json([
            'message' => 'Aduan harga berhasil dihapus.',
        ]);
    }

    public function foto(int|string $id): StreamedResponse
    {
        $aduan = $this->findAduan($id);

        if (! $aduan->foto_bukti) {
            abort(404, 'File bukti tidak ditemukan.');
        }

        if (Storage::disk('local')->exists($aduan->foto_bukti)) {
            return Storage::disk('local')->response($aduan->foto_bukti, $aduan->nama_foto, [], 'inline');
        }

        if (Storage::disk('public')->exists($aduan->foto_bukti)) {
            return Storage::disk('public')->response($aduan->foto_bukti, $aduan->nama_foto, [], 'inline');
        }

        abort(404, 'File bukti tidak ditemukan.');
    }

    private function findAduan(int|string $id): AduanHarga
    {
        $aduan = AduanHarga::find($id);

        if (! $aduan) {
            abort(404, 'Aduan harga tidak ditemukan.');
        }

        return $aduan;
    }

    private function storeFile(UploadedFile $file): array
    {
        return [
            'foto_bukti' => $file->store('bukti_harga', 'local'),
            'nama_foto' => $file->getClientOriginalName(),
        ];
    }

    private function deleteFile(AduanHarga $aduan): void
    {
        if (! $aduan->foto_bukti) {
            return;
        }

        Storage::disk('local')->delete($aduan->foto_bukti);
        Storage::disk('public')->delete($aduan->foto_bukti);
    }
}
