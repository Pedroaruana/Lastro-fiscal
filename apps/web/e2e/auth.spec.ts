import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// A API real é testada em apps/api. Aqui ela é simulada para conferir o comportamento das telas.
const mockLogin = (page: Page, mfaRequired: boolean) => page.route('**/v1/auth/login', route => route.fulfill({ json: { mfaRequired } }))

const fillCredentials = async (page: Page) => {
  await page.goto('/entrar')
  await page.getByLabel('E-mail').fill('marina@silvacontabil.com.br')
  await page.getByLabel('Senha').fill('Floresta-2026')
  await page.getByRole('button', { name: 'Continuar' }).click()
}

test.describe('login', () => {
  test('valida campos antes de chamar o servidor', async ({ page }) => {
    await page.goto('/entrar')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page.getByText('Digite um e-mail válido')).toBeVisible()
    await expect(page.getByText('A senha tem pelo menos 8 caracteres')).toBeVisible()
  })

  test('mostra o erro do servidor para credenciais erradas', async ({ page }) => {
    await page.route('**/v1/auth/login', route => route.fulfill({ status: 401, json: { error: 'e-mail ou senha incorretos' } }))
    await fillCredentials(page)
    await expect(page.getByRole('alert')).toHaveText('e-mail ou senha incorretos')
    await expect(page).toHaveURL(/\/entrar$/)
  })

  test('pede o código quando a conta tem 2FA e só entra se o servidor aceitar', async ({ page }) => {
    await mockLogin(page, true)
    await page.route('**/v1/auth/2fa/verify', route =>
      route.request().postDataJSON().code === '482913'
        ? route.fulfill({ json: { ok: true } })
        : route.fulfill({ status: 401, json: { error: 'código inválido' } })
    )
    await fillCredentials(page)
    await expect(page.getByRole('heading', { name: /um passo/ })).toBeVisible()

    await page.getByRole('button', { name: 'Verificar e entrar' }).click()
    await expect(page.getByText('Digite os 6 dígitos do aplicativo autenticador')).toBeVisible()

    await page.getByLabel('Dígito 1').focus()
    await page.keyboard.type('000000')
    await page.getByRole('button', { name: 'Verificar e entrar' }).click()
    await expect(page.getByText('código inválido')).toBeVisible()

    for (let i = 1; i <= 6; i++) await page.getByLabel(`Dígito ${i}`).fill('482913'[i - 1]!)
    await page.getByRole('button', { name: 'Verificar e entrar' }).click()
    await expect(page).toHaveURL(/\/app$/)
  })

  test('aceita colar o código inteiro', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await mockLogin(page, true)
    await fillCredentials(page)
    await expect(page.getByRole('heading', { name: /um passo/ })).toBeVisible()
    await page.evaluate(() => navigator.clipboard.writeText('123456'))
    await page.getByLabel('Dígito 1').focus()
    await page.keyboard.press('ControlOrMeta+V')
    await expect(page.getByLabel('Dígito 6')).toHaveValue('6')
  })

  test('sem a API, entrar com e-mail abre o painel de demonstração, sem erro', async ({ page }) => {
    await fillCredentials(page)
    await expect(page).toHaveURL(/\/app$/)
    await expect(page.getByText('modo demonstração')).toBeVisible()
  })

  test('a conta de demonstração abre o painel mesmo sem a API', async ({ page }) => {
    await page.goto('/entrar')
    await page.getByRole('button', { name: 'Entrar com a conta de demonstração' }).click()
    await expect(page).toHaveURL(/\/app$/)
    await expect(page.getByText('modo demonstração')).toBeVisible()
  })

  test('esqueci a senha não revela se o e-mail existe', async ({ page }) => {
    await page.goto('/entrar')
    await page.getByLabel('E-mail').fill('qualquer@exemplo.com')
    await page.getByRole('button', { name: 'Esqueci a senha' }).click()
    await expect(page.getByRole('status')).toHaveText(/Se existir uma conta com esse e-mail/)
  })
})

test('com sessão na API, o painel mostra os dados do escritório', async ({ page }) => {
  const company = {
    id: 'c-api',
    name: 'Empresa da API',
    cnpj: '11222333000181',
    bank: 'Itaú',
    regime: 'MEI',
    contact: '',
    contact_email: '',
    created_at: '2026-12-01T10:00:00Z'
  }
  await page.route('**/v1/**', route => {
    const path = new URL(route.request().url()).pathname
    const body: Record<string, unknown> = {
      '/v1/me': { office: 'Escritório da API', user: { name: 'Ana', email: 'a@b.com', totp_enabled: false } },
      '/v1/companies': [company],
      '/v1/documents': [],
      '/v1/transactions': [],
      '/v1/audit': []
    }
    return route.fulfill({ json: body[path] ?? {} })
  })
  await page.goto('/app')
  await expect(page.getByText('conectado à API')).toBeVisible()
  await expect(page.getByText('Escritório da API / novembro 2026')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Empresa da API' })).toBeVisible()
})
