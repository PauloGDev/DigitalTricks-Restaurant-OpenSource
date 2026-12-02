#!/usr/bin/env bash
# Sucesso exige HTTP 200; conexão recusada, 404 e 500 não indicam prontidão.
set -euo pipefail
URL="${1:-http://127.0.0.1:9095/api/clientes/auth/recuperar-senha/disponivel}"
for ((i=1; i<=${PRONTIDAO_TENTATIVAS:-60}; i++)); do
  CODIGO=$(curl --connect-timeout 2 --max-time 3 -s -o /dev/null -w '%{http_code}' "$URL") || CODIGO=000
  if [ "$CODIGO" = 200 ]; then exit 0; fi
  sleep "${PRONTIDAO_INTERVALO:-2}"
done
echo "Backend não ficou pronto (último HTTP: ${CODIGO:-000}). Publicação não confirmada." >&2
exit 1
