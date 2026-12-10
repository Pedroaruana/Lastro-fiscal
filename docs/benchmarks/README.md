# Benchmarks

Todo número que aparece no site ou no currículo sai daqui, medido por script versionado.

| Medição | Como rodar | Resultado |
|---|---|---|
| JS inicial por rota | `pnpm --filter @lastro/web build && pnpm --filter @lastro/web bundle:report` | [bundle.md](./bundle.md), [bundle.json](./bundle.json) |
| Lighthouse (desktop, mediana de 3) | `pnpm --filter @lastro/web build && pnpm --filter @lastro/web lighthouse` | [lighthouse.json](./lighthouse.json) |
| Acessibilidade WCAG 2.1 AA | `pnpm --filter @lastro/web test:e2e` (axe em todas as páginas públicas, desktop e mobile) | 0 violações |

| Precisão e recall do motor de conciliação | `pnpm --filter @lastro/web test` (`synthetic.test.ts`, gate de 98% / 95%) | ver abaixo |
| Tempo do motor no navegador | seção final da landing (Web Worker, mediana de 5 execuções) | ao vivo, na máquina de quem visita |

## Resultados de 30/11/2026

**Motor de conciliação, lote sintético de 1.000 notas x 1.000 lançamentos (semente fixa):**
precisão 99,57% e recall 99,57% (933 vínculos corretos de 937 pares reais; 4 vínculos trocados entre
notas de mesmo parceiro e valor próximo). Tempo: cerca de 100 ms no navegador, rodando em Web Worker
sem bloquear a interface. O teste falha se a precisão cair abaixo de 98% ou o recall abaixo de 95%.

**Code splitting por rota:** JS inicial da tela de login caiu de 135,2 kB para 110,3 kB gzip (-18,4%).
A landing caiu de 135,2 kB para 119,8 kB (-11,4%). Detalhes em [bundle.md](./bundle.md).

**Lighthouse (desktop, mediana de 3 execuções):**

| Página | Performance | Acessibilidade | Boas práticas | SEO | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|
| `/` | 99 | 99 | 100 | 100 | 647 ms | 0 ms | 0,014 |
| `/entrar` | 97 | 100 | 100 | 100 | 629 ms | 0 ms | 0,092 |
| `/legal` | 97 | 100 | 100 | 100 | 639 ms | 0 ms | 0,104 |

O CI falha se qualquer página cair abaixo de 90 em performance ou 95 nas outras categorias.

**Próximo ponto de atenção:** CLS de `/legal` está em 0,104, logo acima do limite "bom" de 0,1.
A causa provável é a troca das fontes web; dá para resolver com `preload` e `size-adjust`.

## Carga, fila e otimização (10/12/2026)

Ver [load.json](./load.json) e [operação](../operacao.md). Gravar a conciliação de 1.000 notas caiu de 330 ms para 56 ms
(-83%) ao trocar um `UPDATE` por nota por um único `UPDATE` com `unnest`.
