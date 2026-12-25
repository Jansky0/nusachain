<?php

namespace App\Models;

use App\Enums\UserRole;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Modules\AduanHarga\Models\AduanHarga;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'nip',
        'name',
        'email',
        'role',
        'instansi',
        'wilayah_kerja',
        'is_active',
        'password',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * The model's default attribute values.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'role' => 'logistik',
        'wilayah_kerja' => 'Nasional (Pusat)',
        'is_active' => true,
    ];

    public const WILAYAH_KERJA_LIST = [
        'Nasional (Pusat)',
        'Kawasan Barat',
        'Kawasan Tengah',
        'Kawasan Timur',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => UserRole::class,
            'is_active' => 'boolean',
        ];
    }

    public function isAdmin(): bool
    {
        return $this->role === UserRole::Admin;
    }

    public function isLogistik(): bool
    {
        return $this->role === UserRole::Logistik;
    }

    public function isDisperindag(): bool
    {
        return $this->role === UserRole::Disperindag;
    }

    public function hasRole(UserRole|string ...$roles): bool
    {
        foreach ($roles as $role) {
            if ($this->role === ($role instanceof UserRole ? $role : UserRole::tryFrom($role))) {
                return true;
            }
        }

        return false;
    }

    public function isRegionalScoped(): bool
    {
        if ($this->isAdmin()) {
            return false;
        }

        $wilayah = trim((string) ($this->wilayah_kerja ?? ''));

        return $wilayah !== '' && $wilayah !== 'Nasional (Pusat)';
    }

    public function scopedKawasan(): ?string
    {
        return $this->isRegionalScoped() ? trim((string) $this->wilayah_kerja) : null;
    }

    public function canAccessKawasan(?string $kawasan): bool
    {
        if (! $this->isRegionalScoped()) {
            return true;
        }

        return $kawasan === null || trim($kawasan) === $this->scopedKawasan();
    }

    public function aduanHargas(): HasMany
    {
        return $this->hasMany(AduanHarga::class, 'user_id');
    }

    public function verifiedAduans(): HasMany
    {
        return $this->hasMany(AduanHarga::class, 'verified_by');
    }

    public function peringatanKrisisLogs(): HasMany
    {
        return $this->hasMany(PeringatanKrisisLog::class, 'user_id');
    }

    public function toApiArray(): array
    {
        return [
            'id' => $this->id,
            'nip' => $this->nip,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role->value,
            'role_label' => $this->role->label(),
            'instansi' => $this->instansi,
            'wilayah_kerja' => $this->wilayah_kerja ?? 'Nasional (Pusat)',
            'is_active' => (bool) $this->is_active,
        ];
    }
}
