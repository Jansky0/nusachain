<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\BeritaLaporan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Modules\Komoditas\Models\KomoditasHarga;
use Tests\TestCase;

class NusaChainApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_officer_login_with_email_or_nip_and_disabled_account_check(): void
    {
        // Registrasi publik harus sudah dinonaktifkan
        $this->postJson('/api/auth/register', [
            'name' => 'Warga Asing',
            'email' => 'warga@example.com',
            'password' => 'password123',
        ])->assertStatus(404);

        // Password salah -> 401
        $this->postJson('/api/auth/login', [
            'login' => 'disperindag@nusachain.id',
            'password' => 'salah',
        ])->assertStatus(401);

        // Akun nonaktif -> 403
        $this->postJson('/api/auth/login', [
            'login' => 'nonaktif@nusachain.id',
            'password' => 'password',
        ])->assertStatus(403);

        // Login menggunakan NIP Petugas Logistik -> 200
        $nipLogin = $this->postJson('/api/auth/login', [
            'login' => '199411022019021007',
            'password' => 'password',
        ]);
        $nipLogin->assertOk()
            ->assertJsonPath('user.role', UserRole::Logistik->value)
            ->assertJsonPath('user.email', 'logistik@nusachain.id');

        $token = $nipLogin->json('access_token');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('nip', '199411022019021007')
            ->assertJsonPath('wilayah_kerja', 'Nasional (Pusat)');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/auth/logout')
            ->assertOk();

        $this->app['auth']->forgetGuards();

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/auth/me')
            ->assertStatus(401);
    }

    public function test_rbac_logistik_can_manage_vessels_and_warehouse_stock_only(): void
    {
        $logistik = User::where('email', 'logistik@nusachain.id')->firstOrFail();
        $token = $logistik->createToken('logistik')->plainTextToken;
        $komoditas = KomoditasHarga::firstOrFail();

        // Logistik bisa tambah kapal AIS
        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/logistik', [
                'kode_kapal' => 'TL-99-TEST',
                'mmsi' => '525999001',
                'nama_kapal' => 'KM Uji AIS',
                'rute_asal' => 'Tenau (Kupang)',
                'pelabuhan_transit' => 'Wini (TTU)',
                'rute_tujuan' => 'Kalabahi (Alor)',
                'muatan_utama' => 'Beras SPHP',
                'kapasitas_ton' => 250,
                'eta_tiba' => now()->addDays(2)->toDateString(),
                'tinggi_gelombang_m' => 1.5,
                'kecepatan_knot' => 11.4,
                'haluan_derajat' => 42,
                'status_pelayaran' => 'Berlayar',
                'persentase_progres' => 35,
                'latitude' => -8.9,
                'longitude' => 124.2,
            ])->assertCreated()->assertJsonPath('mmsi', '525999001');

        // Validasi stok melebihi kapasitas gudang -> 422 (UC-07)
        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/stok-gudang/{$komoditas->id}", [
                'stok_ton' => $komoditas->kapasitas_gudang_ton + 50,
            ])->assertStatus(422);

        // Update stok valid -> 200 & hitung ulang ketahanan_hari otomatis
        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/stok-gudang/{$komoditas->id}", [
                'stok_ton' => 120,
                'konsumsi_harian_ton' => 6,
            ])->assertOk()
            ->assertJsonPath('ketahanan_hari', 20)
            ->assertJsonPath('status_stok', 'Aman');

        // Logistik boleh menerbitkan berita Info Pelayaran tanpa dampak harga
        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/berita', [
                'judul' => 'Info Pelayaran: KM Uji AIS Tertunda Ombak',
                'kategori' => 'Info Pelayaran',
                'kawasan' => 'Kawasan Tengah',
                'wilayah' => 'Tenau (Kupang) → Kalabahi (Alor)',
                'ringkasan' => 'Pelayaran ditunda sementara menunggu gelombang mereda.',
                'isi_lengkap' => 'KM Uji AIS menahan laju di perairan aman tanpa perubahan harga HET.',
                'dampak_sebelum' => null,
                'dampak_sesudah' => null,
            ])->assertCreated()
            ->assertJsonPath('kategori', 'Info Pelayaran')
            ->assertJsonPath('dampak_sebelum', null)
            ->assertJsonPath('dampak_sesudah', null);

        // Logistik DITOLAK menerbitkan kategori berita harga/operasi pasar (403)
        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/berita', [
                'judul' => 'Operasi Pasar Ilegal',
                'kategori' => 'Operasi Pasar',
                'kawasan' => 'Kawasan Tengah',
                'wilayah' => 'Kalabahi (Alor)',
                'ringkasan' => 'Tes tolak',
                'isi_lengkap' => 'Seharusnya ditolak 403.',
            ])->assertStatus(403);

        // Logistik DITOLAK pada kewenangan Disperindag & Admin (403)
        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/komoditas', ['nama_komoditas' => 'Tes'])
            ->assertStatus(403);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/ews', ['tindakan' => 'Operasi Pasar Murah'])
            ->assertStatus(403);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson('/api/aduan/1', ['status_verifikasi' => 'Terverifikasi'])
            ->assertStatus(403);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/users')
            ->assertStatus(403);
    }

    public function test_rbac_disperindag_can_validate_aduan_manage_het_and_issue_ews(): void
    {
        Storage::fake('local');

        $disperindag = User::where('email', 'disperindag@nusachain.id')->firstOrFail();
        $token = $disperindag->createToken('disperindag')->plainTextToken;

        // Input temuan dengan upload foto bukti (FormData)
        $created = $this->withHeader('Authorization', "Bearer {$token}")
            ->post('/api/aduan', [
                'wilayah' => 'Kalabahi (Alor)',
                'lokasi_pasar' => 'Pasar Kadelang',
                'nama_komoditas' => 'Beras Medium',
                'harga_dilaporkan' => 18500,
                'het_acuan' => 12500,
                'keterangan' => 'Temuan sidak pasar',
                'foto_bukti' => UploadedFile::fake()->create('nota.jpg', 120, 'image/jpeg'),
            ], ['Accept' => 'application/json']);

        $created->assertCreated()
            ->assertJsonPath('kode_tiket', sprintf('#NC-%04d', $created->json('id')));

        $aduanId = $created->json('id');
        $this->get("/api/aduan/{$aduanId}/foto")->assertOk();

        // Validasi dengan _method=PATCH & rilis berita otomatis
        $beritaCountBefore = BeritaLaporan::count();
        $validated = $this->withHeader('Authorization', "Bearer {$token}")
            ->post("/api/aduan/{$aduanId}", [
                '_method' => 'PATCH',
                'status_verifikasi' => 'Terverifikasi',
                'catatan_disposisi' => 'Bukti sah, diteruskan ke Satgas.',
                'publikasikan_berita' => '1',
                'remove_foto' => '1',
            ], ['Accept' => 'application/json']);

        $validated->assertOk()
            ->assertJsonPath('status_verifikasi', 'Terverifikasi')
            ->assertJsonPath('verified_by', $disperindag->id)
            ->assertJsonPath('foto_url', null);

        $this->assertEquals($beritaCountBefore + 1, BeritaLaporan::count());

        // Terbitkan keputusan EWS Operasi Pasar Murah + dokumen lampiran
        $ews = $this->withHeader('Authorization', "Bearer {$token}")
            ->post('/api/ews', [
                'wilayah' => 'Kalabahi (Alor)',
                'level_krisis' => 'SIAGA KRISIS 1',
                'tindakan' => 'Operasi Pasar Murah',
                'komoditas_fokus' => 'Beras Medium',
                'kuota_rekomendasi_ton' => 15,
                'lokasi_intervensi' => 'Pasar Inpres Lipa',
                'catatan_keputusan' => 'Pelepasan buffer stock segera.',
                'publikasikan_berita' => '1',
                'dokumen' => UploadedFile::fake()->create('berita-acara.pdf', 80, 'application/pdf'),
            ], ['Accept' => 'application/json']);

        $ews->assertCreated()->assertJsonPath('tindakan', 'Operasi Pasar Murah');
        $this->get('/api/ews/'.$ews->json('id').'/dokumen')->assertOk();

        // Update HET dengan publikasi berita tanpa alasan -> 422
        $komoditas = KomoditasHarga::firstOrFail();
        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/komoditas/{$komoditas->id}", [
                'het_resmi' => $komoditas->het_resmi + 1000,
                'publikasikan_berita_het' => true,
            ])->assertStatus(422);

        // Update HET dengan alasan lengkap -> 200 & berita Penyesuaian HET terbit otomatis
        $hetUpdate = $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/komoditas/{$komoditas->id}", [
                'het_resmi' => $komoditas->het_resmi + 1000,
                'publikasikan_berita_het' => true,
                'alasan_perubahan_het' => 'Penyesuaian Perbadan Pangan terbaru dan biaya distribusi laut 3T.',
            ]);
        $hetUpdate->assertOk()
            ->assertJsonPath('het_resmi', $komoditas->het_resmi + 1000)
            ->assertJsonPath('berita_terbit.kategori', 'Penyesuaian HET');

        // Disperindag DITOLAK pada kewenangan Logistik & Admin (403)
        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/logistik', ['kode_kapal' => 'NO-ACCESS'])
            ->assertStatus(403);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson('/api/stok-gudang/1', ['stok_ton' => 50])
            ->assertStatus(403);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/users')
            ->assertStatus(403);
    }

    public function test_admin_has_full_access_and_command_center_overview_works(): void
    {
        $admin = User::where('email', 'admin@nusachain.id')->firstOrFail();
        $token = $admin->createToken('admin')->plainTextToken;

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/command-center')
            ->assertOk()
            ->assertJsonPath('kawasan_aktif', 'Seluruh Indonesia')
            ->assertJsonPath('ews_level', 'siaga_1')
            ->assertJsonPath('total_kapal', 8)
            ->assertJsonStructure(['ews_code', 'max_gelombang', 'total_kapal', 'recent_ews_logs']);

        // Filter regional kawasan (Barat, Tengah, Timur) dan zona_het Bapanas
        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/command-center?kawasan=Kawasan%20Barat')
            ->assertOk()
            ->assertJsonPath('kawasan_aktif', 'Kawasan Barat')
            ->assertJsonPath('total_kapal', 2);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/logistik?kawasan=Kawasan%20Timur')
            ->assertOk()
            ->assertJsonCount(3);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/komoditas?zona_het=Zona%203')
            ->assertOk()
            ->assertJsonCount(3);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/users')
            ->assertOk()
            ->assertJsonCount(5)
            ->assertJsonFragment(['email' => 'timur@nusachain.id', 'wilayah_kerja' => 'Kawasan Timur']);

        // Admin tidak boleh menghapus akunnya sendiri
        $this->withHeader('Authorization', "Bearer {$token}")
            ->deleteJson("/api/users/{$admin->id}")
            ->assertStatus(422);
    }

    public function test_mobile_v1_public_endpoints_and_cors_remain_compatible(): void
    {
        $this->getJson('/api/v1/summary')->assertOk();
        $this->getJson('/api/v1/logistik')->assertOk();
        $this->getJson('/api/v1/komoditas')->assertOk();
        $this->getJson('/api/v1/aduan')->assertOk();
        $this->getJson('/api/v1/berita')->assertOk();

        $response = $this->postJson('/api/v1/aduan', [
            'nama_pelapor' => 'Warga Flutter',
            'wilayah' => 'Kalabahi (Alor)',
            'lokasi_pasar' => 'Pasar Inpres',
            'nama_komoditas' => 'Beras Medium',
            'harga_dilaporkan' => 17800,
            'het_acuan' => 12500,
            'keterangan' => 'Laporan dari mobile tanpa login',
        ]);
        $response->assertCreated()->assertJsonStructure(['message', 'data' => ['id', 'kode_tiket']]);

        $cors = $this->call('OPTIONS', '/api/command-center', [], [], [], [
            'HTTP_ORIGIN' => 'http://localhost:5173',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'GET',
        ]);
        $cors->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
    }
}
