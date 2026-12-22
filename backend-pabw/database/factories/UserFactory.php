<?php

namespace Database\Factories;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    protected static ?string $password;

    public function definition(): array
    {
        return [
            'nip' => fake()->unique()->numerify('199###############'),
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'role' => UserRole::Logistik,
            'instansi' => 'Unit Pelabuhan & Gudang Bulog Nasional',
            'wilayah_kerja' => 'Nasional (Pusat)',
            'is_active' => true,
            'password' => static::$password ??= Hash::make('password'),
            'remember_token' => Str::random(10),
        ];
    }

    public function admin(): static
    {
        return $this->state(fn () => [
            'role' => UserRole::Admin,
            'instansi' => 'Sekretariat Satgas Pangan & Maritim Nasional',
            'wilayah_kerja' => 'Nasional (Pusat)',
        ]);
    }

    public function logistik(): static
    {
        return $this->state(fn () => [
            'role' => UserRole::Logistik,
            'instansi' => 'Perum BULOG & Koordinator Tol Laut',
            'wilayah_kerja' => 'Nasional (Pusat)',
        ]);
    }

    public function disperindag(): static
    {
        return $this->state(fn () => [
            'role' => UserRole::Disperindag,
            'instansi' => 'Ditjen Perdagangan Dalam Negeri & Disperindag 3T',
            'wilayah_kerja' => 'Nasional (Pusat)',
        ]);
    }

    public function inactive(): static
    {
        return $this->state(fn () => [
            'is_active' => false,
        ]);
    }
}
