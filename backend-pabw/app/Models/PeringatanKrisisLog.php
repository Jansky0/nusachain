<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\URL;

class PeringatanKrisisLog extends Model
{
    protected $table = 'peringatan_krisis_logs';

    protected $fillable = [
        'user_id',
        'kawasan',
        'provinsi',
        'wilayah',
        'level_krisis',
        'tindakan',
        'komoditas_fokus',
        'kuota_rekomendasi_ton',
        'lokasi_intervensi',
        'catatan_keputusan',
        'dokumen_path',
        'dokumen_nama',
    ];

    protected $hidden = [
        'dokumen_path',
    ];

    protected $casts = [
        'user_id' => 'integer',
        'kuota_rekomendasi_ton' => 'float',
    ];

    protected $appends = [
        'dokumen_url',
    ];

    public const TINDAKAN_LIST = [
        'Operasi Pasar Murah',
        'Tunda Peringatan',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function getDokumenUrlAttribute(): ?string
    {
        if (! $this->dokumen_path) {
            return null;
        }

        $params = ['id' => $this->id];
        if (auth()->check()) {
            $params['uid'] = auth()->id();
        }

        return URL::temporarySignedRoute('api.ews.dokumen', now()->addMinutes(30), $params);
    }
}
