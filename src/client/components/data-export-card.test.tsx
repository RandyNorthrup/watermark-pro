import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { ACCOUNT_EXPORT_FILE_PREFIX } from '../../shared/constants'
import { setOfflineUser } from '../lib/offline-context'
import { downloads } from '../test-support/fake-download'
import { DataExportCard } from './data-export-card'

vi.mock('../lib/download', () => import('../test-support/fake-download'))

beforeEach(() => {
  setOfflineUser('user-1')
})

afterEach(() => {
  setOfflineUser(null)
  vi.unstubAllGlobals()
})

function renderCard() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <DataExportCard />
    </QueryClientProvider>,
  )
}

it('downloads the account data as a dated JSON file', async () => {
  const fetcher = vi.fn<typeof fetch>(() =>
    Promise.resolve(Response.json({ format: 'lumafoil-account-export' })),
  )
  vi.stubGlobal('fetch', fetcher)
  const user = userEvent.setup()
  renderCard()
  await user.click(screen.getByRole('button', { name: 'Download your data' }))
  expect(await screen.findByText('Your data was downloaded.')).toBeInTheDocument()
  expect(fetcher).toHaveBeenCalledWith(
    '/api/me/export',
    expect.objectContaining({ method: 'POST' }),
  )
  const [blob, name] = downloads.mock.lastCall ?? []
  expect(name).toMatch(new RegExp(`^${ACCOUNT_EXPORT_FILE_PREFIX}-\\d{4}-\\d{2}-\\d{2}\\.json$`))
  expect(await blob?.text()).toContain('lumafoil-account-export')
})

it('explains a refusal', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(() =>
      Promise.resolve(Response.json({ error: 'rate_limited' }, { status: 429 })),
    ),
  )
  const user = userEvent.setup()
  renderCard()
  await user.click(screen.getByRole('button', { name: 'Download your data' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(screen.queryByText('Your data was downloaded.')).toBeNull()
})

it('saves nothing when another account takes over before the file arrives', async () => {
  const body: { controller: ReadableStreamDefaultController<Uint8Array> | null } = {
    controller: null,
  }
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      body.controller = controller
    },
  })
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(() => Promise.resolve(new Response(stream, { status: 200 }))),
  )
  downloads.mockClear()
  const user = userEvent.setup()
  renderCard()
  await user.click(screen.getByRole('button', { name: 'Download your data' }))
  await vi.waitFor(() => expect(body.controller).not.toBeNull())
  setOfflineUser('user-2')
  body.controller?.enqueue(new TextEncoder().encode('{"format":"lumafoil-account-export"}'))
  body.controller?.close()
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(downloads).not.toHaveBeenCalled()
})
