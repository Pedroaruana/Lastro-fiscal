import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const fillCredentials = async (page: Page) => {
  await page.goto('/entrar')
  await page.getByLabel('E-mail').fill('marina@silvacontabil.com.br')
  await page.getByLabel('Senha').fill('floresta-2026')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page.getByRole('heading', { name: /um passo/ })).toBeVisible()
}

test.describe('login com 2FA', () => {
  test('valida campos antes de pedir o código', async ({ page }) => {
    await page.goto('/entrar')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page.getByText('Digite um e-mail válido')).toBeVisible()
    await expect(page.getByText('A senha tem pelo menos 8 caracteres')).toBeVisible()
  })

  test('entra com e-mail, senha e código de 6 dígitos', async ({ page }) => {
    await fillCredentials(page)
    await page.getByRole('button', { name: 'Verificar e entrar' }).click()
    await expect(page.getByText('Digite os 6 dígitos do aplicativo autenticador')).toBeVisible()

    await page.getByLabel('Dígito 1').focus()
    await page.keyboard.type('482913')
    await page.getByRole('button', { name: 'Verificar e entrar' }).click()

    await expect(page).toHaveURL(/\/app$/)
    await expect(page.getByRole('heading', { name: /Bom dia/ })).toBeVisible()
  })

  test('aceita colar o código inteiro', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await fillCredentials(page)
    await page.evaluate(() => navigator.clipboard.writeText('123456'))
    await page.getByLabel('Dígito 1').focus()
    await page.keyboard.press('ControlOrMeta+V')
    await expect(page.getByLabel('Dígito 6')).toHaveValue('6')
  })

  test('esqueci a senha não revela se o e-mail existe', async ({ page }) => {
    await page.goto('/entrar')
    await page.getByLabel('E-mail').fill('qualquer@exemplo.com')
    await page.getByRole('button', { name: 'Esqueci a senha' }).click()
    await expect(page.getByRole('status')).toHaveText(/Se existir uma conta com esse e-mail/)
  })
})
