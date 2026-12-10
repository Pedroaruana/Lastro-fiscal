# Operação: monitoramento, carga e Kubernetes

## Monitoramento

```bash
OTEL_EXPORTER_OTLP_ENDPOINT=http://lgtm:4318 docker compose --profile observability up -d
```

Grafana em http://localhost:3000 (admin/admin). Importe `infra/grafana/dashboard.json`: requisições por segundo,
p95 por rota, erros 5xx e arquivos processados pela fila.

A API e o worker emitem métricas e traces com OpenTelemetry. O atributo é o padrão da rota (`/v1/documents/:id`),
nunca a URL com ids. Na AWS o monitoramento fica desligado: os logs vão para o CloudWatch.

## Teste de carga

`bash infra/k6/run.sh` sobe tudo, roda o k6, mede a fila e confere se as métricas chegaram ao Prometheus.

| Medição (10/12/2026, runner do GitHub) | Resultado |
|---|---|
| 20 usuários simultâneos, leitura e conciliação | 62.357 requisições, 1.134 req/s, p95 47 ms, mediana 12 ms, 0 erros |
| Fila e worker, 200 notas | aceitas em 0,4 s, processadas em 2,4 s (12 ms por nota) |
| Gravar a conciliação de 1.000 notas | 330 ms (um `UPDATE` por nota) para 56 ms (um `UPDATE` só), 83% menos |

O teste de carga usa uma base pequena (5 notas e 1 extrato): mede o custo da API, não o de um banco cheio.
Os números mudam de máquina para máquina. A comparação antes e depois roda sempre no mesmo job.

## Kubernetes

Chart em `infra/helm/lastro`: duas réplicas da API com sondas, HPA e PodDisruptionBudget, worker separado, migração
em initContainer, contêineres sem root e com sistema de arquivos somente leitura.

```bash
bash infra/k8s/test.sh   # precisa de Docker, kind, kubectl e helm
```

O CI roda esse script num cluster kind. O HPA precisa do metrics-server, que o teste não instala.
`infra/argocd/application.yaml` faz o ArgoCD seguir a `main` e **não é testado no CI**.
Nada disso roda na AWS: um cluster gerenciado custa por hora.
