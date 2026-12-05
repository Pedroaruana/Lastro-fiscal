import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const samples = join(import.meta.dirname, '..', 'public', 'samples')
const metric = (page: Page, label: string) =>
  page.locator('#demo').getByText(label, { exact: true }).locator('xpath=following-sibling::p[1]')

test.describe('demo da landing', () => {
  test('concilia os arquivos de exemplo', async ({ page }) => {
    await page.goto('/#demo')
    await page.getByRole('button', { name: 'Usar arquivos de exemplo' }).click()

    await expect(metric(page, 'conciliados')).toHaveText('3')
    await expect(metric(page, 'divergentes')).toHaveText('1')
    await expect(metric(page, 'pendentes')).toHaveText('1')

    const row = page.locator('#demo tr', { hasText: 'NF 4473' })
    await expect(row.getByText('divergente')).toBeVisible()
    await expect(row).toContainText('R$ 12,40')
  })

  test('aceita upload do usuário e aponta formato inválido', async ({ page }) => {
    await page.goto('/#demo')
    const input = page.locator('#demo input[type=file]')
    await input.setInputFiles([join(samples, 'nfe-4471.xml'), join(samples, 'extrato-novembro.ofx')])
    await expect(metric(page, 'conciliados')).toHaveText('1')
    await expect(page.locator('#demo').getByText('sem nota').first()).toBeVisible()

    await input.setInputFiles({ name: 'planilha.csv', mimeType: 'text/csv', buffer: Buffer.from('a,b') })
    await expect(page.getByText('planilha.csv: formato não suportado')).toBeVisible()
  })
})
