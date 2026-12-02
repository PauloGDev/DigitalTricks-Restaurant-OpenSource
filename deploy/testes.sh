#!/usr/bin/env bash
# Testes isolados: não acessam PostgreSQL, SSH, serviços ou diretórios de produção.
set -euo pipefail
SCRIPTS=$(cd "$(dirname "$0")" && pwd)
TEMP=$(mktemp -d /tmp/geste-deploy-test.XXXXXX)
case "$TEMP" in /tmp/geste-deploy-test.*) ;; *) exit 1;; esac
trap 'rm -rf -- "$TEMP"' EXIT
mkdir "$TEMP/bin" "$TEMP/backups"
export BACKUP_DIR="$TEMP/backups"
export PATH="$TEMP/bin:$PATH"
cat > "$TEMP/bin/sudo" <<'MOCK'
#!/usr/bin/env bash
if [ "${DUMP_VAZIO:-0}" = 0 ]; then echo '-- SQL do teste'; fi
exit "${DUMP_FALHA:-0}"
MOCK
cat > "$TEMP/bin/curl" <<'MOCK'
#!/usr/bin/env bash
printf '%s' "${HTTP_TESTE:-200}"
exit "${CURL_FALHA:-0}"
MOCK
chmod +x "$TEMP/bin/"*
printf 'backup anterior' > "$BACKUP_DIR/geste-anterior.sql.gz"
touch -t 202001010000 "$BACKUP_DIR/geste-anterior.sql.gz"
if DUMP_FALHA=1 bash "$SCRIPTS/backup.sh" > "$TEMP/log" 2>&1; then echo 'FALHOU: pg_dump ignorado'; exit 1; fi
test -f "$BACKUP_DIR/geste-anterior.sql.gz"
test "$(find "$BACKUP_DIR" -type f | wc -l)" -eq 1
! grep -q 'backup ok' "$TEMP/log"
echo 'OK: falha do pg_dump não publica parcial nem apaga backup anterior'
if DUMP_VAZIO=1 bash "$SCRIPTS/backup.sh" > "$TEMP/log" 2>&1; then echo 'FALHOU: backup vazio'; exit 1; fi
test "$(find "$BACKUP_DIR" -type f | wc -l)" -eq 1
echo 'OK: dump vazio é recusado'
bash "$SCRIPTS/backup.sh" > "$TEMP/log"
test ! -f "$BACKUP_DIR/geste-anterior.sql.gz"
test "$(find "$BACKUP_DIR" -type f | wc -l)" -eq 1
gzip -cd "$BACKUP_DIR/"*.sql.gz | grep -q -- '-- SQL do teste'
grep -q 'backup ok' "$TEMP/log"
echo 'OK: backup válido e retenção somente após sucesso'
export PRONTIDAO_TENTATIVAS=2 PRONTIDAO_INTERVALO=0
for status in 404 500; do
  if HTTP_TESTE=$status bash "$SCRIPTS/aguardar-api.sh" > "$TEMP/log" 2>&1; then echo "FALHOU: HTTP $status aceito"; exit 1; fi
  echo "OK: HTTP $status rejeitado"
done
if CURL_FALHA=7 bash "$SCRIPTS/aguardar-api.sh" > "$TEMP/log" 2>&1; then echo 'FALHOU: erro de conexão aceito'; exit 1; fi
echo 'OK: erro de conexão rejeitado'
HTTP_TESTE=200 bash "$SCRIPTS/aguardar-api.sh"
echo 'OK: HTTP 200 aceito'
