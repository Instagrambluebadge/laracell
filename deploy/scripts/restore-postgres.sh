#!/usr/bin/env bash
# ==============================================================================
# LARACELL Encrypted PostgreSQL Restore & Verification Script
# Usage: ./restore-postgres.sh /var/backups/laracell/laracell_YYYYMMDDTHHMMSSZ.sql.gz.enc
# ==============================================================================
set -euo pipefail

BACKUP_FILE="${1:-}"
if [ -z "$BACKUP_FILE" ] || [ ! -f "$BACKUP_FILE" ]; then
  echo "Usage: $0 <path-to-laracell_*.sql.gz.enc>" >&2
  exit 1
fi

if [ -f /var/www/laracell/.env ]; then
  set -a
  # shellcheck disable=SC1091
  source /var/www/laracell/.env
  set +a
fi

: "${DATABASE_URL:?DATABASE_URL must be set}"
: "${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY must be set}"

if [ -f "${BACKUP_FILE}.sha256" ]; then
  echo "[RESTORE] Verifying SHA-256 checksum..."
  sha256sum -c "${BACKUP_FILE}.sha256"
else
  echo "[RESTORE WARN] No .sha256 checksum file found alongside backup." >&2
fi

echo "[RESTORE] Decrypting and restoring into DATABASE_URL..."
openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -pass env:BACKUP_ENCRYPTION_KEY -in "$BACKUP_FILE" \
  | gunzip \
  | psql "$DATABASE_URL" --set ON_ERROR_STOP=on

echo "[RESTORE] Verifying critical tables..."
psql "$DATABASE_URL" -c "\dt" -c "SELECT 'users' AS tbl, COUNT(*) FROM users UNION ALL SELECT 'wallets', COUNT(*) FROM wallets UNION ALL SELECT 'wallet_ledger_entries', COUNT(*) FROM wallet_ledger_entries UNION ALL SELECT 'admin_audit_logs', COUNT(*) FROM admin_audit_logs;"

echo "[RESTORE OK] Restore completed and verified."
