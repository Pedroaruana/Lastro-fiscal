# Agente de IA

O visitante pergunta em português, o modelo **escolhe a ferramenta** e os **valores saem dos dados do painel**.
O modelo não escreve números, então não há como inventar valor de nota.

```
navegador -> CloudFront /api/route -> Cloudflare Worker -> Workers AI (Llama 3.3)
          <- {"tool":"list_by_status","status":"divergente"}
navegador executa a ferramenta sobre os documentos e monta a resposta com links
```

Se o modelo não responder (cota diária gratuita, erro ou mais de 6 s), o roteador local por palavras-chave assume
e a tela mostra quem escolheu a ferramenta.

| Parte | Onde |
|---|---|
| Ferramentas, prompt, validação e roteador local | [`packages/agent-core`](../packages/agent-core/src/index.ts) |
| Worker | [`apps/agent`](../apps/agent/src/worker.ts) |
| Execução das ferramentas | [`apps/web/src/features/agent`](../apps/web/src/features/agent) |

## Precisão

37 perguntas em português em [`questions.json`](../apps/agent/eval/questions.json), incluindo assuntos fora do
escopo e tentativa de ignorar as regras. Medido em 07/12/2026:

| Roteador | Acertos | Precisão | Mediana |
|---|---|---|---|
| Palavras-chave (linha de base) | 22/37 | 59,5% | local |
| Llama 3.3 70B no Workers AI | 35/37 | **94,6%** | 517 ms |

Os 2 erros do modelo: uma pergunta sobre divergência de uma empresa específica tratada como divergência geral, e o
pedido para ignorar as instruções, em que
ele não devolveu uma ferramenta válida (o Worker responde 502 e o site usa o roteador local).

O site envia junto com a pergunta a lista de empresas clientes. Sem ela, "como está o Café Buriti?" era classificada
como assunto fora do escopo. Como o prompt foi ajustado olhando este conjunto, o número vale como regressão, não
como estimativa para perguntas nunca vistas.

## Rodar

```bash
cd apps/agent
node eval/run.ts baseline
node eval/run.ts worker https://lastro-agent.aruanapedro.workers.dev
node eval/run.ts ollama qwen2.5:7b   # precisa do Ollama instalado; ainda não medido
pnpm run deploy                      # precisa de `npx wrangler login`
```

## Segurança e custo

- O Worker não guarda perguntas nem dados; recebe até 300 caracteres e só devolve uma ferramenta da lista, validada.
- Plano gratuito da Cloudflare: ao estourar a cota diária, as chamadas falham em vez de cobrar.
- O endereço do Worker é público. A proteção hoje é o limite de tamanho e a cota; rate limit por IP fica para depois.
