export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Sem API (preview local ou fora do ar) a resposta não é JSON: o site segue no modo demonstração. */
export const api = async <T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> => {
  let res: Response
  try {
    res = await fetch(`/v1${path}`, {
      method: init.method ?? 'GET',
      headers: init.body === undefined ? undefined : { 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(15_000)
    })
  } catch {
    throw new ApiError(0, 'sem conexão com o servidor')
  }
  if (!res.headers.get('content-type')?.includes('application/json')) throw new ApiError(0, 'servidor indisponível')
  const data = (await res.json()) as T & { error?: string; message?: string }
  if (!res.ok)
    throw new ApiError(res.status, res.status === 429 ? 'muitas tentativas, espere um minuto' : (data.error ?? data.message ?? 'erro'))
  return data
}

export const unavailable = (error: unknown) => error instanceof ApiError && (error.status === 0 || error.status >= 500)
export const message = (error: unknown) => (error instanceof Error ? error.message : 'erro inesperado')
