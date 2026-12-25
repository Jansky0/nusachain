#!/usr/bin/env bash
set -euo pipefail

# Backup produksi NusaChain: database MySQL + lampiran privat + checksum SHA-256.
# Penggunaan (cron harian atau manual):
#   BACKUP_DIR=/var/backups/nusachain APP_DIR=/var/www/nusachain/backend-pabw \
#   MYSQL_HOST=127.0.0.1 MYSQL_DATABASE=nusachain MYSQL_USERNAME=nusachain_backup MYSQL_PASSWORD=... \
#   RETENTION_DAYS=14 bash deploy/backup-nusachain.sh

umask 077

BACKUP_DIR="${BACKUP_DIR:-/var/backups/nusachain}"
APP_DIR="${APP_DIR:-/var/www/nusachain/backend-pabw}"
MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
MYSQL_PORT="${MYSQL_PORT:-3306}"
MYSQL_DATABASE="${MYSQL_DATABASE:-nusachain}"
MYSQL_USERNAME="${MYSQL_USERNAME:-}"
MYSQL_PASSWORD="${MYSQL_PASSWORD:-}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

if [[ -z "$MYSQL_USERNAME" ]]; then
  echo "ERROR: MYSQL_USERNAME wajib diisi." >&2
  exit 1
fi

for bin in mysqldump tar sha256sum find; do
  if ! command -v "$bin" >/dev/null 2>&1; then
    echo "ERROR: '$bin' tidak ditemukan di PATH." >&2
    exit 1
  fi
done

PRIVATE_STORAGE="$APP_DIR/storage/app/private"
if [[ ! -d "$PRIVATE_STORAGE" ]]; then
  echo "ERROR: Direktori lampiran privat tidak ditemukan: $PRIVATE_STORAGE" >&2
  exit 1
fi

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET_DIR="$BACKUP_DIR/$STAMP"
mkdir -p "$TARGET_DIR"

CNF_FILE="$(mktemp)"
trap 'rm -f "$CNF_FILE"' EXIT
cat >"$CNF_FILE" <<EOF
[client]
host=$MYSQL_HOST
port=$MYSQL_PORT
user=$MYSQL_USERNAME
password=$MYSQL_PASSWORD
EOF
chmod 600 "$CNF_FILE"

echo "[1/3] Dump database MySQL ($MYSQL_DATABASE)"
mysqldump --defaults-extra-file="$CNF_FILE" \
  --single-transaction --routines --triggers --quick \
  "$MYSQL_DATABASE" | gzip -9 >"$TARGET_DIR/database.sql.gz"

echo "[2/3] Arsip lampiran privat ($PRIVATE_STORAGE)"
tar -czf "$TARGET_DIR/private_attachments.tar.gz" -C "$APP_DIR/storage/app" private

echo "[3/3] Membuat checksum SHA-256 dan menerapkan retensi ${RETENTION_DAYS} hari"
(cd "$TARGET_DIR" && sha256sum database.sql.gz private_attachments.tar.gz >SHA256SUMS)
chmod 600 "$TARGET_DIR/database.sql.gz" "$TARGET_DIR/private_attachments.tar.gz" "$TARGET_DIR/SHA256SUMS"

find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -mtime +"$RETENTION_DAYS" -exec rm -rf {} +

echo "OK: Backup tersimpan di $TARGET_DIR"
