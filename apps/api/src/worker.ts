import './telemetry.ts'
import { createPool } from './db.ts'
import { processNext } from './queue.ts'

const url = process.env.DATABASE_URL
if (!url) throw new Error('defina DATABASE_URL')

const pool = createPool(url, 4)
const IDLE_MS = 1000
let running = true

const stop = () => {
  running = false
}
process.on('SIGTERM', stop)
process.on('SIGINT', stop)

console.log('worker pronto')
while (running) {
  try {
    if (!(await processNext(pool))) await new Promise(r => setTimeout(r, IDLE_MS))
  } catch (error) {
    // Banco fora do ar: espera e tenta de novo, sem derrubar o processo.
    console.error(error instanceof Error ? error.message : error)
    await new Promise(r => setTimeout(r, 5 * IDLE_MS))
  }
}
await pool.end()
