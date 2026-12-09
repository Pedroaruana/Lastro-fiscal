export type Company = { id: string; name: string; cnpj: string }
export type Document = {
  company_id: string
  number: string
  kind: string
  issued_at: string
  issuer_name: string
  recipient_name: string
  amount: number
  status: string
  diff: number
  reason: string
}

export type LastroClient = {
  companies: () => Promise<Company[]>
  documents: (filter: { status?: string; companyId?: string }) => Promise<Document[]>
}

export const createClient = (baseUrl: string, apiKey: string, request: typeof fetch = fetch): LastroClient => {
  const get = async <T>(path: string) => {
    const res = await request(`${baseUrl.replace(/\/$/, '')}/v1${path}`, {
      headers: { authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(20_000)
    })
    if (res.status === 401) throw new Error('chave de API inválida: gere outra em Configurações')
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) throw new Error(`a API respondeu ${res.status}`)
    return (await res.json()) as T
  }
  return {
    companies: () => get<Company[]>('/companies'),
    documents: ({ status, companyId }) => {
      const query = new URLSearchParams({ limit: '200' })
      if (status) query.set('status', status)
      if (companyId) query.set('company_id', companyId)
      return get<Document[]>(`/documents?${query}`)
    }
  }
}
