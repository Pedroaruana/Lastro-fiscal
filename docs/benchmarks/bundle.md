# Bundle do front: code splitting por rota

Medido com `pnpm --filter @lastro/web bundle:report`, que lê o manifest do Vite e soma o JS
que o navegador baixa para abrir cada rota (entrada + chunk da rota + imports estáticos).
Gzip nível 9, kB = 1000 bytes. Resultado bruto em [bundle.json](./bundle.json).

## Antes x depois (30/11/2026)

| Rota | Antes (raw / gzip) | Depois (raw / gzip) | Redução gzip |
|---|---|---|---|
| `/` landing | 436,5 / 135,2 kB | 371,9 / 119,8 kB | -11,4% |
| `/entrar` | 436,5 / 135,2 kB | 347,6 / 110,3 kB | -18,4% |
| `/app` painel | 436,5 / 135,2 kB | 349,5 / 111,3 kB | -17,7% |
| `/app/conciliacao` | 436,5 / 135,2 kB | 351,3 / 112,7 kB | -16,6% |

Antes: um único chunk com todas as telas. Depois: cada rota é um `lazy()` do React Router;
quem abre a landing não baixa o app logado, e vice-versa.

## O que sobrou na entrada

Pelo sourcemap, a entrada é quase toda `react-dom` e `react-router`. O código do projeto é
cerca de 5% dela. Próximo ganho possível: pré-carregar o chunk da rota no hover dos links e
mover o vendor para um chunk separado com cache longo.
