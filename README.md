# Lastro: SaaS de conciliação fiscal com IA

Plataforma para escritórios de contabilidade: lê NF-e e extratos, liga cada nota ao pagamento e mostra só o que não
bateu, com a explicação.

[![ci](https://github.com/Pedroaruana/Lastro-fiscal/actions/workflows/ci.yml/badge.svg)](https://github.com/Pedroaruana/Lastro-fiscal/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white&labelColor=555)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white&labelColor=555)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white&labelColor=555)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white&labelColor=555)
![Node.js](https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs&logoColor=white&labelColor=555)
![Fastify](https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white&labelColor=555)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white&labelColor=555)
![Vitest](https://img.shields.io/badge/Vitest-71_testes-6E9F18?logo=vitest&logoColor=white&labelColor=555)
![Playwright](https://img.shields.io/badge/Playwright-43_testes-2EAD33?labelColor=555)
![Terraform](https://img.shields.io/badge/Terraform-AWS-844FBA?logo=terraform&logoColor=white&labelColor=555)
![Deploy](https://img.shields.io/badge/Deploy-CloudFront_%2B_Lambda-FF9900?labelColor=555)
![Licença](https://img.shields.io/badge/licen%C3%A7a-MIT-green?labelColor=555)

**No ar:** <https://d3f2v11kh1v87k.cloudfront.net> (em **Entrar**, use "Entrar com a conta de demonstração")

![Página inicial](./docs/screenshots/01-landing.jpg)

## O problema

Escritórios recebem centenas de notas e boletos por e-mail e conferem um por um contra o extrato bancário. É lento,
repetitivo, e o erro só aparece no fechamento.

## O que o Lastro faz

- **Concilia sozinho** XML de NF-e com extrato OFX, por valor, data e nome da contraparte
- **Explica cada divergência** (tarifa, desconto, pagamento que não chegou) e deixa a decisão para uma pessoa
- **Responde perguntas** em português com um agente de IA que escolhe a consulta; os valores vêm sempre dos dados
- **Recebe arquivos por fila**, com n8n, e expõe os dados a assistentes por um servidor MCP
- **Registra tudo** numa trilha de auditoria que só aceita inclusão

## Números medidos

| O que | Resultado | Como foi medido |
|---|---|---|
| Gravar a conciliação de 1.000 notas | de 330 ms para **56 ms** (-83%) | um `UPDATE` por nota contra um `UPDATE` só, no CI |
| API sob carga | **1.134 req/s**, p95 **47 ms**, 0 erros | k6, 20 usuários, base pequena, runner do GitHub |
| Fila e worker | **12 ms** por nota | lote de 200 notas |
| Precisão e recall da conciliação | **99,57%** | lote sintético de 1.000 notas, com limite mínimo no CI |
| Agente de IA escolhendo a ferramenta | **94,6%** contra 59,5% por palavras-chave | 37 perguntas em português |
| JavaScript inicial do login | **-18,4%** | carregamento por rota |
| Lighthouse (desktop) | 97 a 99 desempenho, 99 a 100 acessibilidade | 3 execuções por página |

Os scripts e os resultados estão em [`docs/benchmarks`](./docs/benchmarks/README.md). A precisão do agente vale como
teste de regressão: o prompt foi ajustado olhando o mesmo conjunto de perguntas.

## Telas

| Demo no navegador | Painel do mês |
|---|---|
| ![Demo](./docs/screenshots/02-demo.jpg) | ![Painel](./docs/screenshots/05-painel.jpg) |

| Conciliação assistida | Empresa cliente |
|---|---|
| ![Conciliação](./docs/screenshots/06-conciliacao.jpg) | ![Empresa](./docs/screenshots/07-empresa.jpg) |

| Login | Verificação em duas etapas |
|---|---|
| ![Login](./docs/screenshots/04-login.jpg) | ![2FA](./docs/screenshots/08-conta-2fa.jpg) |

## Fluxo de usuário

```mermaid
flowchart TD
  A[Chega no site] --> B{Quer testar sem cadastro?}
  B -->|sim| C[Demo na página inicial<br/>ou conta de demonstração]
  B -->|não| D[Cria a conta e informa o escritório]
  D --> E[Cadastra as empresas clientes]
  E --> F[Notas e extratos chegam<br/>por upload, n8n ou API]
  C --> G[Painel do mês]
  F --> G
  G --> H{Tem divergência ou pendência?}
  H -->|não| I[Mês fechado]
  H -->|sim| J[Lê a explicação ou pergunta ao agente]
  J --> K[Aprova ou rejeita]
  K --> L[Fica registrado na auditoria]
  L --> H
```

## Fluxo de dados

```mermaid
sequenceDiagram
  participant O as Origem (n8n ou upload)
  participant A as API
  participant D as PostgreSQL
  participant M as Motor de conciliação
  participant P as Painel

  O->>A: XML da NF-e ou extrato OFX
  A->>A: valida chave, tamanho e formato
  A->>D: grava na fila e responde 202
  A->>D: reserva o trabalho com SKIP LOCKED
  A->>D: salva a nota ou os lançamentos
  A->>M: notas abertas e lançamentos da empresa
  M-->>A: par, status e motivo de cada nota
  A->>D: um único UPDATE com o resultado
  A->>D: registra na auditoria
  P->>A: consulta com a sessão do usuário
  A->>D: define o escritório da transação (RLS)
  D-->>P: só os dados daquele escritório
```

## Arquitetura

```mermaid
flowchart LR
  U[Navegador] --> CF[CloudFront]
  CF -->|site| S3[(S3)]
  CF -->|/v1| API[API em Lambda<br/>Fastify]
  CF -->|/api| AG[Cloudflare Worker<br/>Workers AI]
  API --> DB[(PostgreSQL no Neon<br/>Row-Level Security)]
  N8N[n8n] -->|/v1/inbox| API
  MCP[Servidor MCP] --> CF
  W[Worker] --> DB
```

O `Worker` dedicado, o n8n e o monitoramento rodam em Docker (local e CI). Na AWS, a própria função processa a fila.

| Parte | Tecnologia |
|---|---|
| Front | React 19, TypeScript, Vite, Tailwind CSS 4, React Router |
| API | Node.js 24, Fastify, OpenAPI, PostgreSQL 17 |
| IA | Cloudflare Workers AI (Llama 3.3), servidor MCP |
| Infra | AWS (S3, CloudFront, Lambda, IAM com OIDC), Terraform, Docker, Helm, ArgoCD |
| Qualidade | Vitest, Playwright, axe, Lighthouse CI, k6, GitHub Actions |
| Observabilidade | OpenTelemetry, Prometheus, Grafana |

## Decisões técnicas

**Conciliei sem IA primeiro.** Valor, data e nome resolvem a maior parte dos casos, com um resultado que eu consigo
explicar e testar. Deixei o modelo só para entender perguntas: ele escolhe a consulta e nunca escreve valores, então
não tem como inventar o número de uma nota.

**Coloquei o isolamento no banco.** Vazar dados entre escritórios é o pior erro possível aqui. Usei Row-Level Security
com o escritório fixado por transação: se eu esquecer um `where` em alguma consulta, o PostgreSQL não devolve nada.

**Fiz a fila no próprio PostgreSQL.** Com `FOR UPDATE SKIP LOCKED` tenho vários workers sem trabalho repetido, e não
preciso operar mais um serviço para o volume de um escritório.

**Escrevi um motor só.** O mesmo código de `packages/engine` roda na demo do navegador e na API, então a demo não é
uma encenação.

**Fiz o deploy sem guardar chave.** O GitHub Actions assume um papel na AWS por OIDC, e só a branch `main` consegue.

**Fiquei no custo zero.** Escolhi Lambda, S3 e CloudFront na AWS, PostgreSQL no Neon e o modelo no Workers AI. Por isso
Kubernetes e monitoramento rodam no CI e na máquina local, não na nuvem.

## Dificuldades que enfrentei

**O CI reprovou a performance.** Na minha máquina a tela de login tinha nota 97 no Lighthouse; no runner, caiu para 70.
A floresta em canvas redesenhava tudo a 60 quadros por segundo e havia desfoque por cima dela. Passei a desenhar cada
camada uma única vez, baixei para 30 quadros e tirei o desfoque.

**Descobri que chave estrangeira ignora o RLS.** Um escritório conseguiria apontar um lançamento para a empresa de
outro. Resolvi com chaves compostas que levam o `office_id`, e escrevi um teste que tenta fazer isso direto no banco.

**O CloudFront engolia os erros da API.** A regra que fazia as rotas do site funcionarem trocava qualquer 404 pela
página inicial, inclusive os da API. Troquei por uma função do CloudFront que vale só para o site.

## Como rodar

Requisitos: Node 24 e pnpm 11. Docker para a API.

```bash
pnpm install
pnpm dev                       # site em http://localhost:5173, com dados de demonstração
docker compose up -d --build   # API em http://localhost:3333/docs, com banco e worker
```

```bash
pnpm test                      # testes unitários
pnpm --filter @lastro/web test:e2e
bash infra/k6/run.sh           # carga e métricas
bash infra/k8s/test.sh         # chart num cluster kind
```

## Estrutura

```
apps/web       site e painel
apps/api       API, migrações, worker e função da AWS
apps/agent     agente de IA e avaliação
apps/mcp       servidor MCP
packages       motor de conciliação e ferramentas do agente
infra          Terraform, Helm, ArgoCD, n8n, k6 e Grafana
docs           guias e benchmarks
```

Guias: [API](./docs/api.md), [integrações](./docs/integracoes.md), [agente](./docs/agente.md),
[operação](./docs/operacao.md) e [deploy](./docs/deploy.md).

## Limites conhecidos

- Os dados de demonstração são fictícios, e a conta de demonstração é compartilhada entre visitantes.
- No cadastro, só o nome e o CNPJ do escritório são salvos; equipe, e-mail e bancos são uma prévia.
- O CNPJ é aceito sem conferir os dígitos verificadores, para facilitar o teste.
- Entrada por e-mail no n8n, ArgoCD e a opção com Ollama estão escritos, mas não foram testados.
- Kubernetes e monitoramento não rodam na AWS, por custo.
- Os textos legais do site são um modelo e precisam de revisão jurídica.

## Segurança e contribuição

Relato de vulnerabilidades em [SECURITY.md](./SECURITY.md). Fluxo de trabalho em [CONTRIBUTING.md](./CONTRIBUTING.md):
um commit por pull request, Conventional Commits e CI obrigatório.

## Licença

[MIT](./LICENSE). Feito por [Pedroaruana](https://github.com/Pedroaruana).
