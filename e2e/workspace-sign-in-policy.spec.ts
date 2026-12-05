/**
 * Workspace sign-in policy through the real Worker, D1 and WebAuthn. The
 * policy binds to how a session signed in: an owner signed in with a password
 * cannot turn it on and is sent to Account settings; after adding a passkey
 * and signing in again with it they can; a password-only session of the same
 * account is then refused by the workspace with the translated message.
 * Chromium only, for the virtual authenticator.
 */
import { PREVIEW_ORIGIN } from './preview'
import { expect, expectAccessible, signUpAndVerify, test, virtualAuthenticator } from './support'

const REQUIREMENT = 'Require Two-Step Sign-In Or A Passkey'

test('requires a passkey or authenticator-code sign-in for a workspace', async ({
  page,
  request,
  browser,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'WebAuthn virtual authenticators are Chromium-only')
  test.slow()
  const person = {
    name: 'Polly Policy',
    email: `sign-in-policy-${crypto.randomUUID()}@example.test`,
    password: 'synthetic sign-in policy passphrase',
  }
  await virtualAuthenticator(page)
  await signUpAndVerify(page, request, person)

  await page.goto('/app/members')
  const section = page.getByRole('region', { name: 'Sign-In Requirement' })
  const toggle = section.getByRole('switch', { name: REQUIREMENT })
  await expect(toggle).toBeDisabled()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await expectAccessible(page)
  await section.getByRole('link', { name: 'Open Account Settings' }).click()
  await expect(page).toHaveURL(/\/app\/account\/?$/)
  await page.getByRole('button', { name: 'Add a passkey', exact: true }).click()
  await expect(page.getByText(/Passkey added/)).toBeVisible()

  // Adding a passkey does not change how this session signed in.
  await page.goto('/app/members')
  await expect(toggle).toBeDisabled()

  const signedOut = await page.request.post('/api/auth/sign-out', {
    headers: { origin: PREVIEW_ORIGIN },
  })
  expect(signedOut.ok()).toBe(true)
  await page.goto('/login')
  await page.getByRole('button', { name: 'Sign in with a passkey' }).click()
  await expect(page).toHaveURL(/\/app\/editor\/?$/)

  await page.goto('/app/members')
  await expect(toggle).toBeEnabled()
  await toggle.click()
  await expect(
    section.getByText(
      'Members now need to sign in with a passkey or an authenticator code to open this workspace.',
    ),
  ).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await expectAccessible(page)

  const context = await browser.newContext()
  try {
    // A password-only session of the same account, in another browser. The
    // editor that sign-in lands on loads workspace data, so sign in directly.
    const passwordOnly = await context.newPage()
    const signedIn = await passwordOnly.request.post('/api/auth/sign-in/email', {
      headers: { origin: PREVIEW_ORIGIN },
      data: { email: person.email, password: person.password },
    })
    expect(signedIn.status()).toBe(200)
    await passwordOnly.goto('/app/members')
    await expect(passwordOnly.getByRole('alert')).toContainText(
      'This workspace requires signing in with a passkey or an authenticator code.',
    )
    await expect(passwordOnly.getByRole('region', { name: 'Sign-In Requirement' })).toHaveCount(0)
    await expectAccessible(passwordOnly)
  } finally {
    await context.close()
  }
})
