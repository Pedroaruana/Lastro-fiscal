# Como contribuir com o Lastro

Obrigado por querer ajudar. Este guia explica como rodar o projeto, como nomear branches e commits e o que um pull request precisa ter para entrar na `main`.

## Rodando localmente

Requisitos: Node 24 e pnpm 11.

```bash
pnpm install
pnpm dev            # app web em http://localhost:5173
```

Comandos que o CI também roda:

```bash
pnpm --filter @lastro/web format:check
pnpm --filter @lastro/web lint
pnpm --filter @lastro/web typecheck
pnpm --filter @lastro/web test        # unitários (Vitest)
pnpm --filter @lastro/web test:e2e    # E2E e acessibilidade (Playwright + axe)
pnpm --filter @lastro/web lighthouse  # performance, acessibilidade e SEO
```

## Fluxo de trabalho

A `main` é protegida: ninguém faz push direto, nem quem administra o repositório.

1. Atualize a `main` local: `git switch main && git pull --ff-only`
2. Crie uma branch a partir dela, com o mesmo tipo do commit:
   - `feat/motor-conciliacao`
   - `fix/cnpj-com-zero-a-esquerda`
   - `docs/guia-de-contribuicao`
3. Faça **um commit por pull request**, focado em uma única mudança.
4. Abra o PR para a `main` e preencha o template inteiro.
5. O merge é feito com **Rebase and merge** ou **Squash and merge**. O histórico da `main` é linear.

## Mensagens de commit

Seguimos [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/). Formato:

```
tipo(escopo opcional): resumo curto em minúsculas

- o que entrou
- por que entrou
```

| Tipo | Quando usar | Exemplo |
|---|---|---|
| `feat` | nova funcionalidade | `feat(app): tela de empresas clientes` |
| `fix` | correção de bug | `fix(demo): aceitar OFX com vírgula decimal` |
| `perf` | melhoria de desempenho | `perf(web): carregar rotas sob demanda` |
| `refactor` | mudança interna sem alterar comportamento | `refactor(lib): extrair validação de CNPJ` |
| `test` | testes novos ou ajustados | `test(e2e): fluxo de 2FA` |
| `docs` | documentação | `docs: readme com métricas` |
| `ci` | pipeline e automações | `ci: rodar lighthouse no pull request` |
| `chore` | manutenção, dependências, configs | `chore: atualizar vite` |

Regras:

- resumo com até 72 caracteres, sem ponto final
- corpo com 2 a 4 linhas explicando o que e o porquê
- mudança que quebra compatibilidade leva `!` no tipo (`feat!:`) e um `BREAKING CHANGE:` no corpo

## Padrões de código

- TypeScript estrito. `any` é proibido; prefira tipos inferidos ou `unknown` com validação.
- Arrow functions e `import type` para imports só de tipo (o ESLint cobra).
- Sem ponto e vírgula, aspas simples, largura de 140 colunas (o Prettier cuida disso).
- Não remova validação nem tratamento de erro para encurtar código.
- Lógica de domínio (parser, conciliação, CNPJ, TOTP) fica fora dos componentes, em `features/` ou `lib/`, com teste unitário.

## O que todo PR precisa ter

- Testes cobrindo a mudança. Bug corrigido vem com teste que falhava antes.
- Zero violações de acessibilidade (WCAG 2.1 AA) nas telas tocadas. O E2E roda o axe automaticamente.
- Prints no PR quando a interface muda.
- Métricas com antes e depois quando a mudança promete ganho de desempenho, com o comando usado para medir. Números entram em `docs/benchmarks`, nunca inventados.

## Dados e LGPD

- **Nunca** use documentos, extratos, CNPJs ou CPFs reais de clientes em exemplos, testes ou prints.
- Use os arquivos de `apps/web/public/samples` ou dados gerados por `features/bench/synthetic.ts`.
- Não registre dados pessoais em logs. CPF e CNPJ aparecem mascarados.

## Segurança

Encontrou uma vulnerabilidade? Não abra issue pública. Siga o [SECURITY.md](./SECURITY.md).
