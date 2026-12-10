import { check } from 'k6'
import http from 'k6/http'

const base = __ENV.BASE_URL || 'http://127.0.0.1:3333'
const headers = { authorization: `Bearer ${__ENV.API_KEY}` }

export const options = {
  stages: [
    { duration: '10s', target: 20 },
    { duration: '40s', target: 20 },
    { duration: '5s', target: 0 }
  ],
  thresholds: { http_req_failed: ['rate<0.01'], http_req_duration: ['p(95)<800'] },
  summaryTrendStats: ['avg', 'med', 'p(95)', 'p(99)', 'max']
}

// Mistura parecida com o uso do painel: muita leitura e, de vez em quando, uma conciliação.
export default function () {
  const roll = Math.random()
  const res =
    roll < 0.6
      ? http.get(`${base}/v1/documents?limit=50`, { headers, tags: { name: 'documentos' } })
      : roll < 0.9
        ? http.get(`${base}/v1/companies`, { headers, tags: { name: 'empresas' } })
        : http.post(`${base}/v1/companies/${__ENV.COMPANY_ID}/reconcile`, null, { headers, tags: { name: 'conciliar' } })
  check(res, { 'status 200': r => r.status === 200 })
}

export function handleSummary(data) {
  const m = data.metrics
  const out = {
    requests: m.http_reqs.values.count,
    rps: Math.round(m.http_reqs.values.rate),
    p95Ms: Math.round(m.http_req_duration.values['p(95)']),
    medianMs: Math.round(m.http_req_duration.values.med),
    errorRate: m.http_req_failed.values.rate
  }
  return { stdout: `\nK6 ${JSON.stringify(out)}\n` }
}
