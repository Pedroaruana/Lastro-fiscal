export type Consent = { necessary: true; analytics: boolean; marketing: boolean; at: string }

const KEY = 'lastro.consent.v1'
export const OPEN_EVENT = 'lastro:consent-open'

export const readConsent = (): Consent | null => {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Consent) : null
  } catch {
    return null
  }
}

export const saveConsent = (analytics: boolean, marketing: boolean) => {
  const c: Consent = { necessary: true, analytics, marketing, at: new Date().toISOString() }
  localStorage.setItem(KEY, JSON.stringify(c))
  return c
}

export const openConsent = () => window.dispatchEvent(new Event(OPEN_EVENT))
