<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

class ProductionAdminSeeder extends Seeder
{
    public function run(): void
    {
        $email = trim((string) env('ADMIN_EMAIL', ''));
        $password = (string) env('ADMIN_PASSWORD', '');
        $name = trim((string) env('ADMIN_NAME', 'Administrator NusaChain'));
        $nip = trim((string) env('ADMIN_NIP', '000000000000000001'));

        if ($email === '' || strlen($password) < 12) {
            throw new RuntimeException(
                'ADMIN_EMAIL dan ADMIN_PASSWORD (minimal 12 karakter) wajib diatur di environment sebelum menjalankan ProductionAdminSeeder.'
            );
        }

        User::query()->updateOrCreate(
            ['email' => $email],
            [
                'nip' => $nip,
                'name' => $name,
                'role' => UserRole::Admin,
                'instansi' => 'Sekretariat Satgas Pangan & Maritim Nasional',
                'wilayah_kerja' => 'Nasional (Pusat)',
                'is_active' => true,
                'password' => $password,
            ],
        );
    }
}
