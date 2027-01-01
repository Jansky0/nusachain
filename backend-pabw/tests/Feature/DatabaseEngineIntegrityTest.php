<?php

namespace Tests\Feature;

use Illuminate\Database\MariaDbConnection;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\AduanHarga\Models\AduanStatusHistory;
use Modules\Komoditas\Models\KomoditasHarga;
use PDO;
use RuntimeException;
use Tests\TestCase;

class DatabaseEngineIntegrityTest extends TestCase
{
    use RefreshDatabase;

    public function test_active_database_connection_matches_expected_engine_and_never_silently_falls_back(): void
    {
        $this->assertTrue(app()->environment('testing'));

        $default = (string) config('database.default');
        $connection = DB::connection();
        $pdoDriver = (string) $connection->getPdo()->getAttribute(PDO::ATTR_DRIVER_NAME);

        if ($default === 'mariadb') {
            $this->assertInstanceOf(MariaDbConnection::class, $connection);
            $this->assertSame('mariadb', $connection->getName());
            $this->assertTrue($connection->isMaria());
            $this->assertSame('mysql', $pdoDriver);
            $this->assertNotSame('sqlite', $pdoDriver);

            $row = DB::selectOne('SELECT VERSION() AS version, DATABASE() AS db_name');
            $version = (string) ($row->version ?? '');
            $dbName = (string) ($row->db_name ?? '');

            $this->assertStringContainsStringIgnoringCase('mariadb', $version);
            $this->assertMatchesRegularExpression('/^(nusachain_mariadb_test|nctest_[a-z0-9_]+)$/i', $dbName);

            $expectedSeries = (string) (getenv('EXPECT_MARIADB_SERIES') ?: '');
            if ($expectedSeries !== '') {
                $this->assertStringStartsWith($expectedSeries.'.', $version);
            }
        } elseif ($default === 'sqlite') {
            $this->assertSame('sqlite', $connection->getDriverName());
            $this->assertSame('sqlite', $pdoDriver);
            $this->assertSame(1, (int) DB::selectOne('PRAGMA foreign_keys')->foreign_keys);
        } elseif ($default === 'mysql') {
            $this->assertSame('mysql', $connection->getDriverName());
            $this->assertSame('mysql', $pdoDriver);

            $row = DB::selectOne('SELECT DATABASE() AS db_name');
            $this->assertNotSame('', (string) ($row->db_name ?? ''));
        } else {
            $this->fail("Unsupported database connection for integrity test: {$default}");
        }
    }

    public function test_database_crud_foreign_key_and_transaction_commit_and_rollback(): void
    {
        // Create & Read
        $komoditas = KomoditasHarga::create([
            'nama_komoditas' => 'Beras Medium Uji Engine',
            'satuan' => 'kg',
            'kawasan' => 'Kawasan Tengah',
            'provinsi' => 'Nusa Tenggara Timur',
            'wilayah' => 'Kalabahi (Alor)',
            'nama_gudang' => 'Gudang Uji Integritas',
            'het_resmi' => 13100,
            'harga_pasar' => 15000,
            'stok_ton' => 25.0,
            'kapasitas_gudang_ton' => 100.0,
            'konsumsi_harian_ton' => 5.0,
            'ketahanan_hari' => 5,
            'status_stok' => 'Waspada',
        ]);

        $loaded = KomoditasHarga::findOrFail($komoditas->id);
        $this->assertSame(15000, (int) $loaded->harga_pasar);

        // Update
        $loaded->update(['harga_pasar' => 16200]);
        $this->assertSame(16200, (int) $komoditas->fresh()->harga_pasar);

        // Foreign key constraint enforcement (invalid aduan_harga_id must raise SQLSTATE 23000)
        $linkedAduan = AduanHarga::create([
            'client_submission_id' => 'fk-linked-probe',
            'komoditas_id' => $komoditas->id,
            'nama_pelapor' => 'Warga Integritas',
            'kawasan' => 'Kawasan Tengah',
            'wilayah' => 'Kalabahi (Alor)',
            'lokasi_pasar' => 'Pasar Uji',
            'nama_komoditas' => 'Beras Medium Uji Engine',
            'satuan' => 'kg',
            'harga_dilaporkan' => 16200,
            'het_acuan' => 13100,
            'status_acuan' => 'Tersedia',
            'status_verifikasi' => 'Menunggu Verifikasi',
        ]);

        try {
            AduanStatusHistory::create([
                'aduan_harga_id' => 999999999,
                'to_status' => 'Menunggu Verifikasi',
                'created_at' => now(),
            ]);
            $this->fail('Expected QueryException for invalid foreign key reference.');
        } catch (QueryException $e) {
            $sqlState = (string) ($e->errorInfo[0] ?? $e->getCode());
            $this->assertSame('23000', $sqlState);
        }

        // Transaction rollback (nested savepoint inside RefreshDatabase)
        try {
            DB::transaction(function () use ($komoditas): void {
                AduanHarga::create([
                    'client_submission_id' => 'tx-rollback-probe',
                    'komoditas_id' => $komoditas->id,
                    'nama_pelapor' => 'Warga Rollback',
                    'kawasan' => 'Kawasan Tengah',
                    'wilayah' => 'Kalabahi (Alor)',
                    'lokasi_pasar' => 'Pasar Uji',
                    'nama_komoditas' => 'Beras Medium Uji Engine',
                    'satuan' => 'kg',
                    'harga_dilaporkan' => 16500,
                    'het_acuan' => 13100,
                    'status_acuan' => 'Tersedia',
                    'status_verifikasi' => 'Menunggu Verifikasi',
                ]);
                $this->assertTrue(AduanHarga::where('client_submission_id', 'tx-rollback-probe')->exists());

                throw new RuntimeException('force rollback');
            });
            $this->fail('Expected RuntimeException to trigger transaction rollback.');
        } catch (RuntimeException $e) {
            $this->assertSame('force rollback', $e->getMessage());
        }
        $this->assertFalse(AduanHarga::where('client_submission_id', 'tx-rollback-probe')->exists());

        // Transaction commit
        DB::transaction(function () use ($komoditas): void {
            AduanHarga::create([
                'client_submission_id' => 'tx-commit-probe',
                'komoditas_id' => $komoditas->id,
                'nama_pelapor' => 'Warga Commit',
                'kawasan' => 'Kawasan Tengah',
                'wilayah' => 'Kalabahi (Alor)',
                'lokasi_pasar' => 'Pasar Uji',
                'nama_komoditas' => 'Beras Medium Uji Engine',
                'satuan' => 'kg',
                'harga_dilaporkan' => 16400,
                'het_acuan' => 13100,
                'status_acuan' => 'Tersedia',
                'status_verifikasi' => 'Menunggu Verifikasi',
            ]);
        });
        $this->assertTrue(AduanHarga::where('client_submission_id', 'tx-commit-probe')->exists());

        // Delete & nullOnDelete FK integrity
        AduanHarga::where('client_submission_id', 'tx-commit-probe')->delete();
        $this->assertFalse(AduanHarga::where('client_submission_id', 'tx-commit-probe')->exists());

        $komoditas->delete();
        $this->assertNull($linkedAduan->fresh()->komoditas_id);
    }
}
