# Fila, n8n e MCP

## Fila de processamento

`POST /v1/inbox` guarda o arquivo (XML de NF-e ou OFX) e responde `202` na hora. O worker importa e concilia.

- a fila é uma tabela do PostgreSQL; `FOR UPDATE SKIP LOCKED` permite vários workers sem repetir trabalho
- falha passageira volta para a fila com espera de 2, 4 e 8 s; depois da 3ª, fica como `failed`
- arquivo inválido falha na primeira, sem repetir; arquivo repetido não duplica nada
- trabalho preso em `processing` há mais de 5 min é retomado
- o conteúdo do arquivo é apagado depois de processado
- acompanhe em `GET /v1/jobs`

Em desenvolvimento (`docker compose up`) há um serviço `worker`. Na AWS não há processo dedicado: a própria função
processa a fila antes de responder, para não precisar de outro serviço nem de custo.

## n8n

```bash
export LASTRO_API_KEY=lst_...
docker compose --profile n8n up -d
```

Em http://localhost:5678, importe os fluxos de `infra/n8n`:

- `webhook.json`: recebe um arquivo por HTTP e manda para a fila. Testado de ponta a ponta no CI (`infra/n8n/test.sh`).
- `email.json`: lê anexos de uma caixa IMAP. Precisa das credenciais da sua caixa, e **não é testado no CI**.

## MCP

Servidor com três ferramentas só de leitura: `resumo_do_fechamento`, `listar_documentos` e `explicar_documento`.

Gere uma chave em **Configurações > Chaves de API** (a conta de demonstração não gera) e adicione ao
`claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "lastro": {
      "command": "node",
      "args": ["C:/caminho/Lastro-fiscal/apps/mcp/src/index.ts"],
      "env": { "LASTRO_API_KEY": "lst_..." }
    }
  }
}
```

Precisa de Node 24 e `pnpm install` no repositório.
