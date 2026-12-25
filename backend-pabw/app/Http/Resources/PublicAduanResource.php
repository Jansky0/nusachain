<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Explicit allowlist for public citizen-facing complaint responses.
 * Excludes internal IDs, reporter identity, phone numbers, free-text keterangan,
 * attachment names/URLs, internal officer notes, and security hashes.
 */
class PublicAduanResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'kode_tiket' => $this->kode_tiket,
            'kawasan' => $this->kawasan,
            'provinsi' => $this->provinsi,
            'wilayah' => $this->wilayah,
            'lokasi_pasar' => $this->lokasi_pasar,
            'nama_komoditas' => $this->nama_komoditas,
            'satuan' => $this->satuan ?: 'kg',
            'harga_dilaporkan' => (int) $this->harga_dilaporkan,
            'het_acuan' => $this->het_acuan !== null ? (int) $this->het_acuan : null,
            'jenis_harga_acuan' => $this->jenis_harga_acuan,
            'status_acuan' => $this->status_acuan ?: ($this->het_acuan !== null ? 'Tersedia' : 'Belum Tersedia'),
            'selisih_het' => $this->selisih_het,
            'kategori_penyebab' => $this->kategori_penyebab,
            'status_verifikasi' => $this->status_verifikasi,
            'ringkasan_publik' => $this->ringkasan_publik,
            'has_foto' => (bool) $this->has_foto,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
