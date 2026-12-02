#!/usr/bin/env bash
# Backup diário do banco do Geste (PostgreSQL local). Fica em /opt/app/geste/backup.sh, cron do root:
#   30 3 * * * /opt/app/geste/backup.sh >> /var/log/geste-backup.log 2>&1
# Guarda 14 dias em /opt/geste-backups. Para restaurar um arquivo:
#   gunzip -c ARQUIVO.sql.gz | sudo -u postgres psql -d geste
set -euo pipefail
umask 077
DESTINO="${BACKUP_DIR:-/opt/geste-backups}"
mkdir -p "$DESTINO" && chmod 700 "$DESTINO"
TEMPORARIO=$(mktemp "$DESTINO/.geste-$(date +%Y%m%d-%H%M%S)-XXXXXX.sql.gz")
trap 'rm -f -- "$TEMPORARIO"' EXIT
sudo -u postgres pg_dump --no-owner geste | gzip > "$TEMPORARIO"
gzip -t "$TEMPORARIO"
BYTES=$(gzip -cd "$TEMPORARIO" | wc -c)
if [ "$BYTES" -eq 0 ]; then echo 'Backup vazio; arquivo descartado.' >&2; exit 1; fi
ARQUIVO="$DESTINO/$(basename "$TEMPORARIO" | cut -c2-)"
mv -- "$TEMPORARIO" "$ARQUIVO"
find "$DESTINO" -name 'geste-*.sql.gz' -mtime +14 -delete
echo "$(date -Iseconds) backup ok: $ARQUIVO ($(du -h "$ARQUIVO" | cut -f1))"
