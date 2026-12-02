#!/usr/bin/env bash
# Publica uma versão nova na VPS (rodar no computador de desenvolvimento, na raiz do projeto, com Git Bash).
# Compila aqui e envia prontos: o backend (jar) e o site (dist). Faz backup do banco antes de trocar.
#   SERVIDOR=root@IP_DA_VPS ./deploy/publicar.sh
set -euo pipefail
SERVIDOR="${SERVIDOR:?Informe o servidor, ex.: SERVIDOR=root@IP_DA_VPS ./deploy/publicar.sh}"
API_URL="${VITE_API_URL:-https://www.digitaltricks.com.br/api}"
cd "$(dirname "$0")/.."
SAIDA=".publicar"
rm -rf "$SAIDA" && mkdir -p "$SAIDA"

echo "==> Backend"
(cd restaurante && ./mvnw -q -B -DskipTests package)
JAR=$(ls restaurante/target/*.jar | grep -v '\.original$' | head -1)
cp "$JAR" "$SAIDA/app.jar"

echo "==> Site (API: $API_URL)"
(cd frontend && VITE_API_URL="$API_URL" npx vite build --outDir "../$SAIDA/dist" --emptyOutDir >/dev/null)

echo "==> Enviando para $SERVIDOR"
scp -q deploy/backup.sh deploy/aguardar-api.sh "$SERVIDOR:/opt/app/geste/"
scp -q "$SAIDA/app.jar" "$SERVIDOR:/opt/app/geste/backend/app.jar.novo"
tar -C "$SAIDA" -czf - dist | ssh "$SERVIDOR" 'rm -rf /opt/app/geste/frontend/dist.novo && mkdir -p /opt/app/geste/frontend/dist.novo && tar -xzf - -C /opt/app/geste/frontend/dist.novo --strip-components=1'

echo "==> Trocando a versão (com backup antes)"
ssh "$SERVIDOR" 'set -e
  bash /opt/app/geste/backup.sh
  cd /opt/app/geste
  mv backend/app.jar.novo backend/app.jar
  rm -rf frontend/dist.anterior && { [ -d frontend/dist ] && mv frontend/dist frontend/dist.anterior || true; } && mv frontend/dist.novo frontend/dist
  chown -R geste:geste /opt/app/geste/backend /opt/app/geste/frontend
  systemctl restart geste-backend
  bash /opt/app/geste/aguardar-api.sh
  systemctl is-active geste-backend'
echo "==> Publicado."
