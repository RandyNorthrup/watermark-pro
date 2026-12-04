import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'

import { OWNER } from '../test-support/fake-auth-client'
import { fakeAuth, installFakeAuth } from '../test-support/fake-auth-module'
import { PasskeysCard } from './passkeys-card'

vi.mock('../lib/auth-client', () => import('../test-support/fake-auth-module'))

beforeEach(() => {
  installFakeAuth()
  fakeAuth().state.user = { ...OWNER }
})

function renderCard() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <PasskeysCard userId={OWNER.id} />
    </QueryClientProvider>,
  )
}

it('adds a passkey and lists it as synced', async () => {
  const user = userEvent.setup()
  renderCard()
  expect(await screen.findByText('No passkeys yet.')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Add a passkey' }))
  expect(await screen.findByText(/Passkey added/)).toBeInTheDocument()
  const list = await screen.findByRole('list', { name: 'Passkeys' })
  expect(within(list).getAllByRole('listitem')).toHaveLength(1)
  expect(within(list).getByText('Synced')).toBeInTheDocument()
  expect(fakeAuth().passkey.addPasskey).toHaveBeenCalledWith({ name: expect.any(String) })
})

it('says nothing when the device prompt is closed, and explains a real refusal', async () => {
  const user = userEvent.setup()
  renderCard()
  fakeAuth().state.nextPasskeyResult = 'cancelled'
  await user.click(await screen.findByRole('button', { name: 'Add a passkey' }))
  await vi.waitFor(() => expect(fakeAuth().passkey.addPasskey).toHaveBeenCalledTimes(1))
  expect(screen.queryByRole('alert')).toBeNull()

  fakeAuth().state.nextPasskeyResult = {
    code: 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED',
    message: 'Previously registered',
  }
  await user.click(screen.getByRole('button', { name: 'Add a passkey' }))
  expect(
    await screen.findByText('This device already has a passkey for your account.'),
  ).toBeInTheDocument()
})

it('shows a later failure even after a cancelled add', async () => {
  const user = userEvent.setup()
  fakeAuth().state.passkeys = [
    {
      id: 'passkey-1',
      name: 'Work laptop',
      userId: OWNER.id,
      credentialID: 'credential-1',
      publicKey: 'public-key',
      counter: 0,
      deviceType: 'singleDevice',
      backedUp: false,
      createdAt: new Date('2026-12-01T09:00:00Z'),
    },
  ]
  renderCard()
  fakeAuth().state.nextPasskeyResult = 'cancelled'
  await user.click(await screen.findByRole('button', { name: 'Add a passkey' }))
  await vi.waitFor(() => expect(fakeAuth().passkey.addPasskey).toHaveBeenCalledTimes(1))
  fakeAuth().passkey.deletePasskey.mockImplementationOnce(() =>
    Promise.resolve({
      data: null,
      error: { code: 'PASSKEY_NOT_FOUND', message: 'Not found', status: 404 },
    }),
  )
  await user.click(screen.getByRole('button', { name: 'Remove Work laptop' }))
  await user.click(screen.getByRole('button', { name: 'Remove' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    "This passkey isn't saved for any Lumafoil account.",
  )
})

it('renames and removes a passkey', async () => {
  const user = userEvent.setup()
  fakeAuth().state.passkeys = [
    {
      id: 'passkey-1',
      name: 'Work laptop',
      userId: OWNER.id,
      credentialID: 'credential-1',
      publicKey: 'public-key',
      counter: 0,
      deviceType: 'singleDevice',
      backedUp: false,
      createdAt: new Date('2026-12-01T09:00:00Z'),
    },
  ]
  renderCard()
  expect(await screen.findByText('This device only')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Rename Work laptop' }))
  const field = screen.getByLabelText('Passkey name')
  await user.clear(field)
  await user.type(field, 'Studio Mac{Enter}')
  expect(await screen.findByText('Studio Mac')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Remove Studio Mac' }))
  expect(screen.getByText('Remove this passkey?')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Remove' }))
  expect(await screen.findByText('No passkeys yet.')).toBeInTheDocument()
})
