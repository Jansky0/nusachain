<?php

namespace Modules\Logistik\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Komoditas\Models\KomoditasHarga;

class PenerimaanPasokan extends Model
{
    protected $table = 'penerimaan_pasokans';

    protected $fillable = [
        'kapal_logistik_id',
        'komoditas_harga_id',
        'kawasan',
        'wilayah',
        'jumlah_ton',
        'nomor_referensi',
        'diterima_oleh',
        'diterima_at',
        'catatan',
    ];

    protected $casts = [
        'kapal_logistik_id' => 'integer',
        'komoditas_harga_id' => 'integer',
        'jumlah_ton' => 'float',
        'diterima_oleh' => 'integer',
        'diterima_at' => 'datetime',
    ];

    public function kapal(): BelongsTo
    {
        return $this->belongsTo(KapalLogistik::class, 'kapal_logistik_id');
    }

    public function komoditas(): BelongsTo
    {
        return $this->belongsTo(KomoditasHarga::class, 'komoditas_harga_id');
    }

    public function penerima(): BelongsTo
    {
        return $this->belongsTo(User::class, 'diterima_oleh');
    }
}
