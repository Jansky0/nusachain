<?php

namespace Modules\AduanHarga\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\URL;
use Modules\Komoditas\Models\KomoditasHarga;

class AduanHarga extends Model
{
    protected $table = 'aduan_hargas';

    protected $fillable = [
        'client_submission_id',
        'tracking_token_hash',
        'payload_hash',
        'user_id',
        'komoditas_id',
        'nama_pelapor',
        'no_telepon_pelapor',
        'kawasan',
        'provinsi',
        'wilayah',
        'lokasi_pasar',
        'nama_komoditas',
        'satuan',
        'kategori_penyebab',
        'harga_dilaporkan',
        'het_acuan',
        'jenis_harga_acuan',
        'sumber_harga_acuan',
        'dasar_regulasi_acuan',
        'versi_acuan',
        'status_acuan',
        'reported_at',
        'keterangan',
        'foto_bukti',
        'nama_foto',
        'foto_sha256',
        'status_verifikasi',
        'catatan_disposisi',
        'catatan_investigasi',
        'alasan_penolakan',
        'ringkasan_publik',
        'bukti_tindak_lanjut_path',
        'bukti_tindak_lanjut_nama',
        'verified_by',
        'assigned_to',
        'verified_at',
        'selesai_at',
    ];

    protected $hidden = [
        'foto_bukti',
        'bukti_tindak_lanjut_path',
        'tracking_token_hash',
        'payload_hash',
        'foto_sha256',
    ];

    protected $casts = [
        'user_id' => 'integer',
        'komoditas_id' => 'integer',
        'harga_dilaporkan' => 'integer',
        'het_acuan' => 'integer',
        'verified_by' => 'integer',
        'assigned_to' => 'integer',
        'reported_at' => 'datetime',
        'verified_at' => 'datetime',
        'selesai_at' => 'datetime',
    ];

    protected $appends = [
        'kode_tiket',
        'foto_url',
        'bukti_tindak_lanjut_url',
        'has_foto',
        'selisih_het',
    ];

    public const STATUS_LIST = [
        'Menunggu Verifikasi',
        'Dalam Pemeriksaan',
        'Terverifikasi',
        'Dalam Tindak Lanjut',
        'Ditindaklanjuti',
        'Selesai',
        'Ditolak',
    ];

    public const KATEGORI_PENYEBAB_LIST = [
        'Keterbatasan Stok',
        'Kendala Distribusi',
        'Perubahan Harga Acuan',
        'Kondisi Pasar Lainnya',
        'Belum Ditentukan',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function komoditas(): BelongsTo
    {
        return $this->belongsTo(KomoditasHarga::class, 'komoditas_id');
    }

    public function statusHistories(): HasMany
    {
        return $this->hasMany(AduanStatusHistory::class, 'aduan_harga_id')->orderBy('created_at')->orderBy('id');
    }

    public function getKodeTiketAttribute(): string
    {
        return sprintf('#NC-%04d', (int) $this->id);
    }

    public function getHasFotoAttribute(): bool
    {
        return ! empty($this->foto_bukti);
    }

    public function getFotoUrlAttribute(): ?string
    {
        if (! $this->foto_bukti) {
            return null;
        }

        $params = ['id' => $this->id];
        if (auth()->check()) {
            $params['uid'] = auth()->id();
        }

        return URL::temporarySignedRoute('api.aduan.foto', now()->addMinutes(30), $params);
    }

    public function getBuktiTindakLanjutUrlAttribute(): ?string
    {
        if (! $this->bukti_tindak_lanjut_path) {
            return null;
        }

        $params = ['id' => $this->id];
        if (auth()->check()) {
            $params['uid'] = auth()->id();
        }

        return URL::temporarySignedRoute('api.aduan.bukti_tindak_lanjut', now()->addMinutes(30), $params);
    }

    public function getSelisihHetAttribute(): ?int
    {
        if ($this->het_acuan === null) {
            return null;
        }

        return $this->harga_dilaporkan - $this->het_acuan;
    }
}
