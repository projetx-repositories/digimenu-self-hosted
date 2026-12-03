#!/bin/bash
set -euo pipefail

BACKUP_ROOT="/backups"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
INTERVAL_SECONDS="${BACKUP_INTERVAL_SECONDS:-86400}"

mkdir -p "${BACKUP_ROOT}"

echo "[digimenu-backup] Automated backup daemon started (interval=${INTERVAL_SECONDS}s, retention=${RETENTION_DAYS}d)."

while true; do
  TIMESTAMP="$(date -u +%Y%m%d-%H%M%SZ)"
  TARGET_DIR="${BACKUP_ROOT}/backup-${TIMESTAMP}"
  mkdir -p "${TARGET_DIR}"

  echo "[digimenu-backup] Starting snapshot ${TIMESTAMP}..."
  pg_dump -Fc --no-owner --no-acl \
    --schema=public \
    --schema=auth \
    --schema=storage \
    --schema=supabase_migrations \
    -f "${TARGET_DIR}/postgres.dump"

  if [ -d "/var/lib/storage" ]; then
    tar -czf "${TARGET_DIR}/storage-objects.tar.gz" -C /var/lib/storage .
  fi

  sha256sum "${TARGET_DIR}"/* > "${TARGET_DIR}/SHA256SUMS"
  echo "[digimenu-backup] Snapshot ${TIMESTAMP} completed."

  find "${BACKUP_ROOT}" -maxdepth 1 -type d -name "backup-*" -mtime +"${RETENTION_DAYS}" -exec rm -rf {} + || true

  sleep "${INTERVAL_SECONDS}"
done
