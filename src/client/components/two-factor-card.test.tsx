import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'

import { FAKE_PASSWORD, FAKE_TOTP_CODE, OWNER } from '../test-support/fake-auth-client'
import { fakeAuth, installFakeAuth } from '../test-support/fake-auth-module'
import { downloads } from '../test-support/fake-download'
import { TwoFactorCard } from './two-factor-card'

vi.mock('../lib/auth-client', () => import('../test-support/fake-auth-module'))
vi.mock('../lib/download', () => import('../test-support/fake-download'))

beforeEach(() => {
  installFakeAuth()
  fakeAuth().state.user = { ...OWNER }
})

function renderCard(hasPassword = true) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <TwoFactorCard userId={OWNER.id} hasPassword={hasPassword} />
    </QueryClientProvider>,
  )
}

async function confirmPassword(user: ReturnType<typeof userEvent.setup>, password: string) {
  await user.clear(screen.getByLabelText('Password'))
  await user.type(screen.getByLabelText('Password'), password)
}

it('turns on only after the password and a code that proves the app works', async () => {
  const user = userEvent.setup()
  renderCard()
  expect(await screen.findByText('Off')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Turn on' }))
  await confirmPassword(user, 'not the password')
  await user.click(screen.getByRole('button', { name: 'Turn on' }))
  expect(await screen.findByText('The password is incorrect.')).toBeInTheDocument()

  await confirmPassword(user, FAKE_PASSWORD)
  await user.click(screen.getByRole('button', { name: 'Turn on' }))
  expect(
    await screen.findByRole('img', { name: 'QR code for your authenticator app' }),
  ).toBeInTheDocument()
  expect(screen.getByText('ABCD EFGH IJKL MNOP QRST UVWX YZ23 4567')).toBeInTheDocument()
  const codes = screen.getByRole('list', { name: 'Backup codes' })
  expect(within(codes).getAllByRole('listitem')).toHaveLength(10)
  // Nothing is on until the app's code confirms the setup.
  expect(fakeAuth().state.twoFactor.isEnabled).toBe(false)

  await user.type(screen.getByLabelText('6-digit code'), '000000')
  await user.click(screen.getByRole('button', { name: 'Confirm and turn on' }))
  expect(await screen.findByText(/That code isn't right/)).toBeInTheDocument()
  await user.clear(screen.getByLabelText('6-digit code'))
  await user.type(screen.getByLabelText('6-digit code'), FAKE_TOTP_CODE)
  await user.click(screen.getByRole('button', { name: 'Confirm and turn on' }))
  expect(await screen.findByText(/Two-step sign-in is on/)).toBeInTheDocument()
  expect(await screen.findByText('On')).toBeInTheDocument()
  expect(fakeAuth().state.twoFactor.isEnabled).toBe(true)
})

it('replaces the backup codes and turns off with the password', async () => {
  const user = userEvent.setup()
  fakeAuth().state.twoFactor.isEnabled = true
  fakeAuth().state.user = { ...OWNER, twoFactorEnabled: true }
  renderCard()
  await user.click(await screen.findByRole('button', { name: 'New backup codes' }))
  await confirmPassword(user, FAKE_PASSWORD)
  await user.click(screen.getByRole('button', { name: 'New backup codes' }))
  expect(await screen.findByText(/The old ones no longer work/)).toBeInTheDocument()
  expect(
    within(await screen.findByRole('list', { name: 'Backup codes' })).getByText('B0000-CODE'),
  ).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Download' }))
  const [saved] = downloads.mock.lastCall ?? []
  expect(await saved?.text()).toContain('B0009-CODE')
  expect(downloads.mock.lastCall?.[1]).toBe('lumafoil-backup-codes.txt')
  await user.click(screen.getByRole('button', { name: 'Done' }))

  await user.click(screen.getByRole('button', { name: 'Turn off' }))
  await confirmPassword(user, FAKE_PASSWORD)
  await user.click(screen.getByRole('button', { name: 'Turn off' }))
  expect(await screen.findByText(/Two-step sign-in is off/)).toBeInTheDocument()
  expect(fakeAuth().state.twoFactor.isEnabled).toBe(false)
})

it('asks for the password before anything is sent', async () => {
  const user = userEvent.setup()
  renderCard()
  await user.click(await screen.findByRole('button', { name: 'Turn on' }))
  await user.click(screen.getByRole('button', { name: 'Turn on' }))
  expect(await screen.findByText('Enter your password.')).toBeInTheDocument()
  expect(fakeAuth().twoFactor.enable).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.getByRole('button', { name: 'Turn on' })).toBeInTheDocument()
})

it('points accounts without a password to their provider', async () => {
  renderCard(false)
  expect(
    await screen.findByText(/This account signs in with Google or Microsoft/),
  ).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Turn on' })).toBeNull()
})
