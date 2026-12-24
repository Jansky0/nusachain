<?php

namespace Modules\AduanHarga\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Komoditas\Models\KomoditasHarga;

class AduanHarga extends Model
{
    protected $table = 'aduan_hargas';

    protected $fillable = [
        'user_id',
        'komoditas_id',
        'nama_pelapor',
        'no_telepon_pelapor',
        'kawasan',
        'provinsi',
        'wilayah',
        'lokasi_pasar',
        'nama_komoditas',
        'harga_dilaporkan',
        'het_acuan',
        'keterangan',
        'foto_bukti',
        'nama_foto',
        'status_verifikasi',
        'catatan_disposisi',
        'verified_by',
        'verified_at',
    ];

    protected $hidden = [
        'foto_bukti',
    ];

    protected $casts = [
        'user_id' => 'integer',
        'komoditas_id' => 'integer',
        'harga_dilaporkan' => 'integer',
        'het_acuan' => 'integer',
        'verified_by' => 'integer',
        'verified_at' => 'datetime',
    ];

    protected $appends = [
        'kode_tiket',
        'foto_url',
        'selisih_het',
    ];

    public const STATUS_LIST = [
        'Menunggu Verifikasi',
        'Terverifikasi',
        'Ditindaklanjuti',
        'Ditolak',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    public function komoditas(): BelongsTo
    {
        return $this->belongsTo(KomoditasHarga::class, 'komoditas_id');
    }

    public function getKodeTiketAttribute(): string
    {
        return sprintf('#NC-%04d', (int) $this->id);
    }

    public function getFotoUrlAttribute(): ?string
    {
        if (! $this->foto_bukti) {
            return null;
        }

        return url("/api/aduan/{$this->id}/foto");
    }

    public function getSelisihHetAttribute(): int
    {
        return $this->harga_dilaporkan - $this->het_acuan;
    }
}
