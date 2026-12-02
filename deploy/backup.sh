#!/usr/bin/env sh
# Backup diário do banco do Geste (PostgreSQL local). Fica em /opt/app/geste/backup.sh, cron do root:
#   30 3 * * * /opt/app/geste/backup.sh >> /var/log/geste-backup.log 2>&1
# Guarda 14 dias em /opt/geste-backups. Para restaurar um arquivo:
#   gunzip -c ARQUIVO.sql.gz | sudo -u postgres psql -d geste
set -eu
DESTINO=/opt/geste-backups
mkdir -p "$DESTINO" && chmod 700 "$DESTINO"
ARQUIVO="$DESTINO/geste-$(date +%Y%m%d-%H%M%S).sql.gz"
sudo -u postgres pg_dump --no-owner geste | gzip > "$ARQUIVO"
find "$DESTINO" -name 'geste-*.sql.gz' -mtime +14 -delete
echo "$(date -Iseconds) backup ok: $ARQUIVO ($(du -h "$ARQUIVO" | cut -f1))"
