<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\AduanHarga\Models\AduanStatusHistory;
use Modules\Komoditas\Models\KomoditasHarga;
use Tests\TestCase;

class SubmissionIdempotencyTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_only_original_device_proof_recovers_tracking_after_lost_response(): void
    {
        $payload = [
            'client_submission_id' => 'lost-response',
            'nama_pelapor' => 'Pelapor Uji',
            'wilayah' => 'Kalabahi (Alor)',
            'lokasi_pasar' => 'Pasar Inpres',
            'nama_komoditas' => 'Beras',
            'harga_dilaporkan' => 17500,
        ];
        $headers = ['X-Submission-Proof' => bin2hex(random_bytes(32))];
        $initial = $this->postJson('/api/v1/aduan', $payload, $headers)->assertCreated();
        $this->postJson('/api/v1/aduan', $payload)->assertOk()->assertJsonMissingPath('tracking_token');
        $this->postJson('/api/v1/aduan', $payload, ['X-Submission-Proof' => bin2hex(random_bytes(32))])
            ->assertOk()->assertJsonMissingPath('tracking_token');
        $retry = $this->postJson('/api/v1/aduan', $payload, $headers)->assertOk()
            ->assertJsonPath('duplicate', true)
            ->assertJsonPath('tracking_token', $initial->json('tracking_token'));
        $this->getJson('/api/v1/aduan/track')->assertNotFound();
        $this->getJson('/api/v1/aduan/track', ['Authorization' => 'Bearer '.$retry->json('tracking_token')])
            ->assertOk()->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('kode_tiket', $initial->json('data.kode_tiket'));
    }

    public function test_identical_resend_with_same_photo_returns_same_ticket_and_no_orphan_file(): void
    {
        Storage::fake('local');

        $komoditas = KomoditasHarga::where('wilayah', 'Kalabahi (Alor)')->firstOrFail();
        $pdfA = "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\nCONTENT_A";

        $file1 = UploadedFile::fake()->createWithContent('bukti.pdf', $pdfA);
        $file2 = UploadedFile::fake()->createWithContent('bukti.pdf', $pdfA);

        $base = [
            'client_submission_id' => 'idem-photo-001',
            'nama_pelapor' => 'Warga Satu',
            'no_telepon_pelapor' => '081111111111',
            'wilayah' => $komoditas->wilayah,
            'lokasi_pasar' => 'Pasar Inpres',
            'nama_komoditas' => $komoditas->nama_komoditas,
            'satuan' => $komoditas->satuan ?: 'kg',
            'harga_dilaporkan' => (int) $komoditas->het_resmi + 1000,
            'keterangan' => 'Stok menipis',
            'reported_at' => '2026-12-24T10:00:00Z',
        ];

        $first = $this->post('/api/v1/aduan', [...$base, 'foto_bukti' => $file1], ['Accept' => 'application/json'])
            ->assertCreated();

        $filesAfterFirst = Storage::disk('local')->allFiles('bukti_harga');
        $this->assertCount(1, $filesAfterFirst);

        $second = $this->post('/api/v1/aduan', [...$base, 'foto_bukti' => $file2], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('duplicate', true)
            ->assertJsonPath('data.kode_tiket', $first->json('data.kode_tiket'));

        $this->assertArrayNotHasKey('tracking_token', $second->json());
        $this->assertSame(1, AduanHarga::where('client_submission_id', 'idem-photo-001')->count());
        $stored = AduanHarga::where('client_submission_id', 'idem-photo-001')->firstOrFail();
        $this->assertSame(1, AduanStatusHistory::where('aduan_harga_id', $stored->id)->count());
        $this->assertCount(1, Storage::disk('local')->allFiles('bukti_harga'));
    }

    public function test_same_id_with_different_photo_bytes_same_filename_returns_409_no_orphan(): void
    {
        Storage::fake('local');

        $komoditas = KomoditasHarga::where('wilayah', 'Kalabahi (Alor)')->firstOrFail();
        $pdfA = "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\nPHOTO_ONE";
        $pdfB = "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\nPHOTO_TWO";

        $base = [
            'client_submission_id' => 'idem-conflict-photo',
            'nama_pelapor' => 'Warga Asli',
            'wilayah' => $komoditas->wilayah,
            'lokasi_pasar' => 'Pasar Inpres',
            'nama_komoditas' => $komoditas->nama_komoditas,
            'satuan' => $komoditas->satuan ?: 'kg',
            'harga_dilaporkan' => 17000,
            'keterangan' => 'Asli',
        ];

        $this->post('/api/v1/aduan', [
            ...$base,
            'foto_bukti' => UploadedFile::fake()->createWithContent('bukti.pdf', $pdfA),
        ], ['Accept' => 'application/json'])->assertCreated();

        $conflict = $this->post('/api/v1/aduan', [
            ...$base,
            'foto_bukti' => UploadedFile::fake()->createWithContent('bukti.pdf', $pdfB),
        ], ['Accept' => 'application/json'])->assertStatus(409);

        $this->assertStringNotContainsString('Warga Asli', $conflict->getContent());
        $this->assertStringNotContainsString('Pasar Inpres', $conflict->getContent());
        $this->assertCount(1, Storage::disk('local')->allFiles('bukti_harga'));
    }

    public function test_same_id_with_changed_region_unit_or_notes_returns_409(): void
    {
        $komoditas = KomoditasHarga::where('wilayah', 'Kalabahi (Alor)')->firstOrFail();

        $base = [
            'client_submission_id' => 'idem-conflict-fields',
            'nama_pelapor' => 'Pelapor Rahasia',
            'wilayah' => $komoditas->wilayah,
            'lokasi_pasar' => 'Pasar Inpres',
            'nama_komoditas' => $komoditas->nama_komoditas,
            'satuan' => 'kg',
            'harga_dilaporkan' => 18000,
            'keterangan' => 'Harga naik sejak pagi',
        ];

        $this->postJson('/api/v1/aduan', $base)->assertCreated();

        $this->postJson('/api/v1/aduan', [...$base, 'wilayah' => 'Ranai (Natuna)'])->assertStatus(409);
        $this->postJson('/api/v1/aduan', [...$base, 'satuan' => 'liter'])->assertStatus(409);
        $this->postJson('/api/v1/aduan', [...$base, 'keterangan' => 'Isi berbeda'])->assertStatus(409);
        $this->postJson('/api/v1/aduan', [...$base, 'nama_pelapor' => 'Orang Lain'])->assertStatus(409);

        // Audit log must never contain raw PII
        foreach (AuditLog::where('action', 'aduan.public_submitted')->get() as $log) {
            $json = json_encode($log->metadata ?? []);
            $this->assertStringNotContainsString('Pelapor Rahasia', $json);
            $this->assertStringNotContainsString('Harga naik sejak pagi', $json);
        }
    }

    public function test_legacy_row_without_payload_hash_is_supported(): void
    {
        $komoditas = KomoditasHarga::where('wilayah', 'Kalabahi (Alor)')->firstOrFail();

        $legacy = AduanHarga::create([
            'client_submission_id' => 'legacy-idem-001',
            'payload_hash' => null,
            'nama_pelapor' => 'Warga Lama',
            'kawasan' => $komoditas->kawasan,
            'wilayah' => $komoditas->wilayah,
            'lokasi_pasar' => 'Pasar Lama',
            'nama_komoditas' => $komoditas->nama_komoditas,
            'satuan' => 'kg',
            'harga_dilaporkan' => 16000,
            'het_acuan' => $komoditas->het_resmi,
            'status_acuan' => 'Tersedia',
            'keterangan' => 'Catatan lama',
            'status_verifikasi' => 'Menunggu Verifikasi',
        ]);

        $payload = [
            'client_submission_id' => 'legacy-idem-001',
            'nama_pelapor' => 'Warga Lama',
            'wilayah' => $komoditas->wilayah,
            'lokasi_pasar' => 'Pasar Lama',
            'nama_komoditas' => $komoditas->nama_komoditas,
            'satuan' => 'kg',
            'harga_dilaporkan' => 16000,
            'keterangan' => 'Catatan lama',
        ];

        $this->postJson('/api/v1/aduan', $payload)
            ->assertOk()
            ->assertJsonPath('duplicate', true)
            ->assertJsonPath('data.kode_tiket', $legacy->kode_tiket);

        $this->postJson('/api/v1/aduan', [...$payload, 'keterangan' => 'Diubah'])
            ->assertStatus(409);
    }

    public function test_db_failure_rolls_back_and_cleans_up_uploaded_file(): void
    {
        Storage::fake('local');

        $komoditas = KomoditasHarga::where('wilayah', 'Kalabahi (Alor)')->firstOrFail();

        AduanStatusHistory::creating(function () {
            throw new \RuntimeException('Simulated history DB write failure');
        });

        $this->withoutExceptionHandling();
        try {
            $this->post('/api/v1/aduan', [
                'client_submission_id' => 'fail-cleanup-001',
                'nama_pelapor' => 'Warga Uji',
                'wilayah' => $komoditas->wilayah,
                'lokasi_pasar' => 'Pasar Inpres',
                'nama_komoditas' => $komoditas->nama_komoditas,
                'harga_dilaporkan' => 17000,
                'foto_bukti' => UploadedFile::fake()->createWithContent('bukti.pdf', "%PDF-1.4\nTEST\n%%EOF"),
            ], ['Accept' => 'application/json']);
            $this->fail('Expected RuntimeException was not thrown');
        } catch (\RuntimeException $e) {
            $this->assertStringContainsString('Simulated history DB write failure', $e->getMessage());
        } finally {
            AduanStatusHistory::flushEventListeners();
        }

        $this->assertSame(0, AduanHarga::where('client_submission_id', 'fail-cleanup-001')->count());
        $this->assertCount(0, Storage::disk('local')->allFiles('bukti_harga'));
    }
}
