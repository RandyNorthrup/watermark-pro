/**
 * Two-step sign-in through the real Worker and Better Auth: set up from the
 * account page with the key an authenticator app would scan, then a fresh
 * sign-in stops after the password and finishes only with the app's code.
 * Codes are computed here by an RFC 6238 implementation independent of Better
 * Auth, as a real authenticator app would.
 */
import { totpCode, totpSecretFromKey } from '../src/worker/test-support/totp'
import { expect, expectAccessible, signUpAndVerify, test } from './support'

test('sets up two-step sign-in and then requires the authenticator code', async ({
  page,
  request,
  browser,
}) => {
  // Setup, then a second full sign-in in a fresh browser context.
  test.slow()
  const person = {
    name: 'Tess Twostep',
    email: `two-step-${crypto.randomUUID()}@example.test`,
    password: 'synthetic two-step passphrase',
  }
  await signUpAndVerify(page, request, person)
  await page.goto('/app/account')
  await page
    .getByRole('heading', { name: 'Two-step sign-in', exact: true })
    .scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: 'Turn on', exact: true }).click()
  await page.getByLabel('Password', { exact: true }).fill(person.password)
  await page.getByRole('button', { name: 'Turn on', exact: true }).click()
  await expect(page.getByRole('img', { name: 'QR code for your authenticator app' })).toBeVisible()
  const key = await page.getByText(/^(?:[A-Z2-7]{4} )+[A-Z2-7]{1,4}$/).textContent()
  const secret = totpSecretFromKey(key ?? '')
  const backupCodes = await page
    .getByRole('list', { name: 'Backup codes' })
    .getByRole('listitem')
    .allTextContents()
  expect(backupCodes.length).toBeGreaterThan(0)
  await expectAccessible(page)
  await page.getByLabel('6-digit code').fill(await totpCode(secret))
  await page.getByRole('button', { name: 'Confirm and turn on' }).click()
  await expect(page.getByText(/Two-step sign-in is on/)).toBeVisible()

  const fresh = await browser.newContext()
  try {
    const other = await fresh.newPage()
    await other.goto('/login')
    await other.getByLabel('Email').fill(person.email)
    await other.getByLabel('Password').fill(person.password)
    await other.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(other.getByRole('heading', { name: 'Enter your sign-in code' })).toBeVisible()
    // The password alone opened nothing.
    const pending = await other.request.get('/api/auth/get-session')
    expect(await pending.json()).toBeNull()
    await expectAccessible(other)
    await other.getByRole('button', { name: 'Use a backup code' }).click()
    await other.getByLabel('Backup code').fill(backupCodes[0] ?? '')
    await other.getByRole('button', { name: 'Verify' }).click()
    await expect(other).toHaveURL(/\/app\/editor\/?$/)
    await expect(other.getByRole('heading', { level: 1 })).toHaveText('Images')
  } finally {
    await fresh.close()
  }

  const third = await browser.newContext()
  try {
    const again = await third.newPage()
    await again.goto('/login')
    await again.getByLabel('Email').fill(person.email)
    await again.getByLabel('Password').fill(person.password)
    await again.getByRole('button', { name: 'Sign in', exact: true }).click()
    await again.getByLabel('6-digit code').fill(await totpCode(secret))
    await again.getByRole('button', { name: 'Verify' }).click()
    await expect(again).toHaveURL(/\/app\/editor\/?$/)
  } finally {
    await third.close()
  }
})
