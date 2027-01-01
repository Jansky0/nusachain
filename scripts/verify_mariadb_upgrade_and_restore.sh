#!/usr/bin/env bash
set -euo pipefail

# Dedicated MariaDB 10.11 baseline upgrade, backup, restore, FK integrity, and rollback verifier.
# Test account must be scoped to nctest% only. Never accept an existing schema.
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$REPO_ROOT/backend-pabw"

MARIADB_HOST="${MARIADB_HOST:-127.0.0.1}"
MARIADB_PORT="${MARIADB_PORT:-3306}"
if [[ -n ${MARIADB_DATABASE:-}${MARIADB_RESTORE_DATABASE:-}${MYSQL_DATABASE:-}${MYSQL_RESTORE_DATABASE:-}${DB_DATABASE:-}${DB_URL:-} ||
      "$MARIADB_HOST" != 127.0.0.1 || ${MARIADB_USERNAME:-} != nc_test || ${APP_ENV:-testing} != testing ]]; then
  echo "Refusing external database, non-test account or non-local host" >&2
  exit 2
fi

if command -v mariadb >/dev/null 2>&1; then
  MARIADB_BIN="mariadb"
elif command -v mysql >/dev/null 2>&1; then
  MARIADB_BIN="mysql"
else
  echo "ERROR: Neither 'mariadb' nor 'mysql' client found in PATH." >&2
  exit 1
fi

if command -v mariadb-dump >/dev/null 2>&1; then
  MARIADB_DUMP_BIN="mariadb-dump"
elif command -v mysqldump >/dev/null 2>&1; then
  MARIADB_DUMP_BIN="mysqldump"
else
  echo "ERROR: Neither 'mariadb-dump' nor 'mysqldump' found in PATH." >&2
  exit 1
fi

for bin in php tar; do
  if ! command -v "$bin" >/dev/null 2>&1; then
    echo "ERROR: '$bin' not found in PATH." >&2
    exit 1
  fi
done

echo "Client binary: $($MARIADB_BIN --version)"
echo "Dump binary:   $($MARIADB_DUMP_BIN --version)"

suffix="$(php -r 'echo bin2hex(random_bytes(12));')"
MARIADB_DATABASE="nctest_mariadb_upgrade_$suffix"
MARIADB_RESTORE_DATABASE="nctest_mariadb_restore_$suffix"
MARIADB_PASSWORD="${MARIADB_PASSWORD:-}"
EXPECT_MARIADB_SERIES="${EXPECT_MARIADB_SERIES:-}"

WORK_DIR="$(mktemp -d -t nc-mariadb-verify-XXXXXX)"
CNF_FILE="$WORK_DIR/client.cnf"
umask 077
{
  echo "[client]"
  if [[ -n ${MARIADB_SOCKET:-} ]]; then
    echo "socket=$MARIADB_SOCKET"
  else
    echo "host=$MARIADB_HOST"
    echo "port=$MARIADB_PORT"
  fi
  echo "user=$MARIADB_USERNAME"
  if [[ -n "$MARIADB_PASSWORD" ]]; then
    echo "password=$MARIADB_PASSWORD"
  fi
} > "$CNF_FILE"
chmod 600 "$CNF_FILE"

DB_CLIENT_ARGS=(--defaults-file="$CNF_FILE")
if "$MARIADB_BIN" --version 2>&1 | grep -qi 'mariadb'; then
  if [[ -z ${MARIADB_SOCKET:-} ]]; then
    DB_CLIENT_ARGS+=(--skip-ssl)
  fi
else
  if [[ -z ${MARIADB_SOCKET:-} ]]; then
    DB_CLIENT_ARGS+=(--ssl-mode=DISABLED)
  fi
fi

DB_DUMP_ARGS=(--defaults-file="$CNF_FILE")
if "$MARIADB_DUMP_BIN" --version 2>&1 | grep -qi 'mariadb'; then
  if [[ -z ${MARIADB_SOCKET:-} ]]; then
    DB_DUMP_ARGS+=(--skip-ssl)
  fi
else
  if [[ -z ${MARIADB_SOCKET:-} ]]; then
    DB_DUMP_ARGS+=(--ssl-mode=DISABLED)
  fi
  DB_DUMP_ARGS+=(--column-statistics=0)
fi

created=()
cleanup() {
  for db in "${created[@]}"; do
    "$MARIADB_BIN" "${DB_CLIENT_ARGS[@]}" -e "DROP DATABASE \`$db\`" || echo "Cleanup failed for $db" >&2
  done
  rm -rf "$WORK_DIR"
}
trap cleanup EXIT

START_TS="$(date +%s)"

echo "[1/6] Verifying MariaDB server identity and allocating isolated test schemas"
SERVER_INFO="$("$MARIADB_BIN" "${DB_CLIENT_ARGS[@]}" -N -B -e "SELECT CONCAT(VERSION(), ' | ', @@version_comment)")"
echo "Server info: $SERVER_INFO"
if ! echo "$SERVER_INFO" | grep -qi 'mariadb'; then
  echo "ERROR: Connected server is not MariaDB ($SERVER_INFO)." >&2
  exit 1
fi
SERVER_VERSION="${SERVER_INFO%% | *}"
if [[ -n "$EXPECT_MARIADB_SERIES" && "$SERVER_VERSION" != "${EXPECT_MARIADB_SERIES}."* ]]; then
  echo "ERROR: Expected MariaDB series ${EXPECT_MARIADB_SERIES}.x, got $SERVER_VERSION." >&2
  exit 1
fi

for db in "$MARIADB_DATABASE" "$MARIADB_RESTORE_DATABASE"; do
  "$MARIADB_BIN" "${DB_CLIENT_ARGS[@]}" -e "CREATE DATABASE \`$db\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
  created+=("$db")
done

export DB_URL='' DB_SOCKET="${MARIADB_SOCKET:-}" APP_CONFIG_CACHE="$WORK_DIR/config.php"
export NC_FIXTURE_ROOT="$WORK_DIR/attachments"
export APP_ENV=testing
export DB_CONNECTION=mariadb
export DB_HOST="$MARIADB_HOST"
export DB_PORT="$MARIADB_PORT"
export DB_DATABASE="$MARIADB_DATABASE"
export DB_USERNAME="$MARIADB_USERNAME"
export DB_PASSWORD="$MARIADB_PASSWORD"
export EXPECT_MARIADB_SERIES

cd "$BACKEND_DIR"

echo "[2/6] Migrating baseline schema (prior to 2026_12_25 hardening migrations) and seeding synthetic relational data"
for mig in \
  database/migrations/0001_01_01_000000_create_users_table.php \
  database/migrations/0001_01_01_000001_create_cache_table.php \
  database/migrations/0001_01_01_000002_create_jobs_table.php \
  database/migrations/2026_11_06_013853_add_role_to_users_table.php \
  database/migrations/2026_12_07_090000_create_berita_laporans_table.php \
  Modules/AduanHarga/database/migrations/2026_12_07_082431_create_aduan_hargas_table.php \
  Modules/Komoditas/database/migrations/2026_12_07_082431_create_komoditas_hargas_table.php \
  Modules/Logistik/database/migrations/2026_12_07_082431_create_kapal_logistiks_table.php \
  database/migrations/2026_12_22_000001_add_user_id_to_aduan_hargas_table.php \
  database/migrations/2026_12_22_041802_create_personal_access_tokens_table.php \
  database/migrations/2026_12_22_100001_upgrade_nusachain_command_center_schema.php \
  database/migrations/2026_12_22_200001_add_national_region_fields_to_nusachain.php \
  database/migrations/2026_12_24_180001_add_no_telepon_pelapor_to_aduan_hargas.php; do
  php artisan migrate --path="$mig" --force --no-interaction
done

php -r '
require "vendor/autoload.php";
$app = require "bootstrap/app.php";
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use Illuminate\Database\MariaDbConnection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

$conn = DB::connection();
$activeDb = (string) (DB::selectOne("SELECT DATABASE() AS db_name")->db_name ?? "");
if (! ($conn instanceof MariaDbConnection) || ! $conn->isMaria() || $activeDb !== getenv("DB_DATABASE")) {
    throw new RuntimeException("Unexpected Laravel connection or database: " . get_class($conn) . " / " . $activeDb);
}

config(["filesystems.disks.local.root" => getenv("NC_FIXTURE_ROOT")]);
Storage::disk("local")->put("bukti_harga/legacy_synthetic.pdf", "%PDF-1.4\nSYNTHETIC_LEGACY\n%%EOF");

$userId = DB::table("users")->insertGetId([
    "name" => "Petugas Legacy Sintetis",
    "email" => "legacy-mariadb@nusachain.test",
    "password" => Hash::make("synthetic_test_only"),
    "role" => "disperindag",
    "instansi" => "Unit Uji Sintetis",
    "wilayah_kerja" => "Kawasan Tengah",
    "is_active" => true,
    "created_at" => now(),
    "updated_at" => now(),
]);
$komoditasId = DB::table("komoditas_hargas")->insertGetId([
    "nama_komoditas" => "Beras Medium",
    "satuan" => "kg",
    "kawasan" => "Kawasan Tengah",
    "provinsi" => "Nusa Tenggara Timur",
    "wilayah" => "Kalabahi (Alor)",
    "nama_gudang" => "Gudang Alor",
    "het_resmi" => 12500,
    "harga_pasar" => 16500,
    "stok_ton" => 30.0,
    "kapasitas_gudang_ton" => 100.0,
    "konsumsi_harian_ton" => 5.0,
    "ketahanan_hari" => 6,
    "status_stok" => "Waspada",
    "updated_by" => $userId,
    "created_at" => now(),
    "updated_at" => now(),
]);
DB::table("aduan_hargas")->insert([
    "user_id" => $userId,
    "komoditas_id" => $komoditasId,
    "nama_pelapor" => "Warga Legacy",
    "no_telepon_pelapor" => "081200000001",
    "kawasan" => "Kawasan Tengah",
    "wilayah" => "Kalabahi (Alor)",
    "lokasi_pasar" => "Pasar Inpres",
    "nama_komoditas" => "Beras Medium",
    "harga_dilaporkan" => 16500,
    "het_acuan" => 12500,
    "keterangan" => "Data pra-migrasi MariaDB",
    "foto_bukti" => "bukti_harga/legacy_synthetic.pdf",
    "nama_foto" => "legacy_synthetic.pdf",
    "status_verifikasi" => "Menunggu Verifikasi",
    "created_at" => now(),
    "updated_at" => now(),
]);
echo "Seeded baseline relational rows on MariaDB ({$activeDb}).\n";
'

echo "[3/6] Creating MariaDB dump backup & attachment archive before upgrade"
"$MARIADB_DUMP_BIN" "${DB_DUMP_ARGS[@]}" --single-transaction --no-tablespaces --triggers "$MARIADB_DATABASE" > "$WORK_DIR/backup.sql"
test -s "$WORK_DIR/backup.sql"
BEFORE_HASH="$(php -r 'echo hash_file("sha256", getenv("NC_FIXTURE_ROOT")."/bukti_harga/legacy_synthetic.pdf");')"
tar -czf "$WORK_DIR/attachments.tar.gz" -C "$NC_FIXTURE_ROOT" bukti_harga/legacy_synthetic.pdf

echo "[4/6] Running normal upgrade migration (php artisan migrate --force) on $MARIADB_DATABASE"
php artisan migrate --force --no-interaction

php -r '
require "vendor/autoload.php";
$app = require "bootstrap/app.php";
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use Illuminate\Database\MariaDbConnection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

if (! (DB::connection() instanceof MariaDbConnection)) {
    throw new RuntimeException("Expected MariaDbConnection during post-upgrade verification.");
}

$uCount = DB::table("users")->count();
$kCount = DB::table("komoditas_hargas")->count();
$aCount = DB::table("aduan_hargas")->count();
$aduan = DB::table("aduan_hargas")->first();
if ($uCount !== 1 || $kCount !== 1 || $aCount !== 1 || (int)$aduan->het_acuan !== 12500 || $aduan->status_verifikasi !== "Menunggu Verifikasi" || empty($aduan->user_id) || empty($aduan->komoditas_id)) {
    fwrite(STDERR, "Post-upgrade data/FK verification failed!\n");
    exit(1);
}
if (! Schema::hasColumns("aduan_hargas", ["payload_hash", "tracking_token_hash", "status_acuan"]) || ! Schema::hasTable("audit_logs")) {
    fwrite(STDERR, "Post-upgrade schema verification failed!\n");
    exit(1);
}
echo "Upgrade verified: users=$uCount komoditas=$kCount aduan=$aCount het_acuan={$aduan->het_acuan} status={$aduan->status_verifikasi}\n";
'

echo "[5/6] Restoring backup into isolated DB ($MARIADB_RESTORE_DATABASE) & verifying Eloquent, FK integrity, and attachments"
"$MARIADB_BIN" "${DB_CLIENT_ARGS[@]}" "$MARIADB_RESTORE_DATABASE" < "$WORK_DIR/backup.sql"
mkdir -p "$WORK_DIR/restored_attachments"
tar -xzf "$WORK_DIR/attachments.tar.gz" -C "$WORK_DIR/restored_attachments"
RESTORED_HASH="$(php -r 'echo hash_file("sha256", $argv[1]);' "$WORK_DIR/restored_attachments/bukti_harga/legacy_synthetic.pdf")"

if [[ "$BEFORE_HASH" != "$RESTORED_HASH" ]]; then
  echo "ERROR: Restored attachment SHA-256 mismatch!" >&2
  exit 1
fi

export DB_DATABASE="$MARIADB_RESTORE_DATABASE"
export NC_FIXTURE_ROOT="$WORK_DIR/restored_attachments" NC_EXPECTED_HASH="$BEFORE_HASH"
php artisan migrate --force --no-interaction
php -r '
require "vendor/autoload.php";
$app = require "bootstrap/app.php";
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use Illuminate\Database\MariaDbConnection;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\AduanHarga\Models\AduanStatusHistory;

$conn = DB::connection();
$activeDb = (string) (DB::selectOne("SELECT DATABASE() AS db_name")->db_name ?? "");
if (! ($conn instanceof MariaDbConnection) || $activeDb !== getenv("DB_DATABASE")) {
    throw new RuntimeException("Unexpected restore connection or database: " . get_class($conn) . " / " . $activeDb);
}

config(["filesystems.disks.local.root" => getenv("NC_FIXTURE_ROOT")]);
$a = AduanHarga::with(["komoditas", "user"])->firstOrFail();
$bytes = Storage::disk("local")->get($a->foto_bukti);
if (! is_string($bytes) || hash("sha256", $bytes) !== getenv("NC_EXPECTED_HASH")) {
    throw new RuntimeException("Restored attachment inaccessible through Laravel");
}
if ((int)$a->het_acuan !== 12500 || !$a->komoditas || (int)$a->komoditas->het_resmi !== 12500 || !$a->user || $a->user->email !== "legacy-mariadb@nusachain.test") {
    fwrite(STDERR, "Restore DB/relation verification failed!\n");
    exit(1);
}

AduanStatusHistory::create([
    "aduan_harga_id" => $a->id,
    "user_id" => $a->user->id,
    "from_status" => null,
    "to_status" => "Menunggu Verifikasi",
    "catatan" => "Post-restore FK verification",
    "created_at" => now(),
]);

$fkBlocked = false;
try {
    AduanStatusHistory::create([
        "aduan_harga_id" => 999999999,
        "to_status" => "Menunggu Verifikasi",
        "created_at" => now(),
    ]);
} catch (QueryException $e) {
    $sqlState = (string) ($e->errorInfo[0] ?? $e->getCode());
    if ($sqlState === "23000") {
        $fkBlocked = true;
    } else {
        throw $e;
    }
}
if (! $fkBlocked) {
    fwrite(STDERR, "ERROR: Foreign key violation was not rejected on restored MariaDB database!\n");
    exit(1);
}
echo "Restore verified via Eloquent & FK checks: ticket={$a->kode_tiket} het_acuan={$a->het_acuan} user={$a->user->email}\n";
'

echo "[6/6] Testing rollback and re-migration of latest hardening migration (on isolated restore DB only)"
php artisan migrate:rollback --step=1 --force --no-interaction
php -r '
require "vendor/autoload.php";
$app = require "bootstrap/app.php";
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

if (Schema::hasColumn("aduan_hargas", "payload_hash")) {
    fwrite(STDERR, "ERROR: payload_hash still exists after rollback!\n");
    exit(1);
}
$a = DB::table("aduan_hargas")->first();
if (! $a || (int)$a->het_acuan !== 12500) {
    fwrite(STDERR, "ERROR: aduan_hargas row missing or altered after rollback!\n");
    exit(1);
}
echo "Rollback state verified: payload_hash removed, het_acuan={$a->het_acuan} preserved.\n";
'

php artisan migrate --force --no-interaction
php -r '
require "vendor/autoload.php";
$app = require "bootstrap/app.php";
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

if (! Schema::hasColumn("aduan_hargas", "payload_hash")) {
    fwrite(STDERR, "ERROR: payload_hash missing after re-migration!\n");
    exit(1);
}
$count = DB::table("aduan_hargas")->count();
$het = (int) DB::table("aduan_hargas")->value("het_acuan");
if ($count !== 1 || $het !== 12500) {
    fwrite(STDERR, "ERROR: Post-remigration data verification failed!\n");
    exit(1);
}
echo "Re-migration verified: aduan=$count het_acuan=$het payload_hash restored.\n";
'

END_TS="$(date +%s)"
echo "SUCCESS: MariaDB ($SERVER_VERSION) upgrade, backup, restore, FK integrity, attachment SHA-256 ($RESTORED_HASH), and rollback check completed in $((END_TS - START_TS))s."
