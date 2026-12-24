<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Explicit allowlist for authenticated Command Center officers (admin/disperindag/logistik).
 * Excludes internal storage paths and security hashes.
 */
class OfficerAduanResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'kode_tiket' => $this->kode_tiket,
            'komoditas_id' => $this->komoditas_id,
            'nama_pelapor' => $this->nama_pelapor,
            'no_telepon_pelapor' => $this->no_telepon_pelapor,
            'kawasan' => $this->kawasan,
            'provinsi' => $this->provinsi,
            'wilayah' => $this->wilayah,
            'lokasi_pasar' => $this->lokasi_pasar,
            'nama_komoditas' => $this->nama_komoditas,
            'satuan' => $this->satuan ?: 'kg',
            'kategori_penyebab' => $this->kategori_penyebab,
            'harga_dilaporkan' => (int) $this->harga_dilaporkan,
            'het_acuan' => $this->het_acuan !== null ? (int) $this->het_acuan : null,
            'jenis_harga_acuan' => $this->jenis_harga_acuan,
            'sumber_harga_acuan' => $this->sumber_harga_acuan,
            'dasar_regulasi_acuan' => $this->dasar_regulasi_acuan,
            'versi_acuan' => $this->versi_acuan,
            'status_acuan' => $this->status_acuan ?: ($this->het_acuan !== null ? 'Tersedia' : 'Belum Tersedia'),
            'selisih_het' => $this->selisih_het,
            'reported_at' => $this->reported_at?->toIso8601String(),
            'keterangan' => $this->keterangan,
            'status_verifikasi' => $this->status_verifikasi,
            'catatan_disposisi' => $this->catatan_disposisi,
            'catatan_investigasi' => $this->catatan_investigasi,
            'alasan_penolakan' => $this->alasan_penolakan,
            'ringkasan_publik' => $this->ringkasan_publik,
            'has_foto' => (bool) $this->has_foto,
            'nama_foto' => $this->nama_foto,
            'foto_url' => $this->foto_url,
            'bukti_tindak_lanjut_nama' => $this->bukti_tindak_lanjut_nama,
            'bukti_tindak_lanjut_url' => $this->bukti_tindak_lanjut_url,
            'verified_at' => $this->verified_at?->toIso8601String(),
            'selesai_at' => $this->selesai_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'user' => $this->whenLoaded('user', fn () => $this->user ? [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'email' => $this->user->email,
                'role' => $this->user->role,
            ] : null),
            'verifier' => $this->whenLoaded('verifier', fn () => $this->verifier ? [
                'id' => $this->verifier->id,
                'name' => $this->verifier->name,
                'role' => $this->verifier->role,
                'instansi' => $this->verifier->instansi ?? null,
            ] : null),
            'assignee' => $this->whenLoaded('assignee', fn () => $this->assignee ? [
                'id' => $this->assignee->id,
                'name' => $this->assignee->name,
                'role' => $this->assignee->role,
                'instansi' => $this->assignee->instansi ?? null,
                'wilayah_kerja' => $this->assignee->wilayah_kerja ?? null,
            ] : null),
            'komoditas' => $this->whenLoaded('komoditas', fn () => $this->komoditas ? [
                'id' => $this->komoditas->id,
                'nama_komoditas' => $this->komoditas->nama_komoditas,
                'kawasan' => $this->komoditas->kawasan,
                'provinsi' => $this->komoditas->provinsi,
                'wilayah' => $this->komoditas->wilayah,
                'het_resmi' => (int) $this->komoditas->het_resmi,
                'jenis_harga_acuan' => $this->komoditas->jenis_harga_acuan,
                'zona_het' => $this->komoditas->zona_het,
                'nomor_sk_bapanas' => $this->komoditas->nomor_sk_bapanas,
                'sumber_harga' => $this->komoditas->sumber_harga,
                'harga_pasar' => (int) $this->komoditas->harga_pasar,
                'stok_ton' => (float) $this->komoditas->stok_ton,
                'ketahanan_hari' => (int) $this->komoditas->ketahanan_hari,
                'status_stok' => $this->komoditas->status_stok,
                'satuan' => $this->komoditas->satuan,
            ] : null),
            'status_histories' => $this->whenLoaded('statusHistories', fn () => $this->statusHistories->map(fn ($h) => [
                'id' => $h->id,
                'from_status' => $h->from_status,
                'to_status' => $h->to_status,
                'catatan' => $h->catatan,
                'created_at' => $h->created_at?->toIso8601String(),
                'user' => $h->relationLoaded('user') && $h->user ? [
                    'id' => $h->user->id,
                    'name' => $h->user->name,
                    'role' => $h->user->role,
                ] : null,
            ])->values()->all()),
        ];
    }
}
