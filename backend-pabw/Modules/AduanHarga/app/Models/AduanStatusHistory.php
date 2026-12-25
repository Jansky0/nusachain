<?php

namespace Modules\AduanHarga\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AduanStatusHistory extends Model
{
    public $timestamps = false;

    protected $table = 'aduan_status_histories';

    protected $fillable = [
        'aduan_harga_id',
        'user_id',
        'from_status',
        'to_status',
        'catatan',
        'created_at',
    ];

    protected $casts = [
        'aduan_harga_id' => 'integer',
        'user_id' => 'integer',
        'created_at' => 'datetime',
    ];

    public function aduan(): BelongsTo
    {
        return $this->belongsTo(AduanHarga::class, 'aduan_harga_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
