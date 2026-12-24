<?php

namespace Modules\Komoditas\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KomoditasHargaHistory extends Model
{
    protected $table = 'komoditas_harga_histories';

    protected $fillable = [
        'komoditas_harga_id',
        'harga_pasar',
        'het_resmi',
        'jenis_harga_acuan',
        'sumber_data',
        'updated_by',
        'catatan',
        'recorded_at',
    ];

    protected $casts = [
        'komoditas_harga_id' => 'integer',
        'harga_pasar' => 'integer',
        'het_resmi' => 'integer',
        'updated_by' => 'integer',
        'recorded_at' => 'datetime',
    ];

    public function komoditas(): BelongsTo
    {
        return $this->belongsTo(KomoditasHarga::class, 'komoditas_harga_id');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
