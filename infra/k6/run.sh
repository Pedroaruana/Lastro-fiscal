#!/usr/bin/env bash
# Sobe a API, o worker e o Grafana, roda o teste de carga e confere se as métricas chegaram.
set -euo pipefail
cd "$(dirname "$0")/../.."

export RATE_LIMIT_MAX=1000000
export OTEL_EXPORTER_OTLP_ENDPOINT=http://lgtm:4318

wait_for() {
  for _ in $(seq 1 60); do curl -sf "$1" >/dev/null && return 0; sleep 3; done
  echo "sem resposta em $1"; docker compose --profile observability logs --tail 60; return 1
}

docker compose --profile observability up -d --build
wait_for http://127.0.0.1:3333/health
wait_for http://127.0.0.1:3000/api/health

API_KEY=$(docker compose run --rm migrate node scripts/seed.ts "Carga" | grep -o 'lst_[a-f0-9]*')
export API_KEY
AUTH="authorization: Bearer $API_KEY"
COMPANY_ID=$(curl -sf -X POST http://127.0.0.1:3333/v1/companies -H "$AUTH" -H 'content-type: application/json' \
  -d '{"name":"Cafe Buriti","cnpj":"12345678000195"}' | grep -o '"id":"[^"]*' | head -1 | cut -d'"' -f4)
export COMPANY_ID
for n in 4471 4472 4473 4474 4475; do
  curl -sf -X POST "http://127.0.0.1:3333/v1/companies/$COMPANY_ID/documents" -H "$AUTH" -H 'content-type: application/xml' \
    --data-binary "@apps/web/public/samples/nfe-$n.xml" >/dev/null
done
curl -sf -X POST "http://127.0.0.1:3333/v1/companies/$COMPANY_ID/statements" -H "$AUTH" -H 'content-type: application/x-ofx' \
  --data-binary @apps/web/public/samples/extrato-novembro.ofx >/dev/null

docker compose run --rm migrate node scripts/bench-reconcile.ts | grep BENCH
docker run --rm -i --network host -e API_KEY -e COMPANY_ID grafana/k6:1.3.0 run --quiet - < infra/k6/load.js
node infra/k6/pipeline.mjs

curl -sf -u admin:admin -H 'content-type: application/json' http://127.0.0.1:3000/api/dashboards/db \
  -d "{\"dashboard\": $(cat infra/grafana/dashboard.json), \"overwrite\": true}" >/dev/null

for _ in $(seq 1 20); do
  COUNT=$(curl -sf 'http://127.0.0.1:9090/api/v1/query?query=sum(http_server_request_duration_seconds_count)' || true)
  JOBS=$(curl -sf 'http://127.0.0.1:9090/api/v1/query?query=sum(lastro_jobs_processed_total)' || true)
  if echo "$COUNT" | grep -q '"value"' && echo "$JOBS" | grep -q '"value"'; then
    echo "OK: métricas da API e do worker chegaram ao Prometheus"
    exit 0
  fi
  sleep 3
done
echo "as métricas não chegaram: $COUNT $JOBS"; docker compose --profile observability logs --tail 80 api worker lgtm; exit 1
