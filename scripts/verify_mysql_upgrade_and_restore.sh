#!/usr/bin/env bash
set -euo pipefail

# Local test account must be scoped to nctest% only. Never accept an existing schema.
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$REPO_ROOT/backend-pabw"

MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
MYSQL_PORT="${MYSQL_PORT:-3306}"
if [[ -n ${MYSQL_DATABASE:-}${MYSQL_RESTORE_DATABASE:-}${DB_DATABASE:-}${DB_URL:-} ||
      "$MYSQL_HOST" != 127.0.0.1 || ${MYSQL_USERNAME:-} != nc_test || ${APP_ENV:-testing} != testing ]]; then
  echo "Refusing external database, non-test account or non-local host" >&2
  exit 2
fi
suffix="$(php -r 'echo bin2hex(random_bytes(12));')"
MYSQL_DATABASE="nctest_upgrade_$suffix"
MYSQL_RESTORE_DATABASE="nctest_restore_$suffix"
MYSQL_PASSWORD="${MYSQL_PASSWORD:-}"

for bin in mysql mysqldump php; do
  if ! command -v "$bin" >/dev/null 2>&1; then
    echo "ERROR: '$bin' not found in PATH." >&2
    exit 1
  fi
done

MYSQL_ARGS=(--no-defaults -h"$MYSQL_HOST" -P"$MYSQL_PORT" -u"$MYSQL_USERNAME")
if [[ -n ${MYSQL_SOCKET:-} ]]; then
  MYSQL_ARGS=(--no-defaults --socket="$MYSQL_SOCKET" -u"$MYSQL_USERNAME")
fi
export MYSQL_PWD="$MYSQL_PASSWORD"
WORK_DIR="$(mktemp -d -t nc-mysql-verify-XXXXXX)"
created=()
cleanup() {
  for db in "${created[@]}"; do
    mysql "${MYSQL_ARGS[@]}" -e "DROP DATABASE $db" || echo "Cleanup failed for $db" >&2
  done
  rm -rf "$WORK_DIR"
}
trap cleanup EXIT
START_TS="$(date +%s)"
for db in "$MYSQL_DATABASE" "$MYSQL_RESTORE_DATABASE"; do
  mysql "${MYSQL_ARGS[@]}" -e "CREATE DATABASE $db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
  created+=("$db")
done
export DB_URL='' DB_SOCKET="${MYSQL_SOCKET:-}" APP_CONFIG_CACHE="$WORK_DIR/config.php"
export NC_FIXTURE_ROOT="$WORK_DIR/attachments"
export APP_ENV=testing
export DB_CONNECTION=mysql
export DB_HOST="$MYSQL_HOST"
export DB_PORT="$MYSQL_PORT"
export DB_DATABASE="$MYSQL_DATABASE"
export DB_USERNAME="$MYSQL_USERNAME"
export DB_PASSWORD="$MYSQL_PASSWORD"

cd "$BACKEND_DIR"

echo "[2/6] Migrating baseline schema (prior to 2026_12_25 hardening migrations) and seeding synthetic data"
# Migrate all baseline migrations except the two 2026_12_25 hardening migrations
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
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

config(["filesystems.disks.local.root" => getenv("NC_FIXTURE_ROOT")]);
Storage::disk("local")->put("bukti_harga/legacy_synthetic.pdf", "%PDF-1.4\nSYNTHETIC_LEGACY\n%%EOF");
DB::table("komoditas_hargas")->insert([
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
    "created_at" => now(),
    "updated_at" => now(),
]);
DB::table("aduan_hargas")->insert([
    "nama_pelapor" => "Warga Legacy",
    "no_telepon_pelapor" => "081200000001",
    "kawasan" => "Kawasan Tengah",
    "wilayah" => "Kalabahi (Alor)",
    "lokasi_pasar" => "Pasar Inpres",
    "nama_komoditas" => "Beras Medium",
    "harga_dilaporkan" => 16500,
    "het_acuan" => 12500,
    "keterangan" => "Data pra-migrasi",
    "foto_bukti" => "bukti_harga/legacy_synthetic.pdf",
    "nama_foto" => "legacy_synthetic.pdf",
    "status_verifikasi" => "Menunggu Verifikasi",
    "created_at" => now(),
    "updated_at" => now(),
]);
echo "Seeded baseline rows.\n";
'

echo "[3/6] Creating mysqldump backup & attachment archive before upgrade"
mysqldump "${MYSQL_ARGS[@]}" --single-transaction --no-tablespaces --triggers "$MYSQL_DATABASE" > "$WORK_DIR/backup.sql"
BEFORE_HASH="$(php -r 'echo hash_file("sha256", getenv("NC_FIXTURE_ROOT")."/bukti_harga/legacy_synthetic.pdf");')"
tar -czf "$WORK_DIR/attachments.tar.gz" -C "$NC_FIXTURE_ROOT" bukti_harga/legacy_synthetic.pdf

echo "[4/6] Running normal upgrade migration (php artisan migrate --force) on $MYSQL_DATABASE"
php artisan migrate --force --no-interaction

php -r '
require "vendor/autoload.php";
$app = require "bootstrap/app.php";
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use Illuminate\Support\Facades\DB;

$kCount = DB::table("komoditas_hargas")->count();
$aCount = DB::table("aduan_hargas")->count();
$aduan = DB::table("aduan_hargas")->first();
if ($kCount !== 1 || $aCount !== 1 || (int)$aduan->het_acuan !== 12500 || $aduan->status_verifikasi !== "Menunggu Verifikasi") {
    fwrite(STDERR, "Post-upgrade verification failed!\n");
    exit(1);
}
echo "Upgrade verified: komoditas=$kCount aduan=$aCount het_acuan={$aduan->het_acuan} status={$aduan->status_verifikasi}\n";
'

echo "[5/6] Restoring backup into isolated DB ($MYSQL_RESTORE_DATABASE) & verifying app reads"
mysql "${MYSQL_ARGS[@]}" "$MYSQL_RESTORE_DATABASE" < "$WORK_DIR/backup.sql"
mkdir -p "$WORK_DIR/restored_attachments"
tar -xzf "$WORK_DIR/attachments.tar.gz" -C "$WORK_DIR/restored_attachments"
RESTORED_HASH="$(php -r 'echo hash_file("sha256", $argv[1]);' "$WORK_DIR/restored_attachments/bukti_harga/legacy_synthetic.pdf")"

if [[ "$BEFORE_HASH" != "$RESTORED_HASH" ]]; then
  echo "ERROR: Restored attachment SHA-256 mismatch!" >&2
  exit 1
fi

export DB_DATABASE="$MYSQL_RESTORE_DATABASE"
export NC_FIXTURE_ROOT="$WORK_DIR/restored_attachments" NC_EXPECTED_HASH="$BEFORE_HASH"
php artisan migrate --force --no-interaction
php -r '
require "vendor/autoload.php";
$app = require "bootstrap/app.php";
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use Modules\AduanHarga\Models\AduanHarga;
use Modules\Komoditas\Models\KomoditasHarga;

config(["filesystems.disks.local.root" => getenv("NC_FIXTURE_ROOT")]);
$a = AduanHarga::firstOrFail();
$bytes = Illuminate\Support\Facades\Storage::disk("local")->get($a->foto_bukti);
if (! is_string($bytes) || hash("sha256", $bytes) !== getenv("NC_EXPECTED_HASH")) {
    throw new RuntimeException("Restored attachment inaccessible through Laravel");
}
$k = KomoditasHarga::firstOrFail();
if ((int)$a->het_acuan !== 12500 || (int)$k->het_resmi !== 12500) {
    fwrite(STDERR, "Restore DB verification failed!\n");
    exit(1);
}
echo "Restore verified via Eloquent: ticket={$a->kode_tiket} het_acuan={$a->het_acuan}\n";
'

echo "[6/6] Testing rollback of latest hardening migration (on isolated restore DB only)"
php artisan migrate:rollback --step=1 --force --no-interaction
php artisan migrate --force --no-interaction

END_TS="$(date +%s)"
echo "SUCCESS: MySQL upgrade, backup, restore, attachment SHA-256 ($RESTORED_HASH), and rollback check completed in $((END_TS - START_TS))s."
