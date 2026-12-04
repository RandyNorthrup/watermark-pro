import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'

import { fakeAuth, installFakeAuth } from '../test-support/fake-auth-module'
import { SessionsCard } from './sessions-card'

vi.mock('../lib/auth-client', () => import('../test-support/fake-auth-module'))

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const WINDOWS_CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const MAC_FIREFOX =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:133.0) Gecko/20100101 Firefox/133.0'

function session(id: string, userAgent: string | null, updatedAt: string) {
  return {
    id,
    token: `${id}-token`,
    userId: 'user-1',
    userAgent,
    createdAt: new Date('2026-11-01T09:00:00Z'),
    updatedAt: new Date(updatedAt),
    expiresAt: new Date('2027-01-01T00:00:00Z'),
  }
}

beforeEach(() => {
  installFakeAuth()
  fakeAuth().state.sessions = [
    session('session-2', WINDOWS_CHROME, '2026-12-01T10:00:00Z'),
    session('session-1', MAC_FIREFOX, '2026-12-03T10:00:00Z'),
    session('session-3', IPHONE, '2026-12-02T10:00:00Z'),
  ]
})

function renderCard() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <SessionsCard userId="user-1" currentSessionId="session-1" />
    </QueryClientProvider>,
  )
}

it('lists this device first, then the others by latest activity, by device name', async () => {
  renderCard()
  const list = await screen.findByRole('list', { name: 'Signed-in devices' })
  const rows = within(list).getAllByRole('listitem')
  expect(rows.map((row) => row.querySelector('p')?.textContent)).toEqual([
    'Firefox on macOS',
    'Safari on iPhone',
    'Chrome on Windows',
  ])
  expect(within(rows[0] ?? list).getByText('This device')).toBeInTheDocument()
  expect(within(rows[0] ?? list).queryByRole('button')).not.toBeInTheDocument()
})

it('signs out one other device, then all the rest, never this one', async () => {
  const user = userEvent.setup()
  renderCard()
  await user.click(await screen.findByRole('button', { name: 'Sign out Safari on iPhone' }))
  expect(fakeAuth().revokeSession).toHaveBeenCalledWith({ token: 'session-3-token' })
  await waitFor(() => expect(screen.queryByText('Safari on iPhone')).not.toBeInTheDocument())
  await user.click(screen.getByRole('button', { name: 'Sign out of all other devices' }))
  expect(fakeAuth().revokeOtherSessions).toHaveBeenCalledOnce()
  await waitFor(() => expect(screen.queryByText('Chrome on Windows')).not.toBeInTheDocument())
  expect(screen.getByText('Firefox on macOS')).toBeInTheDocument()
  expect(
    screen.queryByRole('button', { name: 'Sign out of all other devices' }),
  ).not.toBeInTheDocument()
})

it('reports a failed load instead of an empty list', async () => {
  fakeAuth().listSessions.mockResolvedValueOnce({
    data: null,
    error: { message: 'Sessions unavailable', code: 'FAILED', status: 500 },
  })
  renderCard()
  expect(await screen.findByRole('alert')).toHaveTextContent('Sessions unavailable')
})
