/**
 * Workspace sign-in policy through the real Worker, D1 and WebAuthn: an owner
 * without two-step sign-in or a passkey cannot turn the requirement on and is
 * sent to Account settings; after adding a passkey they can; removing the
 * passkey then shuts them out of the workspace's API with the translated
 * refusal while Account settings stays open. Chromium only, for the virtual
 * authenticator.
 */
import { expect, expectAccessible, signUpAndVerify, test, virtualAuthenticator } from './support'

const REQUIREMENT = 'Require Two-Step Sign-In Or A Passkey'

test('requires two-step sign-in or a passkey for a workspace', async ({
  page,
  request,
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

  await page.goto('/app/members')
  await expect(toggle).toBeEnabled()
  await toggle.click()
  await expect(
    section.getByText('Members now need two-step sign-in or a passkey to open this workspace.'),
  ).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await expectAccessible(page)

  await page.goto('/app/account')
  const passkeys = page.getByRole('list', { name: 'Passkeys', exact: true })
  await passkeys.getByRole('button', { name: /^Remove / }).click()
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(passkeys.getByRole('listitem')).toHaveCount(0)

  await page.goto('/app/members')
  await expect(page.getByRole('alert')).toHaveText(
    /This workspace requires two-step sign-in or a passkey\. Set one up in Account settings, then try again\./,
  )
  await expect(section).toHaveCount(0)
  await expectAccessible(page)
})
