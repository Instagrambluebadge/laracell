#!/usr/bin/env bash
# ==============================================================================
# LARACELL Automated Encrypted Daily PostgreSQL Backup Script
# - Streams pg_dump -> gzip -> OpenSSL AES-256-CBC (PBKDF2) encryption
# - Writes SHA-256 checksum for integrity verification
# - Rotates old backups per BACKUP_RETENTION_DAYS
# - Optional failure alert webhook (BACKUP_ALERT_WEBHOOK_URL)
# ==============================================================================
set -euo pipefail
umask 077

if [ -f /var/www/laracell/.env ]; then
  set -a
  # shellcheck disable=SC1091
  source /var/www/laracell/.env
  set +a
fi

: "${DATABASE_URL:?DATABASE_URL must be set}"
: "${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY must be set}"

BACKUP_DIR="${BACKUP_DIR:-/var/backups/laracell}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/laracell_${TIMESTAMP}.sql.gz.enc"
CHECKSUM_FILE="${OUT_FILE}.sha256"

mkdir -p "$BACKUP_DIR"

notify_failure() {
  local msg="$1"
  echo "[BACKUP ERROR] ${msg}" >&2
  if [ -n "${BACKUP_ALERT_WEBHOOK_URL:-}" ]; then
    curl -fsS -X POST -H "Content-Type: application/json" \
      -d "{\"text\":\"LARACELL backup FAILED on $(hostname): ${msg}\"}" \
      "$BACKUP_ALERT_WEBHOOK_URL" || true
  fi
}

trap 'notify_failure "Unexpected error on line $LINENO"' ERR

pg_dump --no-owner --no-privileges --clean --if-exists "$DATABASE_URL" \
  | gzip -9 \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 100000 -salt -pass env:BACKUP_ENCRYPTION_KEY \
  -out "$OUT_FILE"

sha256sum "$OUT_FILE" > "$CHECKSUM_FILE"

# Sanity check: ensure encrypted backup is non-empty
if [ ! -s "$OUT_FILE" ]; then
  notify_failure "Backup file ${OUT_FILE} is empty!"
  exit 1
fi

# Retention cleanup
find "$BACKUP_DIR" -type f \( -name 'laracell_*.sql.gz.enc' -o -name 'laracell_*.sql.gz.enc.sha256' \) -mtime +"$RETENTION_DAYS" -delete

echo "[BACKUP OK] Created ${OUT_FILE} ($(du -h "$OUT_FILE" | cut -f1))"
