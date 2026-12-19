#!/bin/sh
set -eu

# Respaldo diario cifrado hacia almacenamiento externo gratuito (Cloudflare R2 / Google Drive)
# Cumple RNF-016 (RPO <= 24h, retención 30 días) y MQ-17

TIMESTAMP=$(date -u +"%Y%m%d-%H%M%S")
WORK_DIR="/tmp/backup-${TIMESTAMP}"
mkdir -p "${WORK_DIR}"

echo "[backup] Iniciando respaldo ${TIMESTAMP}..."
PGPASSWORD="${POSTGRES_SUPER_PASSWORD}" pg_dump \
  -h postgres \
  -U postgres \
  -d corporacion_gs \
  --format=custom \
  --no-owner \
  -f "${WORK_DIR}/corporacion_gs.dump"

tar -cf - -C /data uploads 2>/dev/null | zstd -q -o "${WORK_DIR}/uploads.tar.zst" || true

tar -cf - -C "${WORK_DIR}" . | zstd -q | \
  openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_ENCRYPTION_PASSPHRASE \
  -out "${WORK_DIR}/corporacion_gs_${TIMESTAMP}.tar.zst.enc"

rclone copy "${WORK_DIR}/corporacion_gs_${TIMESTAMP}.tar.zst.enc" "${RCLONE_REMOTE}:corporacion-gs-backups/"
rclone delete --min-age 30d "${RCLONE_REMOTE}:corporacion-gs-backups/"

rm -rf "${WORK_DIR}"
echo "[backup] Respaldo ${TIMESTAMP} completado y sincronizado con éxito."
