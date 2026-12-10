#!/usr/bin/env bash
# Instala o chart num cluster kind e confere que a API responde e o worker fica de pé.
set -euo pipefail
cd "$(dirname "$0")/../.."

kind create cluster --name lastro --wait 90s
docker build -q -t lastro-api:ci -f apps/api/Dockerfile .
kind load docker-image lastro-api:ci --name lastro

kubectl apply -f infra/k8s/postgres-test.yaml
kubectl rollout status deployment/postgres --timeout=180s

kubectl create secret generic lastro-secrets \
  --from-literal=DATABASE_URL=postgres://lastro_app:senha-do-teste@postgres:5432/lastro \
  --from-literal=MIGRATION_DATABASE_URL=postgres://postgres:postgres@postgres:5432/lastro \
  --from-literal=APP_DB_PASSWORD=senha-do-teste

helm lint infra/helm/lastro
if ! helm install lastro infra/helm/lastro --set image.tag=ci --wait --timeout 240s; then
  kubectl get pods; kubectl describe pods -l app=lastro-api | tail -40; kubectl logs -l app=lastro-api --all-containers --tail 40; exit 1
fi
kubectl rollout status deployment/lastro-worker --timeout=120s

kubectl port-forward service/lastro-api 8080:80 >/dev/null &
sleep 5
curl -sf http://127.0.0.1:8080/health
echo
kubectl get pods
echo "OK: chart instalado, API respondendo e worker de pé"
