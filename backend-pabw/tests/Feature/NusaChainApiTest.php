<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\BeritaLaporan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\Komoditas\Models\KomoditasHarga;
use Modules\Logistik\Models\KapalLogistik;
use Tests\TestCase;

class NusaChainApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_health_check_endpoint_returns_ok(): void
    {
        $this->getJson('/api/health')
            ->assertOk()
            ->assertJsonPath('status', 'ok')
            ->assertJsonPath('database', 'connected');
    }

    public function test_officer_login_logout_and_inactive_token_revocation(): void
    {
        $this->postJson('/api/auth/register', [
            'name' => 'Warga Asing',
            'email' => 'warga@example.com',
            'password' => 'password123',
        ])->assertStatus(404);

        $this->postJson('/api/auth/login', [
            'login' => 'disperindag@nusachain.id',
            'password' => 'salah',
        ])->assertStatus(401);

        $this->assertTrue(AuditLog::where('action', 'auth.login_failed')->exists());

        $this->postJson('/api/auth/login', [
            'login' => 'nonaktif@nusachain.id',
            'password' => 'password',
        ])->assertStatus(403);

        $nipLogin = $this->postJson('/api/auth/login', [
            'login' => '199411022019021007',
            'password' => 'password',
        ]);
        $nipLogin->assertOk()
            ->assertJsonPath('user.role', UserRole::Logistik->value)
            ->assertJsonStructure(['access_token', 'expires_at', 'user']);

        $token = $nipLogin->json('access_token');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('nip', '199411022019021007');

        // Menonaktifkan akun melalui Admin harus mencabut token lama
        $this->app['auth']->forgetGuards();
        $admin = User::where('email', 'admin@nusachain.id')->firstOrFail();
        $adminToken = $admin->createToken('admin')->plainTextToken;
        $logistik = User::where('email', 'logistik@nusachain.id')->firstOrFail();

        $this->withHeader('Authorization', "Bearer {$adminToken}")
            ->patchJson("/api/users/{$logistik->id}", ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('is_active', false);

        $this->app['auth']->forgetGuards();

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/auth/me')
            ->assertStatus(401);
    }

    public function test_regional_officer_is_scoped_to_assigned_kawasan(): void
    {
        $timur = User::where('email', 'timur@nusachain.id')->firstOrFail();
        $token = $timur->createToken('timur')->plainTextToken;

        // Hanya boleh melihat kapal Kawasan Timur
        $list = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/logistik')
            ->assertOk();

        foreach ($list->json() as $row) {
            $this->assertSame('Kawasan Timur', $row['kawasan']);
        }

        // Ditolak mengakses kapal Kawasan Barat (403)
        $kapalBarat = KapalLogistik::where('kawasan', 'Kawasan Barat')->firstOrFail();
        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson("/api/logistik/{$kapalBarat->id}")
            ->assertStatus(403);

        // Ditolak mengubah stok komoditas Kawasan Barat (403)
        $komoditasBarat = KomoditasHarga::where('kawasan', 'Kawasan Barat')->firstOrFail();
        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/stok-gudang/{$komoditasBarat->id}", ['stok_ton' => 50])
            ->assertStatus(403);
    }

    public function test_rbac_logistik_can_confirm_supply_receipt_and_prevent_duplicate(): void
    {
        $logistik = User::where('email', 'logistik@nusachain.id')->firstOrFail();
        $token = $logistik->createToken('logistik')->plainTextToken;

        $kapal = KapalLogistik::where('kawasan', 'Kawasan Tengah')->firstOrFail();
        $komoditas = KomoditasHarga::where('kawasan', 'Kawasan Tengah')->firstOrFail();
        $oldStok = (float) $komoditas->stok_ton;
        $addTon = 10.0;
        $kapasitas = max((float) $komoditas->kapasitas_gudang_ton, $oldStok + 20.0);
        $komoditas->update(['kapasitas_gudang_ton' => $kapasitas]);

        $beritaBefore = BeritaLaporan::count();

        $receipt = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson("/api/logistik/{$kapal->id}/terima-pasokan", [
                'komoditas_harga_id' => $komoditas->id,
                'jumlah_ton' => $addTon,
                'nomor_referensi' => 'SJ-TEST-2026-001',
                'catatan' => 'Bongkar muat selesai tanpa kerusakan.',
                'publikasikan_berita' => true,
            ]);

        $receipt->assertCreated()
            ->assertJsonPath('kapal.status_pelayaran', 'Bersandar')
            ->assertJsonPath('kapal.persentase_progres', 100);

        $this->assertEquals($oldStok + $addTon, (float) $komoditas->fresh()->stok_ton);
        $this->assertEquals($beritaBefore + 1, BeritaLaporan::count());

        // Pengiriman ulang dengan nomor_referensi sama -> 422
        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson("/api/logistik/{$kapal->id}/terima-pasokan", [
                'komoditas_harga_id' => $komoditas->id,
                'jumlah_ton' => $addTon,
                'nomor_referensi' => 'SJ-TEST-2026-001',
            ])->assertStatus(422);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/penerimaan-pasokan')
            ->assertOk()
            ->assertJsonFragment(['nomor_referensi' => 'SJ-TEST-2026-001']);
    }

    public function test_disperindag_5_stage_complaint_workflow_and_signed_attachments(): void
    {
        Storage::fake('local');

        $this->app['auth']->forgetGuards();
        $disperindag = User::where('email', 'disperindag@nusachain.id')->firstOrFail();
        $token = $disperindag->createToken('disperindag')->plainTextToken;

        $created = $this->withHeader('Authorization', "Bearer {$token}")
            ->post('/api/aduan', [
                'wilayah' => 'Kalabahi (Alor)',
                'lokasi_pasar' => 'Pasar Kadelang',
                'nama_komoditas' => 'Beras Medium',
                'harga_dilaporkan' => 18500,
                'keterangan' => 'Temuan sidak pasar',
                'foto_bukti' => UploadedFile::fake()->create('nota.jpg', 120, 'image/jpeg'),
            ], ['Accept' => 'application/json']);

        $created->assertCreated()
            ->assertJsonPath('kode_tiket', sprintf('#NC-%04d', $created->json('id')));

        $aduanId = $created->json('id');
        $signedFotoUrl = $created->json('foto_url');

        // Tanpa signature -> 403
        $this->get("/api/aduan/{$aduanId}/foto")->assertStatus(403);
        // Dengan signed URL -> 200
        $this->get($signedFotoUrl)->assertOk();

        // Ditolak tanpa alasan -> 422
        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/aduan/{$aduanId}", [
                'status_verifikasi' => 'Ditolak',
            ])->assertStatus(422);

        // Transisi: Dalam Pemeriksaan -> Terverifikasi -> Selesai + bukti tindak lanjut
        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/aduan/{$aduanId}", [
                'status_verifikasi' => 'Dalam Pemeriksaan',
                'kategori_penyebab' => 'Kendala Distribusi',
                'catatan_investigasi' => 'Tim sedang mengecek stok gudang penyangga.',
            ])->assertOk()
            ->assertJsonPath('status_verifikasi', 'Dalam Pemeriksaan')
            ->assertJsonPath('kategori_penyebab', 'Kendala Distribusi');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/aduan/{$aduanId}", [
                'status_verifikasi' => 'Terverifikasi',
                'catatan_disposisi' => 'Laporan terkonfirmasi valid.',
            ])->assertOk()
            ->assertJsonPath('status_verifikasi', 'Terverifikasi');

        $completed = $this->withHeader('Authorization', "Bearer {$token}")
            ->post("/api/aduan/{$aduanId}", [
                '_method' => 'PATCH',
                'status_verifikasi' => 'Selesai',
                'ringkasan_publik' => 'Pasokan sudah tiba dan harga kembali stabil.',
                'bukti_tindak_lanjut' => UploadedFile::fake()->create('hasil-sidak.pdf', 80, 'application/pdf'),
                'publikasikan_berita' => '1',
            ], ['Accept' => 'application/json']);

        $completed->assertOk()
            ->assertJsonPath('status_verifikasi', 'Selesai')
            ->assertJsonCount(4, 'status_histories');

        $this->assertNotNull($completed->json('selesai_at'));
        $this->get("/api/aduan/{$aduanId}/bukti-tindak-lanjut")->assertStatus(403);
        $this->get($completed->json('bukti_tindak_lanjut_url'))->assertOk();

        // EWS dokumen juga wajib signed URL
        $ews = $this->withHeader('Authorization', "Bearer {$token}")
            ->post('/api/ews', [
                'wilayah' => 'Kalabahi (Alor)',
                'level_krisis' => 'SIAGA KRISIS 1',
                'tindakan' => 'Operasi Pasar Murah',
                'komoditas_fokus' => 'Beras Medium',
                'kuota_rekomendasi_ton' => 15,
                'catatan_keputusan' => 'Pelepasan buffer stock segera.',
                'dokumen' => UploadedFile::fake()->create('berita-acara.pdf', 80, 'application/pdf'),
            ], ['Accept' => 'application/json']);

        $ews->assertCreated();
        $this->get('/api/ews/'.$ews->json('id').'/dokumen')->assertStatus(403);
        $this->get($ews->json('dokumen_url'))->assertOk();

        // Update HET dengan berita tanpa alasan -> 422, dengan alasan -> 200 & histori harga bertambah
        $komoditas = KomoditasHarga::firstOrFail();
        $histBefore = $komoditas->histories()->count();
        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/komoditas/{$komoditas->id}", [
                'het_resmi' => $komoditas->het_resmi + 1000,
                'publikasikan_berita_het' => true,
            ])->assertStatus(422);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/komoditas/{$komoditas->id}", [
                'het_resmi' => $komoditas->het_resmi + 1000,
                'publikasikan_berita_het' => true,
                'alasan_perubahan_het' => 'Evaluasi biaya distribusi laut 3T.',
            ])->assertOk()
            ->assertJsonPath('berita_terbit.kategori', 'Penyesuaian HET');

        $this->assertEquals($histBefore + 1, $komoditas->histories()->count());
    }

    public function test_mobile_v1_privacy_authoritative_het_and_idempotency(): void
    {
        // Publik logistik tidak membocorkan koordinat operasional/MMSI
        $kapals = $this->getJson('/api/v1/logistik')->assertOk();
        $this->assertArrayNotHasKey('latitude', $kapals->json(0));
        $this->assertArrayNotHasKey('longitude', $kapals->json(0));
        $this->assertArrayNotHasKey('mmsi', $kapals->json(0));

        // Publik komoditas membawa histori harga aktual
        $komoditas = $this->getJson('/api/v1/komoditas')->assertOk();
        $this->assertNotEmpty($komoditas->json('0.histories'));

        // Client mengirim het_acuan palsu (999) -> backend wajib override dengan HET resmi
        $official = KomoditasHarga::where('wilayah', 'Kalabahi (Alor)')->firstOrFail();
        $payload = [
            'client_submission_id' => 'offline-uuid-test-001',
            'nama_pelapor' => 'Warga Flutter',
            'no_telepon_pelapor' => '081234567890',
            'wilayah' => $official->wilayah,
            'lokasi_pasar' => 'Pasar Inpres',
            'nama_komoditas' => $official->nama_komoditas,
            'harga_dilaporkan' => 17800,
            'het_acuan' => 999,
            'keterangan' => 'Laporan dari antrean offline',
        ];

        $first = $this->postJson('/api/v1/aduan', $payload);
        $first->assertCreated()
            ->assertJsonPath('duplicate', false)
            ->assertJsonPath('data.het_acuan', $official->het_resmi);

        $this->assertNotEmpty($first->json('tracking_token'));

        // Kirim ulang dengan client_submission_id sama -> tidak duplikat (200 duplicate:true)
        $countBefore = AduanHarga::count();
        $second = $this->postJson('/api/v1/aduan', $payload);
        $second->assertOk()
            ->assertJsonPath('duplicate', true)
            ->assertJsonPath('data.kode_tiket', $first->json('data.kode_tiket'));
        $this->assertArrayNotHasKey('tracking_token', $second->json());
        $this->assertEquals($countBefore, AduanHarga::count());

        // Daftar publik aduan tidak boleh membocorkan identitas, keterangan, telepon, atau foto_url
        $publicList = $this->getJson('/api/v1/aduan')->assertOk();
        $this->assertArrayNotHasKey('no_telepon_pelapor', $publicList->json(0));
        $this->assertArrayNotHasKey('nama_pelapor', $publicList->json(0));
        $this->assertArrayNotHasKey('keterangan', $publicList->json(0));
        $this->assertArrayNotHasKey('foto_url', $publicList->json(0));

        // CORS
        $cors = $this->call('OPTIONS', '/api/command-center', [], [], [], [
            'HTTP_ORIGIN' => 'http://localhost:5173',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'GET',
        ]);
        $cors->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
    }

    public function test_admin_overview_regional_priority_and_audit_logs(): void
    {
        $admin = User::where('email', 'admin@nusachain.id')->firstOrFail();
        $token = $admin->createToken('admin')->plainTextToken;

        $overview = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/command-center')
            ->assertOk()
            ->assertJsonStructure([
                'ews_level',
                'ews_code',
                'wilayah_prioritas',
                'total_kapal',
                'recent_ews_logs',
            ]);

        $this->assertNotEmpty($overview->json('wilayah_prioritas'));

        // Audit logs hanya untuk admin
        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/audit-logs')
            ->assertOk()
            ->assertJsonStructure(['data', 'total']);

        $this->app['auth']->forgetGuards();
        $disperindag = User::where('email', 'disperindag@nusachain.id')->firstOrFail();
        $dispToken = $disperindag->createToken('disp')->plainTextToken;
        $this->withHeader('Authorization', "Bearer {$dispToken}")
            ->getJson('/api/audit-logs')
            ->assertStatus(403);
    }
}
