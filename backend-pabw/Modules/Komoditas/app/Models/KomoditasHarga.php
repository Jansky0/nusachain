<?php

namespace Modules\Komoditas\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KomoditasHarga extends Model
{
    protected $table = 'komoditas_hargas';

    protected $fillable = [
        'nama_komoditas',
        'satuan',
        'kawasan',
        'provinsi',
        'wilayah',
        'nama_gudang',
        'het_resmi',
        'zona_het',
        'nomor_sk_bapanas',
        'harga_pasar',
        'stok_ton',
        'kapasitas_gudang_ton',
        'konsumsi_harian_ton',
        'ketahanan_hari',
        'status_stok',
        'updated_by',
    ];

    protected $casts = [
        'het_resmi' => 'integer',
        'harga_pasar' => 'integer',
        'stok_ton' => 'float',
        'kapasitas_gudang_ton' => 'float',
        'konsumsi_harian_ton' => 'float',
        'ketahanan_hari' => 'integer',
        'updated_by' => 'integer',
    ];

    protected $appends = [
        'selisih_het',
        'persen_disparitas',
        'persen_isi_gudang',
    ];

    public const KAWASAN_LIST = [
        'Kawasan Barat',
        'Kawasan Tengah',
        'Kawasan Timur',
    ];

    public const ZONA_HET_LIST = [
        'Zona 1',
        'Zona 2',
        'Zona 3',
    ];

    public const STATUS_LIST = [
        'Aman',
        'Waspada',
        'Kritis',
    ];

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function getSelisihHetAttribute(): int
    {
        return $this->harga_pasar - $this->het_resmi;
    }

    public function getPersenDisparitasAttribute(): float
    {
        return round((($this->harga_pasar - $this->het_resmi) / max($this->het_resmi, 1)) * 100, 1);
    }

    public function getPersenIsiGudangAttribute(): float
    {
        $kapasitas = max((float) ($this->kapasitas_gudang_ton ?: 100), 1);

        return round(min(100, ($this->stok_ton / $kapasitas) * 100), 1);
    }

    public function statusBadgeClass(): string
    {
        return match ($this->status_stok) {
            'Aman' => 'text-bg-success',
            'Waspada' => 'text-bg-warning',
            'Kritis' => 'text-bg-danger',
            default => 'text-bg-secondary',
        };
    }
}
