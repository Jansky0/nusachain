<?php

/**
 * Multi-process parallel concurrency verifier using real OS child processes (proc_open).
 * Works against MySQL/MariaDB (CI/staging) or an isolated SQLite file (local smoke verification).
 * Always clearly reports which DB driver was exercised.
 *
 * Usage:
 *   DB_CONNECTION=sqlite php scripts/verify_parallel_concurrency.php
 *   DB_CONNECTION=mysql DB_HOST=127.0.0.1 DB_USERNAME=nc_test php scripts/verify_parallel_concurrency.php
 *   DB_CONNECTION=mariadb DB_HOST=127.0.0.1 DB_USERNAME=nc_test php scripts/verify_parallel_concurrency.php
 */

declare(strict_types=1);

$repoRoot = dirname(__DIR__);
$backendDir = $repoRoot . '/backend-pabw';

// Worker mode: executed by parent via proc_open
if (($argv[1] ?? '') === '--worker') {
    chdir($backendDir);
    require $backendDir . '/vendor/autoload.php';
    $app = require $backendDir . '/bootstrap/app.php';
    $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

    $expectedDriver = getenv('DB_CONNECTION') ?: 'sqlite';
    $activeConn = \Illuminate\Support\Facades\DB::connection();
    if (config('database.default') !== $expectedDriver) {
        fwrite(STDERR, "Worker DB connection mismatch: expected {$expectedDriver}, got " . config('database.default') . "\n");
        exit(2);
    }
    if ($expectedDriver === 'mariadb' && (! ($activeConn instanceof \Illuminate\Database\MariaDbConnection) || ! $activeConn->isMaria())) {
        fwrite(STDERR, "Worker failed MariaDbConnection check.\n");
        exit(2);
    }
    if ($expectedDriver === 'sqlite') {
        \Illuminate\Support\Facades\DB::statement('PRAGMA busy_timeout = 5000;');
    }

    $job = json_decode((string) $argv[2], true, 512, JSON_THROW_ON_ERROR);
    $startAtMicro = (float) $job['barrier_micro'];
    while (microtime(true) < $startAtMicro) {
        usleep(1000);
    }

    $kernel = $app->make(Illuminate\Contracts\Http\Kernel::class);
    $request = Illuminate\Http\Request::create(
        $job['uri'],
        'POST',
        $job['payload'],
        [],
        [],
        array_merge(['HTTP_ACCEPT' => 'application/json'], $job['headers'] ?? [])
    );
    $response = $kernel->handle($request);
    $status = $response->getStatusCode();
    $body = (string) $response->getContent();
    $kernel->terminate($request, $response);

    echo json_encode(['status' => $status, 'body' => $body]);
    exit(0);
}

// Coordinator mode
$driver = getenv('DB_CONNECTION') ?: 'sqlite';
if (getenv('DB_DATABASE') || getenv('DB_URL') || (getenv('APP_ENV') ?: 'testing') !== 'testing') {
    throw new RuntimeException('Use an isolated test environment without a database name or URL.');
}
if ($driver === 'sqlite') {
    $dbDatabase = tempnam(sys_get_temp_dir(), 'nc_parallel_');
    if (! $dbDatabase) throw new RuntimeException('Unable to allocate test database');
    register_shutdown_function(static fn () => unlink($dbDatabase));
} elseif (in_array($driver, ['mysql', 'mariadb'], true) && getenv('DB_HOST') === '127.0.0.1' && getenv('DB_USERNAME') === 'nc_test') {
    $dbDatabase = 'nctest_parallel_'.bin2hex(random_bytes(12));
    $socket = getenv('DB_SOCKET') ?: '';
    $dsn = $socket ? 'mysql:unix_socket='.$socket : 'mysql:host=127.0.0.1;port='.(int) (getenv('DB_PORT') ?: 3306);
    $pdo = new PDO($dsn, 'nc_test', getenv('DB_PASSWORD'));
    $pdo->exec("CREATE DATABASE $dbDatabase CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    register_shutdown_function(static fn () => $pdo->exec("DROP DATABASE $dbDatabase"));
} else {
    throw new RuntimeException('Only temporary SQLite or local MySQL/MariaDB with nc_test is allowed.');
}
$configCachePath = sys_get_temp_dir().'/nc_'.bin2hex(random_bytes(16)).'.php';
register_shutdown_function(static function () use ($configCachePath): void {
    if (is_file($configCachePath)) {
        unlink($configCachePath);
    }
});
foreach (['DB_URL' => '', 'DB_SOCKET' => getenv('DB_SOCKET') ?: '', 'APP_CONFIG_CACHE' => $configCachePath] as $name => $value) {
    putenv("$name=$value");
    $_ENV[$name] = $value;
}

putenv("APP_ENV=testing");
putenv("DB_CONNECTION={$driver}");
putenv("DB_DATABASE={$dbDatabase}");
$_ENV['APP_ENV'] = 'testing';
$_ENV['DB_CONNECTION'] = $driver;
$_ENV['DB_DATABASE'] = $dbDatabase;

chdir($backendDir);
require $backendDir . '/vendor/autoload.php';
$app = require $backendDir . '/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\BeritaLaporan;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\AduanHarga\Models\AduanStatusHistory;
use Modules\Komoditas\Models\KomoditasHarga;
use Modules\Logistik\Models\KapalLogistik;
use Modules\Logistik\Models\PenerimaanPasokan;

if (config('database.default') !== $driver || config("database.connections.$driver.database") !== $dbDatabase || ! app()->environment('testing')) {
    throw new RuntimeException('Unexpected database configuration');
}
if ($driver === 'mariadb') {
    $activeConn = \Illuminate\Support\Facades\DB::connection();
    if (! ($activeConn instanceof \Illuminate\Database\MariaDbConnection) || ! $activeConn->isMaria()) {
        throw new RuntimeException('Expected active Laravel MariaDbConnection for mariadb concurrency verification.');
    }
    $meta = \Illuminate\Support\Facades\DB::selectOne('SELECT VERSION() AS version, DATABASE() AS db_name');
    $serverVersion = (string) ($meta->version ?? '');
    $activeDb = (string) ($meta->db_name ?? '');
    if (stripos($serverVersion, 'mariadb') === false || $activeDb !== $dbDatabase) {
        throw new RuntimeException("Unexpected MariaDB identity: version={$serverVersion} db={$activeDb}");
    }
    $expectedSeries = getenv('EXPECT_MARIADB_SERIES') ?: '';
    if ($expectedSeries !== '' && ! str_starts_with($serverVersion, $expectedSeries.'.')) {
        throw new RuntimeException("Expected MariaDB series {$expectedSeries}.x, got {$serverVersion}");
    }
    echo "MariaDB verified: version={$serverVersion} db={$activeDb} connection=mariadb\n";
}
if (Artisan::call('migrate', ['--force' => true, '--seed' => true]) !== 0) {
    throw new RuntimeException(Artisan::output());
}

$logistik = User::where('email', 'logistik@nusachain.id')->firstOrFail();
$token = $logistik->createToken('parallel-test')->plainTextToken;
$kapal = KapalLogistik::where('kawasan', 'Kawasan Tengah')->firstOrFail();
$komoditas = KomoditasHarga::where('kawasan', 'Kawasan Tengah')->firstOrFail();
$komoditas->update(['stok_ton' => 20.0, 'kapasitas_gudang_ton' => 100.0, 'konsumsi_harian_ton' => 5.0]);

function runParallel(string $scriptPath, array $jobs, array $env): array
{
    $barrier = microtime(true) + 0.6;
    $procs = [];
    foreach ($jobs as $i => $job) {
        $job['barrier_micro'] = $barrier;
        $cmd = [PHP_BINARY, $scriptPath, '--worker', json_encode($job)];
        $descriptors = [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']];
        $proc = proc_open($cmd, $descriptors, $pipes, dirname(__DIR__) . '/backend-pabw', $env);
        fclose($pipes[0]);
        $procs[$i] = ['proc' => $proc, 'pipes' => $pipes];
    }

    $results = [];
    foreach ($procs as $i => $entry) {
        $stdout = stream_get_contents($entry['pipes'][1]);
        $stderr = stream_get_contents($entry['pipes'][2]);
        fclose($entry['pipes'][1]);
        fclose($entry['pipes'][2]);
        $exit = proc_close($entry['proc']);
        $decoded = json_decode(trim((string) $stdout), true);
        $results[$i] = [
            'exit' => $exit,
            'status' => $decoded['status'] ?? -1,
            'body' => $decoded['body'] ?? $stdout,
            'stderr' => $stderr,
        ];
    }
    return $results;
}

$workerEnv = array_merge($_ENV, getenv(), [
    'APP_ENV' => 'testing',
    'DB_CONNECTION' => $driver,
    'DB_DATABASE' => $dbDatabase,
]);

$authHeader = ['HTTP_AUTHORIZATION' => "Bearer {$token}"];
$failures = [];

echo "=== Running Parallel Concurrency Verification on DB driver: {$driver} ({$dbDatabase}) ===\n";

// 1. Two parallel supply receipts with SAME nomor_referensi
$beritaBefore = BeritaLaporan::count();
$res1 = runParallel(__FILE__, [
    [
        'uri' => "/api/logistik/{$kapal->id}/terima-pasokan",
        'headers' => $authHeader,
        'payload' => ['komoditas_harga_id' => $komoditas->id, 'jumlah_ton' => 10, 'nomor_referensi' => 'SJ-PAR-DUP-001', 'publikasikan_berita' => true],
    ],
    [
        'uri' => "/api/logistik/{$kapal->id}/terima-pasokan",
        'headers' => $authHeader,
        'payload' => ['komoditas_harga_id' => $komoditas->id, 'jumlah_ton' => 10, 'nomor_referensi' => 'SJ-PAR-DUP-001', 'publikasikan_berita' => true],
    ],
], $workerEnv);
$statuses1 = array_column($res1, 'status');
sort($statuses1);
$stokAfter1 = (float) $komoditas->fresh()->stok_ton;
$receipts1 = PenerimaanPasokan::where('nomor_referensi', 'SJ-PAR-DUP-001')->count();
$beritaAfter1 = BeritaLaporan::count();
echo "[1] Duplicate receipt same ref -> statuses=" . json_encode($statuses1) . " stok={$stokAfter1} receipts={$receipts1} new_berita=" . ($beritaAfter1 - $beritaBefore) . "\n";
foreach ($res1 as $idx => $r) {
    if ($r['status'] === 500) echo "  [1] worker $idx 500: " . substr($r['body'], 0, 240) . "\n";
}
if ($stokAfter1 !== 30.0 || $receipts1 !== 1 || ($beritaAfter1 - $beritaBefore) !== 1 || ! in_array(201, $statuses1, true) || (! in_array(409, $statuses1, true) && ! in_array(422, $statuses1, true))) {
    $failures[] = "Test 1 failed: expected stok=30, receipts=1, new_berita=1, one 201; got statuses=" . json_encode($statuses1) . " stok={$stokAfter1}";
}

// 2. Two parallel VALID receipts with DIFFERENT nomor_referensi for SAME warehouse
$res2 = runParallel(__FILE__, [
    [
        'uri' => "/api/logistik/{$kapal->id}/terima-pasokan",
        'headers' => $authHeader,
        'payload' => ['komoditas_harga_id' => $komoditas->id, 'jumlah_ton' => 12, 'nomor_referensi' => 'SJ-PAR-DIFF-A'],
    ],
    [
        'uri' => "/api/logistik/{$kapal->id}/terima-pasokan",
        'headers' => $authHeader,
        'payload' => ['komoditas_harga_id' => $komoditas->id, 'jumlah_ton' => 15, 'nomor_referensi' => 'SJ-PAR-DIFF-B'],
    ],
], $workerEnv);
$statuses2 = array_column($res2, 'status');
sort($statuses2);
$stokAfter2 = (float) $komoditas->fresh()->stok_ton;
echo "[2] Different valid receipts -> statuses=" . json_encode($statuses2) . " stok={$stokAfter2} (expected 57)\n";
$receipts2 = PenerimaanPasokan::whereIn('nomor_referensi', ['SJ-PAR-DIFF-A', 'SJ-PAR-DIFF-B'])->count();
if ($statuses2 !== [201, 201] || $stokAfter2 !== 57.0 || $receipts2 !== 2) {
    $failures[] = "Test 2 failed on {$driver}: expected stok=57 got {$stokAfter2}";
}

// 3. Capacity overflow rejected cleanly without stock/berita change
$beritaBefore3 = BeritaLaporan::count();
$res3 = runParallel(__FILE__, [
    [
        'uri' => "/api/logistik/{$kapal->id}/terima-pasokan",
        'headers' => $authHeader,
        'payload' => ['komoditas_harga_id' => $komoditas->id, 'jumlah_ton' => 80, 'nomor_referensi' => 'SJ-PAR-OVER', 'publikasikan_berita' => true],
    ],
], $workerEnv);
$stokAfter3 = (float) $komoditas->fresh()->stok_ton;
echo "[3] Capacity overflow -> status={$res3[0]['status']} stok={$stokAfter3} new_berita=" . (BeritaLaporan::count() - $beritaBefore3) . "\n";
if ($res3[0]['status'] !== 422 || $stokAfter3 !== $stokAfter2 || BeritaLaporan::count() !== $beritaBefore3) {
    $failures[] = "Test 3 failed: overflow was not rejected cleanly.";
}

// 4. Parallel POST /api/v1/aduan with SAME client_submission_id (identical payload)
$res4 = runParallel(__FILE__, [
    [
        'uri' => '/api/v1/aduan',
        'payload' => [
            'client_submission_id' => 'par-aduan-same-001',
            'nama_pelapor' => 'Warga Paralel',
            'wilayah' => $komoditas->wilayah,
            'lokasi_pasar' => 'Pasar Inpres',
            'nama_komoditas' => $komoditas->nama_komoditas,
            'satuan' => $komoditas->satuan ?: 'kg',
            'harga_dilaporkan' => 17000,
        ],
    ],
    [
        'uri' => '/api/v1/aduan',
        'payload' => [
            'client_submission_id' => 'par-aduan-same-001',
            'nama_pelapor' => 'Warga Paralel',
            'wilayah' => $komoditas->wilayah,
            'lokasi_pasar' => 'Pasar Inpres',
            'nama_komoditas' => $komoditas->nama_komoditas,
            'satuan' => $komoditas->satuan ?: 'kg',
            'harga_dilaporkan' => 17000,
        ],
    ],
], $workerEnv);
$statuses4 = array_column($res4, 'status');
sort($statuses4);
$aduanCount4 = AduanHarga::where('client_submission_id', 'par-aduan-same-001')->count();
$aduan4 = AduanHarga::where('client_submission_id', 'par-aduan-same-001')->first();
$histCount4 = $aduan4 ? AduanStatusHistory::where('aduan_harga_id', $aduan4->id)->count() : 0;
echo "[4] Parallel aduan same ID -> statuses=" . json_encode($statuses4) . " rows={$aduanCount4} histories={$histCount4}\n";
if ($statuses4 !== [200, 201] || $aduanCount4 !== 1 || $histCount4 !== 1) {
    $failures[] = "Test 4 failed: expected 1 aduan and 1 history; got rows={$aduanCount4} histories={$histCount4}";
}

// 5. Parallel POST /api/v1/aduan with SAME client_submission_id (CONFLICTING payload)
$res5 = runParallel(__FILE__, [
    [
        'uri' => '/api/v1/aduan',
        'payload' => [
            'client_submission_id' => 'par-aduan-conflict-001',
            'nama_pelapor' => 'Warga A',
            'wilayah' => $komoditas->wilayah,
            'lokasi_pasar' => 'Pasar A',
            'nama_komoditas' => $komoditas->nama_komoditas,
            'satuan' => $komoditas->satuan ?: 'kg',
            'harga_dilaporkan' => 17000,
        ],
    ],
    [
        'uri' => '/api/v1/aduan',
        'payload' => [
            'client_submission_id' => 'par-aduan-conflict-001',
            'nama_pelapor' => 'Warga B',
            'wilayah' => $komoditas->wilayah,
            'lokasi_pasar' => 'Pasar B',
            'nama_komoditas' => $komoditas->nama_komoditas,
            'satuan' => $komoditas->satuan ?: 'kg',
            'harga_dilaporkan' => 25000,
        ],
    ],
], $workerEnv);
$statuses5 = array_column($res5, 'status');
sort($statuses5);
$aduanCount5 = AduanHarga::where('client_submission_id', 'par-aduan-conflict-001')->count();
echo "[5] Parallel aduan conflicting ID -> statuses=" . json_encode($statuses5) . " rows={$aduanCount5}\n";
if ($aduanCount5 !== 1 || !in_array(201, $statuses5, true) || !in_array(409, $statuses5, true)) {
    $failures[] = "Test 5 failed: expected [201,409] and 1 row; got statuses=" . json_encode($statuses5) . " rows={$aduanCount5}";
}



if (! empty($failures)) {
    fwrite(STDERR, "FAILURES:\n- " . implode("\n- ", $failures) . "\n");
    exit(1);
}

echo "OK: Parallel concurrency script passed on {$driver}.\n";
