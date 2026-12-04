/**
 * Account deletion through the real Worker, D1, R2 and Better Auth: a new
 * account saves a photo, deletes itself from Account settings, lands on the
 * landing page with a confirmation, and its old password no longer signs in.
 */
import { PREVIEW_ORIGIN } from './preview'
import { expect, expectAccessible, saveSampleImage, signUpAndVerify, test } from './support'

test('deletes an account from Account settings and its credentials stop working', async ({
  page,
  request,
}) => {
  // A real upload, the deletion and two accessibility scans share one journey.
  test.slow()
  const person = {
    name: 'Dana Deletion',
    email: `deletion-${crypto.randomUUID()}@example.test`,
    password: 'synthetic deletion passphrase',
  }
  await signUpAndVerify(page, request, person)
  await saveSampleImage(page)

  await page.goto('/app/account')
  const card = page.getByRole('heading', { name: 'Delete account', level: 2 })
  await card.scrollIntoViewIfNeeded()
  await expect(page.getByText(/^Deleted: your personal workspace/)).toBeVisible()
  await page.getByRole('button', { name: 'Delete account', exact: true }).click()
  const confirm = page.getByRole('button', { name: 'Delete my account', exact: true })
  await expect(confirm).toBeDisabled()
  await page.getByLabel(`Type your email address, ${person.email}, to confirm`).fill(person.email)
  await expectAccessible(page)
  await confirm.click()

  await expect(page).toHaveURL(/\/\?accountDeleted=true$/)
  await expect(
    page.getByText('Your account has been deleted. Stored files are erased within a few days.'),
  ).toBeVisible()
  await expectAccessible(page)
  const session = await page.request.get('/api/auth/get-session')
  expect(await session.json()).toBeNull()

  const signIn = await page.request.post('/api/auth/sign-in/email', {
    headers: { origin: PREVIEW_ORIGIN },
    data: { email: person.email, password: person.password },
  })
  expect(signIn.status()).toBe(401)
  await page.goto('/login')
  await page.getByLabel('Email').fill(person.email)
  await page.getByLabel('Password').fill(person.password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page).toHaveURL(/\/login/)
})
