<?php

namespace Modules\Logistik\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class KapalLogistik extends Model
{
    protected $table = 'kapal_logistiks';

    protected $fillable = [
        'kode_kapal',
        'kawasan',
        'mmsi',
        'nama_kapal',
        'koridor_trayek',
        'rute_asal',
        'pelabuhan_transit',
        'rute_tujuan',
        'lokasi_perairan',
        'muatan_utama',
        'kapasitas_ton',
        'eta_tiba',
        'tinggi_gelombang_m',
        'kecepatan_knot',
        'haluan_derajat',
        'status_pelayaran',
        'persentase_progres',
        'latitude',
        'longitude',
        'catatan',
        'sumber_data',
        'data_updated_at',
        'updated_by',
    ];

    protected $casts = [
        'eta_tiba' => 'date',
        'data_updated_at' => 'datetime',
        'kapasitas_ton' => 'integer',
        'tinggi_gelombang_m' => 'float',
        'kecepatan_knot' => 'float',
        'haluan_derajat' => 'integer',
        'persentase_progres' => 'integer',
        'latitude' => 'float',
        'longitude' => 'float',
        'updated_by' => 'integer',
    ];

    public const KAWASAN_LIST = [
        'Kawasan Barat',
        'Kawasan Tengah',
        'Kawasan Timur',
    ];

    public const STATUS_LIST = [
        'Berlayar',
        'Tertunda Cuaca',
        'Bersandar',
    ];

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function penerimaanPasokans(): HasMany
    {
        return $this->hasMany(PenerimaanPasokan::class, 'kapal_logistik_id')->latest('diterima_at');
    }

    public function statusBadgeClass(): string
    {
        return match ($this->status_pelayaran) {
            'Berlayar' => 'text-bg-primary',
            'Tertunda Cuaca' => 'text-bg-danger',
            'Bersandar' => 'text-bg-success',
            default => 'text-bg-secondary',
        };
    }
}
