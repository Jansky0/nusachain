<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\BeritaLaporan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\Komoditas\Models\KomoditasHarga;
use Modules\Logistik\Models\KapalLogistik;
use Modules\Logistik\Models\PenerimaanPasokan;
use Tests\TestCase;

class SecurityAndDomainTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_authorization_matrix_and_read_time_attachment_revocation(): void
    {
        Storage::fake('local');

        $admin = User::where('email', 'admin@nusachain.id')->firstOrFail();
        $disperindag = User::where('email', 'disperindag@nusachain.id')->firstOrFail();
        $timur = User::where('email', 'timur@nusachain.id')->firstOrFail();

        // Buat petugas regional Barat untuk uji silang wilayah
        $barat = User::factory()->disperindag()->create([
            'email' => 'barat@nusachain.id',
            'wilayah_kerja' => 'Kawasan Barat',
            'is_active' => true,
            'password' => 'password',
        ]);

        // 1. Publik tidak bisa mengakses endpoint internal mana pun
        $this->getJson('/api/command-center')->assertStatus(401);
        $this->getJson('/api/audit-logs')->assertStatus(401);
        $this->getJson('/api/users')->assertStatus(401);
        $this->getJson('/api/aduan')->assertStatus(401);

        // 2. Buat aduan Kawasan Barat berfoto sebagai petugas Barat
        $baratToken = $barat->createToken('barat')->plainTextToken;
        $created = $this->withHeader('Authorization', "Bearer {$baratToken}")
            ->post('/api/aduan', [
                'kawasan' => 'Kawasan Barat',
                'wilayah' => 'Ranai (Natuna)',
                'lokasi_pasar' => 'Pasar Ranai',
                'nama_komoditas' => 'Beras Medium',
                'harga_dilaporkan' => 16500,
                'foto_bukti' => UploadedFile::fake()->create('nota.pdf', 50, 'application/pdf'),
            ], ['Accept' => 'application/json'])
            ->assertCreated();

        $aduanId = $created->json('id');
        $baratSignedUrl = $created->json('foto_url');
        $this->assertStringContainsString('uid='.$barat->id, $baratSignedUrl);

        // Saat petugas Barat masih aktif & di kawasan Barat -> 200
        $this->get($baratSignedUrl)->assertOk();

        // 3. Petugas Timur tidak boleh melihat detail/daftar aduan Barat
        $this->app['auth']->forgetGuards();
        $timurToken = $timur->createToken('timur')->plainTextToken;
        $this->withHeader('Authorization', "Bearer {$timurToken}")
            ->getJson("/api/aduan/{$aduanId}")
            ->assertStatus(403);

        // 4. Signed URL dengan uid milik petugas wilayah lain -> 403
        $wrongRegionUrl = URL::temporarySignedRoute('api.aduan.foto', now()->addMinutes(30), [
            'id' => $aduanId,
            'uid' => $timur->id,
        ]);
        $this->get($wrongRegionUrl)->assertStatus(403);

        // 5. Jika petugas Barat dinonaktifkan atau dipindah wilayah -> signed URL lama otomatis 403
        $barat->update(['is_active' => false]);
        $this->get($baratSignedUrl)->assertStatus(403);

        $barat->update(['is_active' => true, 'wilayah_kerja' => 'Kawasan Timur']);
        $this->get($baratSignedUrl)->assertStatus(403);

        // 6. Expired signed URL -> 403
        $expiredUrl = URL::temporarySignedRoute('api.aduan.foto', now()->subMinute(), [
            'id' => $aduanId,
            'uid' => $admin->id,
        ]);
        $this->get($expiredUrl)->assertStatus(403);

        // 7. Audit log hanya boleh diakses admin
        $this->app['auth']->forgetGuards();
        $dispToken = $disperindag->createToken('disp')->plainTextToken;
        $this->withHeader('Authorization', "Bearer {$dispToken}")
            ->getJson('/api/audit-logs')
            ->assertStatus(403);

        $this->app['auth']->forgetGuards();
        $adminToken = $admin->createToken('admin')->plainTextToken;
        $this->withHeader('Authorization', "Bearer {$adminToken}")
            ->getJson('/api/audit-logs?action=aduan.')
            ->assertOk();
    }

    public function test_complaint_state_machine_rejects_invalid_transitions_and_preserves_het_snapshot(): void
    {
        $disperindag = User::where('email', 'disperindag@nusachain.id')->firstOrFail();
        $token = $disperindag->createToken('disp')->plainTextToken;

        $komoditas = KomoditasHarga::where('wilayah', 'Kalabahi (Alor)')->firstOrFail();
        $originalHet = (int) $komoditas->het_resmi;

        $aduan = $this->postJson('/api/v1/aduan', [
            'client_submission_id' => 'state-test-001',
            'nama_pelapor' => 'Warga Uji',
            'wilayah' => $komoditas->wilayah,
            'lokasi_pasar' => 'Pasar Inpres',
            'nama_komoditas' => $komoditas->nama_komoditas,
            'harga_dilaporkan' => $originalHet + 4000,
            'reported_at' => now()->subHours(6)->toIso8601String(),
        ])->assertCreated()->json('data');

        $storedAduan = AduanHarga::where('client_submission_id', 'state-test-001')->firstOrFail();

        // Ubah HET resmi SETELAH aduan dibuat -> snapshot het_acuan aduan tidak berubah
        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/komoditas/{$komoditas->id}", [
                'het_resmi' => $originalHet + 1500,
            ])->assertOk();

        $this->assertSame($originalHet, (int) $storedAduan->fresh()->het_acuan);
        $this->assertSame($storedAduan->kode_tiket, $aduan['kode_tiket']);

        // Kirim ulang ID sama dengan isi berbeda -> 409 Conflict
        $this->postJson('/api/v1/aduan', [
            'client_submission_id' => 'state-test-001',
            'nama_pelapor' => 'Warga Uji',
            'wilayah' => $komoditas->wilayah,
            'lokasi_pasar' => 'Pasar Berbeda',
            'nama_komoditas' => $komoditas->nama_komoditas,
            'harga_dilaporkan' => 99999,
        ])->assertStatus(409);

        // Lompatan status tidak sah: Menunggu Verifikasi -> Selesai harus 422
        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/aduan/{$storedAduan->id}", [
                'status_verifikasi' => 'Selesai',
            ])->assertStatus(422);

        // Transisi sah ke Ditolak dengan alasan, lalu tolak transisi balik ke Selesai (422)
        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/aduan/{$storedAduan->id}", [
                'status_verifikasi' => 'Ditolak',
                'alasan_penolakan' => 'Bukti harga tidak sesuai lokasi pasar.',
            ])->assertOk();

        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/aduan/{$storedAduan->id}", [
                'status_verifikasi' => 'Selesai',
            ])->assertStatus(422);
    }

    public function test_priority_is_isolated_per_commodity_and_handles_zero_consumption(): void
    {
        $admin = User::where('email', 'admin@nusachain.id')->firstOrFail();
        $token = $admin->createToken('admin')->plainTextToken;

        // Tambahkan 2 komoditas di wilayah sama tanpa kapal tertunda: Gula kritis & Beras aman
        KomoditasHarga::create([
            'nama_komoditas' => 'Gula Pasir Tes',
            'satuan' => 'kg',
            'kawasan' => 'Kawasan Barat',
            'provinsi' => 'Aceh',
            'wilayah' => 'Sabang (Aceh)',
            'nama_gudang' => 'Gudang Sabang',
            'het_resmi' => 17500,
            'harga_pasar' => 18000,
            'stok_ton' => 2.0,
            'kapasitas_gudang_ton' => 100.0,
            'konsumsi_harian_ton' => 2.0,
            'ketahanan_hari' => 1,
            'status_stok' => 'Kritis',
        ]);

        KomoditasHarga::create([
            'nama_komoditas' => 'Beras Tes',
            'satuan' => 'kg',
            'kawasan' => 'Kawasan Barat',
            'provinsi' => 'Aceh',
            'wilayah' => 'Sabang (Aceh)',
            'nama_gudang' => 'Gudang Sabang',
            'het_resmi' => 12500,
            'harga_pasar' => 12500,
            'stok_ton' => 80.0,
            'kapasitas_gudang_ton' => 100.0,
            'konsumsi_harian_ton' => 4.0,
            'ketahanan_hari' => 20,
            'status_stok' => 'Aman',
        ]);

        KomoditasHarga::create([
            'nama_komoditas' => 'Minyak Nol Konsumsi',
            'satuan' => 'liter',
            'kawasan' => 'Kawasan Barat',
            'provinsi' => 'Aceh',
            'wilayah' => 'Sabang (Aceh)',
            'nama_gudang' => 'Gudang Sabang',
            'het_resmi' => 15700,
            'harga_pasar' => 16000,
            'stok_ton' => 15.0,
            'kapasitas_gudang_ton' => 100.0,
            'konsumsi_harian_ton' => 0.0,
            'ketahanan_hari' => 0,
            'status_stok' => 'Aman',
        ]);

        $res = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/command-center?kawasan=Kawasan%20Barat')
            ->assertOk();

        $items = collect($res->json('prioritas_komoditas'));
        $gula = $items->firstWhere('nama_komoditas', 'Gula Pasir Tes');
        $beras = $items->firstWhere('nama_komoditas', 'Beras Tes');
        $minyak = $items->firstWhere('nama_komoditas', 'Minyak Nol Konsumsi');

        $this->assertSame('Waspada', $gula['level']);
        $this->assertSame('Normal', $beras['level']);
        $this->assertTrue($minyak['data_tidak_lengkap']);
        $this->assertSame('Data Belum Lengkap', $minyak['level']);
    }

    public function test_supply_receipt_prevents_capacity_overflow_without_side_effects(): void
    {
        $logistik = User::where('email', 'logistik@nusachain.id')->firstOrFail();
        $token = $logistik->createToken('logistik')->plainTextToken;
        $kapal = KapalLogistik::where('kawasan', 'Kawasan Tengah')->firstOrFail();
        $komoditas = KomoditasHarga::where('kawasan', 'Kawasan Tengah')->firstOrFail();

        $stokBefore = (float) $komoditas->stok_ton;
        $beritaBefore = BeritaLaporan::count();
        $receiptsBefore = PenerimaanPasokan::count();

        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson("/api/logistik/{$kapal->id}/terima-pasokan", [
                'komoditas_harga_id' => $komoditas->id,
                'jumlah_ton' => $komoditas->kapasitas_gudang_ton + 50,
                'nomor_referensi' => 'SJ-OVERFLOW-001',
                'publikasikan_berita' => true,
            ])->assertStatus(422);

        $this->assertSame($stokBefore, (float) $komoditas->fresh()->stok_ton);
        $this->assertSame($beritaBefore, BeritaLaporan::count());
        $this->assertSame($receiptsBefore, PenerimaanPasokan::count());
    }

    public function test_public_rate_limit_blocks_spam_and_audit_log_excludes_secrets(): void
    {
        for ($i = 0; $i < 15; $i++) {
            $this->postJson('/api/v1/aduan', [
                'nama_pelapor' => 'Rate Test',
                'wilayah' => 'Kalabahi (Alor)',
                'lokasi_pasar' => 'Pasar Rate',
                'nama_komoditas' => 'Beras Medium',
                'harga_dilaporkan' => 17000,
            ])->assertStatus(201);
        }

        // Permintaan ke-16 dalam 1 menit wajib 429 Too Many Requests
        $this->postJson('/api/v1/aduan', [
            'nama_pelapor' => 'Rate Test',
            'wilayah' => 'Kalabahi (Alor)',
            'lokasi_pasar' => 'Pasar Rate',
            'nama_komoditas' => 'Beras Medium',
            'harga_dilaporkan' => 17000,
        ])->assertStatus(429);

        // Pastikan tidak ada password / token di audit_logs
        foreach (AuditLog::all() as $log) {
            $encoded = json_encode($log->metadata ?? []);
            $this->assertStringNotContainsString('"password"', $encoded);
            $this->assertStringNotContainsString('"access_token"', $encoded);
        }
    }

    public function test_health_and_cors_allow_submission_proof_header_and_proxy_https_scheme(): void
    {
        $this->getJson('/api/health')
            ->assertOk()
            ->assertJsonPath('status', 'ok')
            ->assertJsonPath('database', 'connected');

        $cors = $this->call('OPTIONS', '/api/v1/aduan', [], [], [], [
            'HTTP_ORIGIN' => 'http://localhost:5173',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
            'HTTP_ACCESS_CONTROL_REQUEST_HEADERS' => 'Content-Type, X-Submission-Proof',
        ]);
        $cors->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
        $allowedHeaders = strtolower((string) $cors->headers->get('Access-Control-Allow-Headers'));
        $this->assertStringContainsString('x-submission-proof', $allowedHeaders);

        // Trusted local proxy forwarding HTTPS must preserve https scheme
        $forwarded = $this->getJson('/api/health', [
            'X-Forwarded-Proto' => 'https',
        ]);
        $forwarded->assertOk();
    }

    public function test_same_origin_spa_fallback_serves_html_with_security_headers_without_masking_api_404(): void
    {
        $spaPath = public_path('spa.html');
        $hadSpa = is_file($spaPath);
        if (! $hadSpa) {
            file_put_contents($spaPath, '<!doctype html><html><body><div id="root">NusaChain</div></body></html>');
        }

        try {
            $this->get('/')
                ->assertOk()
                ->assertHeader('X-Frame-Options', 'DENY')
                ->assertHeader('X-Content-Type-Options', 'nosniff')
                ->assertSee('NusaChain', false);

            $this->get('/audit-logs')
                ->assertOk()
                ->assertHeader('X-Frame-Options', 'DENY')
                ->assertSee('NusaChain', false);

            $this->getJson('/api/endpoint-tidak-ada')
                ->assertStatus(404);

            $this->get('/.env')
                ->assertStatus(404);
        } finally {
            if (! $hadSpa && is_file($spaPath)) {
                unlink($spaPath);
            }
        }
    }

    public function test_showcase_data_seeder_is_idempotent_and_creates_no_demo_users(): void
    {
        $prevEmail = getenv('ADMIN_EMAIL');
        $prevPass = getenv('ADMIN_PASSWORD');
        putenv('ADMIN_EMAIL=admin-prod-test@nusachain.id');
        putenv('ADMIN_PASSWORD=SangatAman123!NusaChain');
        $_ENV['ADMIN_EMAIL'] = 'admin-prod-test@nusachain.id';
        $_ENV['ADMIN_PASSWORD'] = 'SangatAman123!NusaChain';

        try {
            \Modules\AduanHarga\Models\AduanStatusHistory::query()->delete();
            AduanHarga::query()->delete();
            \Modules\Komoditas\Models\KomoditasHargaHistory::query()->delete();
            KomoditasHarga::query()->delete();
            KapalLogistik::query()->delete();
            BeritaLaporan::query()->delete();
            \App\Models\PeringatanKrisisLog::query()->delete();
            User::query()->delete();

            $this->seed(\Database\Seeders\ProductionAdminSeeder::class);
            $this->assertSame(1, User::count());

            $this->seed(\Database\Seeders\ShowcaseDataSeeder::class);
            $this->seed(\Database\Seeders\ShowcaseDataSeeder::class);

            $this->assertSame(1, User::count());
            $this->assertSame(8, KapalLogistik::count());
            $this->assertSame(9, KomoditasHarga::count());
            $this->assertSame(6, AduanHarga::count());
            $this->assertSame(5, BeritaLaporan::count());
            $this->assertSame(3, \App\Models\PeringatanKrisisLog::count());
            $this->assertSame(45, \Modules\Komoditas\Models\KomoditasHargaHistory::count());
            $this->assertSame(10, \Modules\AduanHarga\Models\AduanStatusHistory::count());
        } finally {
            if ($prevEmail === false) {
                putenv('ADMIN_EMAIL');
                unset($_ENV['ADMIN_EMAIL']);
            } else {
                putenv("ADMIN_EMAIL={$prevEmail}");
                $_ENV['ADMIN_EMAIL'] = $prevEmail;
            }
            if ($prevPass === false) {
                putenv('ADMIN_PASSWORD');
                unset($_ENV['ADMIN_PASSWORD']);
            } else {
                putenv("ADMIN_PASSWORD={$prevPass}");
                $_ENV['ADMIN_PASSWORD'] = $prevPass;
            }
        }
    }
}
