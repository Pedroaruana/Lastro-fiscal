# API

Fastify e PostgreSQL 17, com o mesmo motor de conciliação que roda no navegador (`packages/engine`).

## Subir

```bash
docker compose up -d --build
docker compose run --rm -e MIGRATION_DATABASE_URL=postgres://postgres:postgres@db:5432/lastro migrate node scripts/seed.ts "Meu escritório"
```

O segundo comando imprime a chave de API uma única vez. Documentação interativa em http://localhost:3333/docs.

## Rotas

Todas as rotas `/v1` exigem `Authorization: Bearer <chave>`.

| Rota | O que faz |
|---|---|
| `GET /v1/companies`, `POST /v1/companies` | empresas do escritório, com validação de CNPJ |
| `POST /v1/companies/:id/documents` | recebe o XML de uma NF-e (`application/xml`) |
| `POST /v1/companies/:id/statements` | importa um extrato OFX (`application/x-ofx`), sem duplicar lançamentos |
| `POST /v1/companies/:id/reconcile` | concilia as notas da empresa com o extrato |
| `GET /v1/documents` | filtros `status`, `company_id` e `limit` |
| `GET /v1/audit` | últimos 100 eventos |

## Isolamento por escritório

O isolamento é feito pelo banco, não só pela aplicação:

- a API conecta como `lastro_app`, sem superusuário e sem `BYPASSRLS`
- todas as tabelas têm Row-Level Security; o escritório é fixado por transação com `set_config(..., true)`
- sem esse contexto, uma consulta não devolve nenhuma linha, mesmo que o código esqueça um `where`
- chaves estrangeiras compostas `(office_id, company_id)`, porque a checagem de FK ignora RLS
- a auditoria só aceita inclusão: a aplicação não tem permissão de `update` nem `delete`
- a chave de API é guardada só como hash SHA-256

`apps/api/test/api.test.ts` prova cada item contra um PostgreSQL real, no CI.

## Outras proteções

Limite de 1 MB por requisição, 300 requisições por minuto, XML com `DOCTYPE` recusado, consultas sempre
parametrizadas, cabeçalho de autorização fora dos logs e erros internos sem detalhes na resposta.

As senhas `postgres` e `lastro_app` do `docker-compose.yml` são só para desenvolvimento local.

## Autenticação

Senha com `scrypt`, sessão em cookie `HttpOnly`, `Secure` e `SameSite=Strict` guardada no banco como hash, 2FA TOTP com
códigos de recuperação de uso único, e limite de 10 tentativas por minuto. Integrações usam chave de API.

## Publicação na AWS

Publicada em Lambda atrás do CloudFront em `/v1/*` (https://d3f2v11kh1v87k.cloudfront.net/v1/me), com o banco no Neon
(São Paulo, plano gratuito). O endereço direto da função recusa quem não vem pelo CloudFront. O código é atualizado pelo
workflow de deploy a cada merge na `main`; as migrações são rodadas à mão (`pnpm --filter @lastro/api migrate`).

Para recriar a infraestrutura do zero, com a sessão da AWS ativa:

```bash
pnpm --filter @lastro/api build:lambda
cd infra/terraform/web
terraform init -backend-config="path=<pasta fora do repositório>/web.tfstate"
TF_VAR_database_url=... TF_VAR_origin_secret=... terraform apply
```

Depois, crie a variável `API_FUNCTION_NAME` no GitHub com o output `api_function_name`.
