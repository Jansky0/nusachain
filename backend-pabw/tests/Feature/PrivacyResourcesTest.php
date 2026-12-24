<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\Komoditas\Models\KomoditasHarga;
use Tests\TestCase;

class PrivacyResourcesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_response_shapes_across_anonymous_owner_other_citizen_regional_officers_and_admin(): void
    {
        Storage::fake('local');

        $komoditas = KomoditasHarga::where('kawasan', 'Kawasan Tengah')->firstOrFail();

        $createRes = $this->post('/api/v1/aduan', [
            'client_submission_id' => 'privacy-matrix-001',
            'nama_pelapor' => 'Budi Rahasia',
            'no_telepon_pelapor' => '081299990001',
            'kawasan' => $komoditas->kawasan,
            'wilayah' => $komoditas->wilayah,
            'lokasi_pasar' => 'Pasar Sentral',
            'nama_komoditas' => $komoditas->nama_komoditas,
            'harga_dilaporkan' => (int) $komoditas->het_resmi + 2000,
            'keterangan' => 'Hubungi saya di 081299990001 rumah blok C',
            'foto_bukti' => UploadedFile::fake()->create('ktp_dan_nota_rahasia.pdf', 30, 'application/pdf'),
        ], ['Accept' => 'application/json'])->assertCreated();

        $token = $createRes->json('tracking_token');
        $this->assertMatchesRegularExpression('/^[a-f0-9]{48}$/', $token);

        $stored = AduanHarga::where('client_submission_id', 'privacy-matrix-001')->firstOrFail();
        $this->assertNotSame($token, $stored->tracking_token_hash);
        $this->assertSame(hash('sha256', $token), $stored->tracking_token_hash);

        // 1. Anonymous public list: explicit allowlist only
        $publicList = $this->getJson('/api/v1/aduan')->assertOk();
        $publicItem = collect($publicList->json())->firstWhere('kode_tiket', $stored->kode_tiket);
        $this->assertNotNull($publicItem);

        foreach ([
            'id', 'nama_pelapor', 'no_telepon_pelapor', 'keterangan',
            'nama_foto', 'foto_url', 'bukti_tindak_lanjut_url',
            'catatan_disposisi', 'catatan_investigasi', 'alasan_penolakan',
            'user_id', 'verified_by', 'assigned_to',
            'client_submission_id', 'tracking_token_hash', 'payload_hash',
        ] as $forbidden) {
            $this->assertArrayNotHasKey($forbidden, $publicItem, "Public list leaked {$forbidden}");
        }

        $publicRaw = json_encode($publicItem);
        $this->assertStringNotContainsString('Budi Rahasia', $publicRaw);
        $this->assertStringNotContainsString('081299990001', $publicRaw);
        $this->assertStringNotContainsString('ktp_dan_nota_rahasia', $publicRaw);

        // Public logistik excludes operational fields
        $logistikItem = $this->getJson('/api/v1/logistik')->assertOk()->json(0);
        foreach ([
            'latitude', 'longitude', 'mmsi', 'kecepatan_knot',
            'haluan_derajat', 'kapasitas_ton', 'tinggi_gelombang_m', 'catatan', 'updated_by',
        ] as $forbidden) {
            $this->assertArrayNotHasKey($forbidden, $logistikItem, "Public logistik leaked {$forbidden}");
        }

        // 2. Owner tracking token returns safe OwnerAduanResource
        $disperindag = User::where('email', 'disperindag@nusachain.id')->firstOrFail();
        $dispToken = $disperindag->createToken('disp')->plainTextToken;
        $this->withHeader('Authorization', "Bearer {$dispToken}")
            ->patchJson("/api/aduan/{$stored->id}", [
                'status_verifikasi' => 'Dalam Pemeriksaan',
                'catatan_investigasi' => 'Catatan internal rahasia petugas XYZ',
                'catatan_disposisi' => 'Disposisi rahasia',
                'ringkasan_publik' => 'Petugas sedang mengecek stok gudang wilayah.',
            ])->assertOk();

        $ownerView = $this->getJson("/api/v1/aduan/track/{$token}")->assertOk()->json();
        $this->assertSame('Dalam Pemeriksaan', $ownerView['status_verifikasi']);
        $this->assertSame('Petugas sedang mengecek stok gudang wilayah.', $ownerView['ringkasan_publik']);
        $this->assertNotEmpty($ownerView['riwayat_status']);

        $ownerRaw = json_encode($ownerView);
        $this->assertStringNotContainsString('Catatan internal rahasia', $ownerRaw);
        $this->assertStringNotContainsString('Disposisi rahasia', $ownerRaw);
        $this->assertStringNotContainsString('Budi Rahasia', $ownerRaw);
        $this->assertStringNotContainsString('081299990001', $ownerRaw);
        $this->assertArrayNotHasKey('foto_url', $ownerView);
        $this->assertArrayNotHasKey('nama_foto', $ownerView);

        // 3. Other citizen with wrong/sequential token gets 404
        $this->getJson('/api/v1/aduan/track/'.str_repeat('a', 48))->assertStatus(404);
        $this->getJson('/api/v1/aduan/track/'.$stored->kode_tiket)->assertStatus(404);

        // 4. Officer in same region sees OfficerAduanResource (without hashes/storage paths)
        $this->app['auth']->forgetGuards();
        $officerView = $this->withHeader('Authorization', "Bearer {$dispToken}")
            ->getJson("/api/aduan/{$stored->id}")
            ->assertOk()
            ->json();

        $this->assertSame('Budi Rahasia', $officerView['nama_pelapor']);
        $this->assertSame('Catatan internal rahasia petugas XYZ', $officerView['catatan_investigasi']);
        $this->assertArrayNotHasKey('tracking_token_hash', $officerView);
        $this->assertArrayNotHasKey('payload_hash', $officerView);
        $this->assertArrayNotHasKey('foto_sha256', $officerView);
        $this->assertArrayNotHasKey('foto_bukti', $officerView);

        // 5. Officer in different region gets 403
        $this->app['auth']->forgetGuards();
        $timur = User::where('email', 'timur@nusachain.id')->firstOrFail();
        $timurToken = $timur->createToken('timur')->plainTextToken;
        $this->withHeader('Authorization', "Bearer {$timurToken}")
            ->getJson("/api/aduan/{$stored->id}")
            ->assertStatus(403);

        // 6. Admin sees ticket across regions
        $this->app['auth']->forgetGuards();
        $admin = User::where('email', 'admin@nusachain.id')->firstOrFail();
        $adminToken = $admin->createToken('admin')->plainTextToken;
        $this->withHeader('Authorization', "Bearer {$adminToken}")
            ->getJson("/api/aduan/{$stored->id}")
            ->assertOk()
            ->assertJsonPath('kode_tiket', $stored->kode_tiket);
    }
}
