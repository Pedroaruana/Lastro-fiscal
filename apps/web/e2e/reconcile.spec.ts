import { expect, test } from './fixtures'

test('aprovar uma conciliação registra na trilha de auditoria', async ({ page }) => {
  await page.goto('/app/conciliacao')
  await page.getByLabel('Ingestão em tempo real').uncheck()

  const first = page.getByTestId('queue-item').first()
  const docLabel = (await first.getAttribute('data-doc'))!
  await first.click()

  const note = 'Tarifa prevista em contrato'
  await page.getByPlaceholder('Observação para a auditoria (opcional)').fill(note)
  await page.getByRole('button', { name: /Aprovar conciliação|Marcar como resolvido/ }).click()

  await page.getByRole('link', { name: 'Auditoria' }).click()
  const event = page.locator('li', { hasText: 'aprovou conciliação' }).first()
  await expect(event).toContainText('Marina Costa')
  await expect(event).toContainText(docLabel)
  await expect(event).toContainText(note)
})
