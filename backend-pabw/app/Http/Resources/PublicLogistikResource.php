<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Explicit allowlist for citizen-facing vessel/distribution info.
 * Excludes coordinates, MMSI, speed, heading, capacity, wave height, and internal notes.
 */
class PublicLogistikResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'kode_kapal' => $this->kode_kapal,
            'kawasan' => $this->kawasan,
            'nama_kapal' => $this->nama_kapal,
            'rute_asal' => $this->rute_asal,
            'rute_tujuan' => $this->rute_tujuan,
            'muatan_utama' => $this->muatan_utama,
            'eta_tiba' => $this->eta_tiba?->toDateString(),
            'status_pelayaran' => $this->status_pelayaran,
            'persentase_progres' => (int) $this->persentase_progres,
            'sumber_data' => $this->sumber_data ?: 'Manual Petugas',
            'data_updated_at' => $this->data_updated_at?->toIso8601String(),
        ];
    }
}
