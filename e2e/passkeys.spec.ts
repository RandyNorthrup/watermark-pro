/**
 * Passkeys through the real Worker, Better Auth and WebAuthn: Chromium's
 * virtual authenticator (a platform authenticator that verifies the user)
 * creates the passkey from Account settings; a fresh browser holding the same
 * credential then signs in with it and no password. Chromium only: the
 * virtual authenticator is a Chrome DevTools Protocol feature.
 */
import { expect, expectAccessible, signUpAndVerify, test, virtualAuthenticator } from './support'

test('adds a passkey and signs in with it, without a password', async ({
  page,
  request,
  browser,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'WebAuthn virtual authenticators are Chromium-only')
  test.slow()
  const person = {
    name: 'Pia Passkey',
    email: `passkey-${crypto.randomUUID()}@example.test`,
    password: 'synthetic passkey passphrase',
  }
  const first = await virtualAuthenticator(page)
  await signUpAndVerify(page, request, person)
  await page.goto('/app/account')
  await page.getByRole('button', { name: 'Add a passkey', exact: true }).click()
  await expect(page.getByText(/Passkey added/)).toBeVisible()
  const passkeys = page.getByRole('list', { name: 'Passkeys', exact: true })
  await expect(passkeys.getByRole('listitem')).toHaveCount(1)
  await expectAccessible(page)
  const { credentials } = await first.session.send('WebAuthn.getCredentials', {
    authenticatorId: first.id,
  })
  expect(credentials).toHaveLength(1)

  const context = await browser.newContext()
  let second: Awaited<ReturnType<typeof virtualAuthenticator>> | null = null
  try {
    const other = await context.newPage()
    second = await virtualAuthenticator(other)
    for (const credential of credentials) {
      await second.session.send('WebAuthn.addCredential', {
        authenticatorId: second.id,
        credential,
      })
    }
    await second.session.send('WebAuthn.setAutomaticPresenceSimulation', {
      authenticatorId: second.id,
      enabled: false,
    })
    await other.goto('/login')
    await other.getByRole('button', { name: 'Sign in with a passkey' }).click()
    await second.session.send('WebAuthn.setAutomaticPresenceSimulation', {
      authenticatorId: second.id,
      enabled: true,
    })
    await expect(other).toHaveURL(/\/app\/editor\/?$/)
    await expect(other.getByRole('heading', { level: 1 })).toHaveText('Images')
    const signedIn = await other.request.get('/api/auth/get-session')
    expect(await signedIn.json()).not.toBeNull()
  } finally {
    if (second !== null) {
      try {
        await second.session.send('WebAuthn.removeVirtualAuthenticator', {
          authenticatorId: second.id,
        })
      } catch {
        // Ignore teardown races if Chromium already disposed the target.
      }
      try {
        await second.session.detach()
      } catch {
        // Ignore teardown races if Chromium already closed the CDP session.
      }
    }
    await context.close()
  }
})
