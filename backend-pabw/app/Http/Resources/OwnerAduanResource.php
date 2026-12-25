<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Explicit allowlist for ticket-owner responses (create 201 and tracking-token lookup).
 * Never exposes internal IDs, officer identities, private investigation notes, or signed photo URLs.
 */
class OwnerAduanResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $publicData = (new PublicAduanResource($this->resource))->toArray($request);

        $safeHistory = [];
        if ($this->relationLoaded('statusHistories')) {
            $safeHistory = $this->statusHistories->map(function ($entry) {
                return [
                    'to_status' => $entry->to_status,
                    'created_at' => $entry->created_at?->toIso8601String(),
                    'keterangan' => $this->safeMilestoneLabel($entry->to_status),
                ];
            })->values()->all();
        }

        return [
            ...$publicData,
            'reported_at' => $this->reported_at?->toIso8601String(),
            'sumber_harga_acuan' => $this->sumber_harga_acuan,
            'dasar_regulasi_acuan' => $this->dasar_regulasi_acuan,
            'versi_acuan' => $this->versi_acuan,
            'selesai_at' => $this->selesai_at?->toIso8601String(),
            'alasan_penolakan' => $this->status_verifikasi === 'Ditolak' ? $this->alasan_penolakan : null,
            'riwayat_status' => $safeHistory,
        ];
    }

    private function safeMilestoneLabel(string $status): string
    {
        return match ($status) {
            'Menunggu Verifikasi' => 'Laporan diterima dan menunggu verifikasi petugas.',
            'Dalam Pemeriksaan' => 'Petugas sedang memeriksa stok dan kondisi wilayah terkait.',
            'Terverifikasi' => 'Laporan telah terverifikasi oleh petugas.',
            'Dalam Tindak Lanjut', 'Ditindaklanjuti' => 'Langkah tindak lanjut sedang dilaksanakan di wilayah terkait.',
            'Selesai' => 'Penanganan laporan telah selesai.',
            'Ditolak' => 'Laporan ditolak. Lihat alasan penolakan pada ringkasan tiket.',
            default => 'Status laporan diperbarui.',
        };
    }
}
