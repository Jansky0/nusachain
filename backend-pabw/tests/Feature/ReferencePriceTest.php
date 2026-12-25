<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\Komoditas\Models\KomoditasHarga;
use Tests\TestCase;

class ReferencePriceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_does_not_fallback_to_other_commodity_in_same_region(): void
    {
        KomoditasHarga::query()
            ->where('wilayah', 'Kalabahi (Alor)')
            ->where('nama_komoditas', 'Beras Medium')
            ->delete();

        // Only Gula/Minyak exist in Kalabahi (Alor); must NOT borrow their price
        $this->assertTrue(KomoditasHarga::where('wilayah', 'Kalabahi (Alor)')->exists());

        $res = $this->postJson('/api/v1/aduan', [
            'client_submission_id' => 'ref-no-fallback-commodity-1',
            'nama_pelapor' => 'Warga Alor',
            'wilayah' => 'Kalabahi (Alor)',
            'lokasi_pasar' => 'Pasar Inpres',
            'nama_komoditas' => 'Beras Medium',
            'satuan' => 'kg',
            'harga_dilaporkan' => 16500,
            'het_acuan' => 9999, // forged client value must be ignored
        ]);

        $res->assertCreated()
            ->assertJsonPath('data.het_acuan', null)
            ->assertJsonPath('data.status_acuan', 'Belum Tersedia')
            ->assertJsonPath('data.selisih_het', null);

        $this->assertStringContainsString('Harga acuan belum tersedia', $res->json('message'));
    }

    public function test_does_not_fallback_to_same_commodity_in_other_region(): void
    {
        $res = $this->postJson('/api/v1/aduan', [
            'client_submission_id' => 'ref-no-fallback-region-1',
            'nama_pelapor' => 'Warga Daerah Baru',
            'wilayah' => 'Kota Belum Terdaftar',
            'lokasi_pasar' => 'Pasar Rakyat',
            'nama_komoditas' => 'Beras Medium',
            'satuan' => 'kg',
            'harga_dilaporkan' => 17000,
            'het_acuan' => 12500, // forged client value must be ignored
        ]);

        $res->assertCreated()
            ->assertJsonPath('data.het_acuan', null)
            ->assertJsonPath('data.status_acuan', 'Belum Tersedia');

        $storedNoRegion = AduanHarga::where('client_submission_id', 'ref-no-fallback-region-1')->firstOrFail();
        $this->assertNull($storedNoRegion->komoditas_id);
    }

    public function test_rejects_mismatched_komoditas_id_with_422(): void
    {
        $gula = KomoditasHarga::where('wilayah', 'Kalabahi (Alor)')
            ->where('nama_komoditas', '!=', 'Beras Medium')
            ->firstOrFail();

        $this->postJson('/api/v1/aduan', [
            'nama_pelapor' => 'Warga Alor',
            'wilayah' => 'Kalabahi (Alor)',
            'lokasi_pasar' => 'Pasar Inpres',
            'nama_komoditas' => 'Beras Medium',
            'komoditas_id' => $gula->id,
            'harga_dilaporkan' => 17000,
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['komoditas_id']);
    }

    public function test_different_unit_returns_belum_tersedia(): void
    {
        $res = $this->postJson('/api/v1/aduan', [
            'nama_pelapor' => 'Warga Alor',
            'wilayah' => 'Kalabahi (Alor)',
            'lokasi_pasar' => 'Pasar Inpres',
            'nama_komoditas' => 'Beras Medium',
            'satuan' => 'karung',
            'harga_dilaporkan' => 180000,
        ]);

        $res->assertCreated()
            ->assertJsonPath('data.het_acuan', null)
            ->assertJsonPath('data.status_acuan', 'Belum Tersedia');
    }

    public function test_expired_and_overlapping_and_period_switch_and_hap_and_snapshot_immutability(): void
    {
        KomoditasHarga::query()->where('wilayah', 'Pulau Uji')->delete();

        // Period 1 (expired relative to today)
        $p1 = KomoditasHarga::create([
            'nama_komoditas' => 'Gula Uji',
            'satuan' => 'kg',
            'kawasan' => 'Kawasan Timur',
            'provinsi' => 'Maluku',
            'wilayah' => 'Pulau Uji',
            'nama_gudang' => 'Gudang Uji',
            'het_resmi' => 17000,
            'jenis_harga_acuan' => 'HAP',
            'sumber_harga' => 'Bapanas',
            'nomor_sk_bapanas' => 'SK-HAP-01',
            'tanggal_berlaku_acuan' => now()->subDays(20)->toDateString(),
            'tanggal_berakhir_acuan' => now()->subDays(10)->toDateString(),
            'versi_acuan' => 'v1-hap',
            'harga_pasar' => 17500,
            'stok_ton' => 20,
            'ketahanan_hari' => 10,
            'status_stok' => 'Aman',
        ]);

        // Expired when reporting today
        $expiredRes = $this->postJson('/api/v1/aduan', [
            'nama_pelapor' => 'Warga',
            'wilayah' => 'Pulau Uji',
            'lokasi_pasar' => 'Pasar Uji',
            'nama_komoditas' => 'Gula Uji',
            'satuan' => 'kg',
            'harga_dilaporkan' => 19000,
            'het_acuan' => 17000,
        ])->assertCreated();
        $expiredRes->assertJsonPath('data.het_acuan', null)
            ->assertJsonPath('data.status_acuan', 'Belum Tersedia');

        // Offline report recorded during period 1 -> resolves HAP snapshot v1-hap
        $offlineP1 = $this->postJson('/api/v1/aduan', [
            'client_submission_id' => 'hap-period1-001',
            'nama_pelapor' => 'Warga',
            'wilayah' => 'Pulau Uji',
            'lokasi_pasar' => 'Pasar Uji',
            'nama_komoditas' => 'Gula Uji',
            'satuan' => 'kg',
            'harga_dilaporkan' => 19000,
            'reported_at' => now()->subDays(12)->toIso8601String(),
        ])->assertCreated();

        $offlineP1->assertJsonPath('data.het_acuan', 17000)
            ->assertJsonPath('data.jenis_harga_acuan', 'HAP')
            ->assertJsonPath('data.versi_acuan', 'v1-hap')
            ->assertJsonPath('data.dasar_regulasi_acuan', 'SK-HAP-01');

        $stored = AduanHarga::where('client_submission_id', 'hap-period1-001')->firstOrFail();

        // Update master reference price after report -> historical snapshot unchanged
        $admin = User::where('email', 'admin@nusachain.id')->firstOrFail();
        $token = $admin->createToken('admin')->plainTextToken;
        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/komoditas/{$p1->id}", [
                'het_resmi' => 21000,
                'nomor_sk_bapanas' => 'SK-HAP-02',
            ])->assertOk();

        $stored = $stored->fresh();
        $this->assertSame(17000, $stored->het_acuan);
        $this->assertSame('HAP', $stored->jenis_harga_acuan);
        $this->assertSame('SK-HAP-01', $stored->dasar_regulasi_acuan);

        // Add overlapping active reference -> Ambigu
        KomoditasHarga::create([
            'nama_komoditas' => 'Gula Uji',
            'satuan' => 'kg',
            'kawasan' => 'Kawasan Timur',
            'provinsi' => 'Maluku',
            'wilayah' => 'Pulau Uji',
            'nama_gudang' => 'Gudang Uji 2',
            'het_resmi' => 18000,
            'jenis_harga_acuan' => 'HAP',
            'tanggal_berlaku_acuan' => now()->subDays(15)->toDateString(),
            'tanggal_berakhir_acuan' => now()->subDays(5)->toDateString(),
            'harga_pasar' => 18500,
            'stok_ton' => 15,
            'ketahanan_hari' => 8,
            'status_stok' => 'Aman',
        ]);

        $ambigRes = $this->postJson('/api/v1/aduan', [
            'nama_pelapor' => 'Warga',
            'wilayah' => 'Pulau Uji',
            'lokasi_pasar' => 'Pasar Uji',
            'nama_komoditas' => 'Gula Uji',
            'satuan' => 'kg',
            'harga_dilaporkan' => 19500,
            'reported_at' => now()->subDays(12)->toIso8601String(),
        ])->assertCreated();

        $ambigRes->assertJsonPath('data.het_acuan', null)
            ->assertJsonPath('data.status_acuan', 'Ambigu');
    }
}
