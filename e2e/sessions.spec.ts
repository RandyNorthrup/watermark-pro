/**
 * Signed-in devices through the real Worker and Better Auth: a second sign-in
 * appears in the account's device list, and signing it out from the first
 * device ends that session for real (its next request is signed out).
 */
import { expect, expectAccessible, signIn, signUpAndVerify, test } from './support'

test('lists every signed-in device and signs the other one out', async ({
  page,
  request,
  browser,
}) => {
  // Two separate sign-ins (two browser contexts) make this a long journey.
  test.slow()
  const person = {
    name: 'Sid Sessions',
    email: `sessions-${crypto.randomUUID()}@example.test`,
    password: 'synthetic sessions passphrase',
  }
  await signUpAndVerify(page, request, person)
  const otherContext = await browser.newContext()
  try {
    const other = await otherContext.newPage()
    await signIn(other, person, 'My workspace')
    await page.goto('/app/account')
    const devices = page.getByRole('list', { name: 'Signed-in devices', exact: true })
    // Sign-up and email verification can leave an earlier session here too.
    await expect.poll(() => devices.getByRole('listitem').count()).toBeGreaterThanOrEqual(2)
    await expect(devices.getByText('This device', { exact: true })).toHaveCount(1)
    await expectAccessible(page)
    await page.getByRole('button', { name: 'Sign out of all other devices', exact: true }).click()
    await expect(devices.getByRole('listitem')).toHaveCount(1)
    const session = await other.request.get('/api/auth/get-session')
    expect(await session.json()).toBeNull()
  } finally {
    await otherContext.close()
  }
})
