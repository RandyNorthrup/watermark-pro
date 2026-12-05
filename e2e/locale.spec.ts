/**
 * Interface-language switching journey against the production build in workerd:
 * switches to Arabic, confirms RTL document direction and translated chrome,
 * verifies persistence across a full page reload, runs an axe accessibility
 * check in RTL mode, and switches back to English.
 */
import { createWorkspace, expect, expectAccessible, test } from './support'

const runId = Date.now().toString(36)
const user = {
  name: 'Layla Locale',
  email: `layla-locale-${runId}@example.test`,
  password: 'correct horse battery locale',
}

test('switches to Arabic RTL, persists across reload, passes axe, and returns to English', async ({
  page,
  request,
}) => {
  await createWorkspace(page, request, user, `Locale ${runId}`)

  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')

  const saveLocale = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/me') &&
      response.request().method() === 'PATCH' &&
      response.ok(),
  )
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menu').getByText('العربية').click()
  await saveLocale

  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('button', { name: 'تغيير اللغة' })).toBeVisible()
  await expectAccessible(page)

  // Reload to prove both the saved account locale and RTL direction persist.
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('button', { name: 'تغيير اللغة' })).toBeVisible()
  await expectAccessible(page)

  const restoreLocale = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/me') &&
      response.request().method() === 'PATCH' &&
      response.ok(),
  )
  await page.getByRole('button', { name: 'تغيير اللغة' }).click()
  await page.getByRole('menu').getByText('English').click()
  await restoreLocale

  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  await expect(page.getByRole('button', { name: 'Change language' })).toBeVisible()
})
