# Política de segurança

O Lastro lida com documentos fiscais e extratos bancários. Levamos relatos de segurança a sério.

## Como reportar

**Não abra issue pública** para vulnerabilidades.

Use o reporte privado do GitHub: aba **Security**, botão **Report a vulnerability**, ou direto em
<https://github.com/Pedroaruana/Lastro-fiscal/security/advisories/new>.

Inclua, se possível:

- o que é afetado (rota, componente, versão ou commit)
- passos para reproduzir
- impacto esperado (vazamento de dados, acesso entre escritórios, execução de código)

## Prazos

| Etapa | Prazo |
|---|---|
| Confirmação de recebimento | até 3 dias úteis |
| Avaliação inicial e severidade | até 7 dias úteis |
| Correção de severidade alta ou crítica | até 30 dias |

Quem reportar de forma responsável recebe crédito no changelog, se quiser.

## Escopo

Dentro do escopo: o código deste repositório, incluindo app web, API, workers, servidor MCP e infraestrutura como código.

Fora do escopo: ataques de engenharia social, negação de serviço por volume e vulnerabilidades em dependências já corrigidas upstream sem impacto demonstrado aqui.

## Versões suportadas

Só a versão mais recente da branch `main` recebe correções de segurança.
