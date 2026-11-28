#!/usr/bin/env bash
# Nightly backup: PostgreSQL dump + local storage. Cron: 15 2 * * * /opt/ysb/deploy/backup.sh >> /var/log/ysb-backup.log 2>&1
set -euo pipefail
source /opt/ysb/.env
DEST=/var/backups/ysb; KEEP_DAYS=${KEEP_DAYS:-30}; TS=$(date +%Y%m%d-%H%M)
mkdir -p "$DEST"
pg_dump --format=custom --no-owner "${DATABASE_URL%\?*}" > "$DEST/db-$TS.dump"
[ -d "${STORAGE_LOCAL_DIR:-}" ] && tar -czf "$DEST/storage-$TS.tgz" -C "$STORAGE_LOCAL_DIR" .
find "$DEST" -type f -mtime +"$KEEP_DAYS" -delete
# Off-site copy (recommended): rclone copy "$DEST" r2:ysb-backups --max-age 25h
echo "$(date -Is) backup ok"
