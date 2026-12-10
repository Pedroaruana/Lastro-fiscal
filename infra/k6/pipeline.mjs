// Mede o caminho assíncrono: envia N notas diferentes para a fila e espera o worker terminar todas.
import { readFileSync } from 'node:fs'

const base = process.env.BASE_URL ?? 'http://127.0.0.1:3333'
const auth = { authorization: `Bearer ${process.env.API_KEY}` }
const N = Number(process.env.DOCS ?? 200)
const sample = readFileSync(new URL('../../apps/web/public/samples/nfe-4471.xml', import.meta.url), 'utf8')

const nfe = i => sample.replace(/Id="[^"]+"/, `Id="NFe-carga-${i}"`).replace(/<nNF>\d+<\/nNF>/, `<nNF>${20000 + i}</nNF>`)

const jobs = async () => (await fetch(`${base}/v1/jobs`, { headers: auth })).json()

const start = performance.now()
for (let i = 0; i < N; i += 20) {
  await Promise.all(
    Array.from({ length: Math.min(20, N - i) }, async (_, k) => {
      const res = await fetch(`${base}/v1/inbox`, { method: 'POST', headers: { ...auth, 'content-type': 'application/xml' }, body: nfe(i + k) })
      if (res.status !== 202) throw new Error(`envio respondeu ${res.status}`)
    })
  )
}
const accepted = performance.now() - start

for (let attempt = 0; attempt < 600; attempt++) {
  const pending = (await jobs()).filter(j => j.status === 'queued' || j.status === 'processing')
  if (!pending.length) break
  await new Promise(r => setTimeout(r, 500))
}
const failed = (await jobs()).filter(j => j.status === 'failed')
if (failed.length) throw new Error(`${failed.length} trabalhos falharam: ${failed[0].result}`)

const total = performance.now() - start
console.log(`PIPELINE ${JSON.stringify({ documents: N, acceptedS: +(accepted / 1000).toFixed(1), totalS: +(total / 1000).toFixed(1), msPerDocument: Math.round(total / N) })}`)
