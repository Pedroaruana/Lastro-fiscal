import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'

const dist = join(import.meta.dirname, '..', 'dist')
const out = join(import.meta.dirname, '..', '..', '..', 'docs', 'benchmarks')
const manifest = JSON.parse(readFileSync(join(dist, '.vite', 'manifest.json'), 'utf8'))

const ROUTES = {
  '/': ['src/pages/marketing/Landing.tsx'],
  '/entrar': ['src/pages/auth/Auth.tsx'],
  '/app': ['src/pages/app/AppLayout.tsx', 'src/pages/app/Dashboard.tsx'],
  '/app/conciliacao': ['src/pages/app/AppLayout.tsx', 'src/pages/app/Reconcile.tsx']
}

const size = file => {
  const buf = readFileSync(join(dist, file))
  return { raw: buf.length, gzip: gzipSync(buf, { level: 9 }).length }
}

const collect = (key, seen) => {
  const chunk = manifest[key]
  if (!chunk || seen.has(chunk.file)) return
  seen.add(chunk.file)
  for (const imp of chunk.imports ?? []) collect(imp, seen)
}

const entry = Object.keys(manifest).find(k => manifest[k].isEntry)
const kb = n => Math.round((n / 1000) * 10) / 10

const rows = Object.entries(ROUTES).map(([route, sources]) => {
  const files = new Set()
  collect(entry, files)
  for (const s of sources) collect(s, files)
  const total = [...files].map(size).reduce((a, b) => ({ raw: a.raw + b.raw, gzip: a.gzip + b.gzip }), { raw: 0, gzip: 0 })
  return { route, chunks: files.size, rawKb: kb(total.raw), gzipKb: kb(total.gzip) }
})

const all = Object.values(manifest)
  .filter(c => c.file.endsWith('.js'))
  .map(c => size(c.file))
const report = {
  measuredAt: new Date().toISOString().slice(0, 10),
  totalJs: { rawKb: kb(all.reduce((s, x) => s + x.raw, 0)), gzipKb: kb(all.reduce((s, x) => s + x.gzip, 0)) },
  routes: rows
}

mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'bundle.json'), JSON.stringify(report, null, 2) + '\n')
console.table(rows)
console.log('total JS', report.totalJs)
