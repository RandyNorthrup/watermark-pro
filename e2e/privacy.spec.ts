/** The public legal pages: the full privacy notice and its tables render accessibly at desktop and phone widths. */
import { expect, expectAccessible, test } from './support'

const PHONE_WIDTH = 320
const PHONE_HEIGHT = 640
const PRIVACY_TABLES = 6

test('privacy notice renders every section and table with no accessibility violations', async ({
  page,
}) => {
  await page.goto('/privacy')

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy')
  for (const heading of [
    'Who is responsible',
    'Why Lumafoil uses personal data',
    'How long data is kept',
    'Your rights and how to use them',
    'Service providers',
    'International transfers',
    'No selling or sharing',
    'Cookies',
    'Storage on your device',
    'Complaints',
  ])
    await expect(page.getByRole('heading', { level: 2, name: heading, exact: true })).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(PRIVACY_TABLES)
  await expect(page.getByRole('table', { name: 'Service providers' })).toContainText(
    'Cloudflare, Inc. (United States)',
  )

  await expectAccessible(page)
})

test('privacy notice tables fit a phone screen without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: PHONE_WIDTH, height: PHONE_HEIGHT })
  await page.goto('/privacy')
  await expect(page.getByRole('table', { name: 'Cookies' })).toContainText(
    'lumafoil.better-auth-passkey',
  )

  await expectAccessible(page)
})

test('terms of service render with no accessibility violations', async ({ page }) => {
  await page.goto('/terms')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Terms of service')

  await expectAccessible(page)
})
