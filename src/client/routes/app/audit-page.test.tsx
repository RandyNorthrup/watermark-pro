import { screen, waitFor, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AUDIT_PAGE_SIZE, HTTP_STATUS } from '../../../shared/constants'
import { OWNER, seedOwnerWorkspace } from '../../test-support/fake-auth-client'
import { fakeAuth, installFakeAuth } from '../../test-support/fake-auth-module'
import { downloads } from '../../test-support/fake-download'
import { renderApp } from '../../test-support/render-app'
import { requestUrl } from '../../test-support/request-url'

vi.mock('../../lib/auth-client', () => import('../../test-support/fake-auth-module'))
vi.mock('../../lib/download', () => import('../../test-support/fake-download'))

function entry(index: number, action = 'photo.uploaded') {
  return {
    id: `entry-${String(index)}`,
    organizationId: 'org-1',
    actorUserId: OWNER.id,
    actorName: OWNER.name,
    action,
    targetType: 'photo',
    targetId: `photo-${String(index)}`,
    metadata: null,
    createdAt: new Date(Date.UTC(2026, 10, 30) - index * 1000).toISOString(),
  }
}

interface Call {
  url: URL
  method: string
  body: unknown
}

/** Serves the audit list in two pages and records every request. */
function installAuditApi(options: { exportStatus?: number } = {}) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = new URL(requestUrl(input), window.location.origin)
      const method = init.method ?? 'GET'
      const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : null
      calls.push({ url, method, body })
      if (url.pathname.endsWith('/audit/export')) {
        const status = options.exportStatus ?? HTTP_STATUS.ok
        return Promise.resolve(
          status === HTTP_STATUS.ok
            ? new Response('"createdAt"\r\n', {
                headers: {
                  'content-type': 'text/csv; charset=utf-8',
                  'content-disposition': 'attachment; filename="lumafoil-audit-log-2026-12-04.csv"',
                },
              })
            : Response.json({ error: 'recent_authentication_required' }, { status }),
        )
      }
      if (url.pathname.endsWith('/audit')) {
        if (url.searchParams.get('action') === 'member.')
          return Promise.resolve(Response.json({ entries: [], nextCursor: null }))
        const isSecondPage = url.searchParams.get('cursor') === 'page-2'
        const entries = isSecondPage
          ? [entry(AUDIT_PAGE_SIZE, 'share.created')]
          : Array.from({ length: AUDIT_PAGE_SIZE }, (_, index) => entry(index))
        return Promise.resolve(
          Response.json({ entries, nextCursor: isSecondPage ? null : 'page-2' }),
        )
      }
      return Promise.reject(new Error(`unexpected fetch ${url.href}`))
    }),
  )
  return calls
}

beforeEach(() => {
  installFakeAuth()
  seedOwnerWorkspace(fakeAuth())
  downloads.mockClear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('audit page paging', () => {
  it('loads older entries with the server cursor until the last page', async () => {
    const user = userEvent.setup()
    const calls = installAuditApi()
    renderApp('/app/audit')
    const table = await screen.findByRole('table')
    expect(within(table).getAllByRole('row')).toHaveLength(AUDIT_PAGE_SIZE + 1)
    expect(within(table).queryByText('share.created')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Load older entries' }))
    expect(await within(table).findByText('share.created')).toBeInTheDocument()
    expect(within(table).getAllByRole('row')).toHaveLength(AUDIT_PAGE_SIZE + 2)
    expect(calls.map((call) => call.url.searchParams.get('cursor'))).toEqual([null, 'page-2'])
    expect(screen.queryByRole('button', { name: 'Load older entries' })).not.toBeInTheDocument()
  })
})

describe('audit page filters', () => {
  it('sends the action prefix and the chosen days as an inclusive range', async () => {
    const user = userEvent.setup()
    const calls = installAuditApi()
    renderApp('/app/audit')
    await screen.findByRole('table')

    await user.type(screen.getByLabelText('Action starts with'), ' Share. ')
    await user.type(screen.getByLabelText('From'), '2026-11-01')
    await user.type(screen.getByLabelText('To'), '2026-11-30')
    await user.click(screen.getByRole('button', { name: 'Apply filters' }))
    await waitFor(() =>
      expect(calls.some((call) => call.url.searchParams.get('action') === 'share.')).toBe(true),
    )
    const params = calls.find((call) => call.url.searchParams.get('action') === 'share.')?.url
      .searchParams
    expect(params?.get('action')).toBe('share.')
    expect(params?.get('from')).toBe(new Date(2026, 10, 1).toISOString())
    expect(params?.get('before')).toBe(new Date(2026, 11, 1).toISOString())
    expect(params?.has('cursor')).toBe(false)
  })

  it('says when nothing matches, and clearing the filters returns to the whole history', async () => {
    const user = userEvent.setup()
    const calls = installAuditApi()
    renderApp('/app/audit')
    await screen.findByRole('table')
    await user.type(screen.getByLabelText('Action starts with'), 'member.')
    await user.click(screen.getByRole('button', { name: 'Apply filters' }))
    expect(await screen.findByText('No entries match these filters.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    const table = await screen.findByRole('table')
    expect(within(table).getAllByRole('row')).toHaveLength(AUDIT_PAGE_SIZE + 1)
    expect(screen.queryByText('No entries match these filters.')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Action starts with')).toHaveValue('')
    expect(calls.some((call) => call.url.searchParams.get('action') === 'member.')).toBe(true)
  })

  it('explains an invalid action or range without asking the server', async () => {
    const user = userEvent.setup()
    const calls = installAuditApi()
    renderApp('/app/audit')
    await screen.findByRole('table')

    await user.type(screen.getByLabelText('Action starts with'), 'photo uploaded')
    await user.click(screen.getByRole('button', { name: 'Apply filters' }))
    expect(await screen.findByText(/Use only the letters a–z/)).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Action starts with'))
    await user.type(screen.getByLabelText('From'), '2026-11-30')
    await user.type(screen.getByLabelText('To'), '2026-11-01')
    await user.click(screen.getByRole('button', { name: 'Apply filters' }))
    expect(
      await screen.findByText('The end date must be on or after the start date.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Use only the letters a–z/)).not.toBeInTheDocument()
    expect(calls.some((call) => call.url.search !== '')).toBe(false)
  })
})

describe('audit page export', () => {
  it('posts the format with the applied filters and saves the named file', async () => {
    const user = userEvent.setup()
    const calls = installAuditApi()
    renderApp('/app/audit')
    await screen.findByRole('table')
    await user.type(screen.getByLabelText('Action starts with'), 'photo.')
    await user.click(screen.getByRole('button', { name: 'Apply filters' }))
    await waitFor(() =>
      expect(calls.some((call) => call.url.searchParams.get('action') === 'photo.')).toBe(true),
    )

    await user.click(screen.getByRole('button', { name: 'Export CSV' }))
    await waitFor(() => expect(downloads).toHaveBeenCalledTimes(1))
    const request = calls.find((call) => call.url.pathname.endsWith('/audit/export'))
    expect(request?.method).toBe('POST')
    expect(request?.url.pathname).toBe('/api/orgs/org-1/audit/export')
    expect(request?.body).toEqual({ format: 'csv', action: 'photo.' })
    const [blob, fileName] = downloads.mock.calls[0] ?? []
    expect(fileName).toBe('lumafoil-audit-log-2026-12-04.csv')
    expect(await blob?.text()).toBe('"createdAt"\r\n')
    expect(screen.getByRole('button', { name: 'Export JSON' })).toBeEnabled()
  })

  it('asks for a fresh sign-in and saves nothing when the server requires it', async () => {
    const user = userEvent.setup()
    installAuditApi({ exportStatus: HTTP_STATUS.forbidden })
    renderApp('/app/audit')
    await screen.findByRole('table')
    await user.click(screen.getByRole('button', { name: 'Export JSON' }))

    expect(await screen.findByRole('dialog', { name: 'Sign in again' })).toBeInTheDocument()
    expect(screen.getByText('Could not export the audit log')).toBeInTheDocument()
    expect(downloads).not.toHaveBeenCalled()
  })
})
