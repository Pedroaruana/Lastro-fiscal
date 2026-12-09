#!/usr/bin/env bash
# Prova o caminho inteiro: webhook do n8n -> API -> fila -> worker -> conciliação.
set -euo pipefail
cd "$(dirname "$0")/../.."

wait_for() {
  for _ in $(seq 1 60); do curl -sf "$1" >/dev/null && return 0; sleep 3; done
  echo "sem resposta em $1"; docker compose --profile n8n logs --tail 80; return 1
}

docker compose up -d --build
wait_for http://127.0.0.1:3333/health

LASTRO_API_KEY=$(docker compose run --rm migrate node scripts/seed.ts "CI" | grep -o 'lst_[a-f0-9]*')
export LASTRO_API_KEY
AUTH="authorization: Bearer $LASTRO_API_KEY"
curl -sf -X POST http://127.0.0.1:3333/v1/companies -H "$AUTH" -H 'content-type: application/json' \
  -d '{"name":"Cafe Buriti","cnpj":"12345678000195"}' >/dev/null

docker compose --profile n8n up -d n8n
wait_for http://127.0.0.1:5678/healthz
docker compose exec -T n8n n8n import:workflow --separate --input=/workflows
docker compose exec -T n8n n8n update:workflow --id=lastroWebhook01 --active=true
docker compose --profile n8n restart n8n
wait_for http://127.0.0.1:5678/healthz
sleep 10

curl -sf -X POST http://127.0.0.1:5678/webhook/lastro-nota -H 'content-type: application/xml' \
  --data-binary @apps/web/public/samples/nfe-4471.xml
echo

for _ in $(seq 1 30); do
  if curl -sf http://127.0.0.1:3333/v1/jobs -H "$AUTH" | grep -q '"status":"done"'; then
    echo "OK: nota recebida pelo n8n foi processada pelo worker"
    exit 0
  fi
  sleep 2
done
echo "a nota não foi processada"; docker compose --profile n8n logs --tail 80; exit 1
