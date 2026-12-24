<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PublicBeritaResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'judul' => $this->judul,
            'kategori' => $this->kategori,
            'kawasan' => $this->kawasan,
            'wilayah' => $this->wilayah,
            'ringkasan' => $this->ringkasan,
            'isi_lengkap' => $this->isi_lengkap,
            'dampak_sebelum' => $this->dampak_sebelum,
            'dampak_sesudah' => $this->dampak_sesudah,
            'jumlah_aduan_terkait' => (int) $this->jumlah_aduan_terkait,
            'sumber' => $this->sumber,
            'tanggal_terbit' => $this->tanggal_terbit?->toDateString(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
