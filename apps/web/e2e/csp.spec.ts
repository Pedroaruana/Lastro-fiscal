import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// Mesma política que o CloudFront envia em produção (infra/terraform/web/csp.txt).
// `upgrade-insecure-requests` sai só no teste, porque o preview roda em http local.
const csp = readFileSync(join(import.meta.dirname, '..', '..', '..', 'infra', 'terraform', 'web', 'csp.txt'), 'utf8')
  .trim()
  .replace('; upgrade-insecure-requests', '')

type Win = Window & { __csp?: string[] }

const violations = (page: Page) => page.evaluate(() => (window as Win).__csp ?? [])

test.describe('CSP de produção', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/*', async route => {
      if (route.request().resourceType() !== 'document') return route.continue()
      const response = await route.fetch()
      await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': csp } })
    })
    await page.addInitScript(() => {
      const list: string[] = []
      ;(window as Win).__csp = list
      document.addEventListener('securitypolicyviolation', e => list.push(`${e.violatedDirective} ${e.blockedURI}`))
    })
  })

  test('landing, demo e benchmark em worker funcionam sem violação', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('h1').first()).toBeVisible()

    await page.getByRole('button', { name: 'Usar arquivos de exemplo' }).click()
    await expect(page.locator('#demo').getByText('conciliados', { exact: true })).toBeVisible()

    await page.getByText('medido agora, no seu navegador').scrollIntoViewIfNeeded()
    await expect(page.getByText(/^[\d,]+ ms$/)).toBeVisible({ timeout: 20_000 })

    expect(await violations(page)).toEqual([])
  })

  test('login e conta com QR code do 2FA funcionam sem violação', async ({ page }) => {
    await page.goto('/entrar')
    await expect(page.getByRole('heading', { name: /Bem-vindo/ })).toBeVisible()
    expect(await violations(page)).toEqual([])

    await page.goto('/app/conta')
    await page.getByRole('button', { name: 'Ativar verificação em duas etapas' }).click()
    await expect(page.getByAltText('QR code para configurar o aplicativo autenticador')).toBeVisible()
    expect(await violations(page)).toEqual([])
  })

  test('a CSP bloqueia script externo e inline', async ({ page }) => {
    await page.goto('/status')
    await expect(page.locator('h1').first()).toBeVisible()
    await page.evaluate(() => {
      const s = document.createElement('script')
      s.textContent = 'window.__pwned = true'
      document.head.appendChild(s)
    })
    expect(await page.evaluate(() => (window as Window & { __pwned?: boolean }).__pwned)).toBeUndefined()
    expect(await violations(page)).toContainEqual(expect.stringContaining('script-src'))
  })
})
