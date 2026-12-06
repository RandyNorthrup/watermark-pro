import { screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ApiTokenDto, ApiTokenListResponse } from '../../../shared/api-tokens'
import { HTTP_STATUS } from '../../../shared/constants'
import { OWNER, seedOwnerWorkspace } from '../../test-support/fake-auth-client'
import { fakeAuth, installFakeAuth } from '../../test-support/fake-auth-module'
import { renderApp } from '../../test-support/render-app'
import { requestUrl } from '../../test-support/request-url'

vi.mock('../../lib/auth-client', () => import('../../test-support/fake-auth-module'))

interface ApiCall {
  url: URL
  method: string
  body: unknown
}

function sampleToken(overrides: Partial<ApiTokenDto> = {}): ApiTokenDto {
  return {
    id: 'tok-1',
    organizationId: 'org-1',
    name: 'Studio Automation',
    keyPrefix: 'lf_live_aaaaaa',
    scopes: ['workspace:read', 'presets:read'],
    createdByUserId: OWNER.id,
    createdByName: OWNER.name,
    createdAt: '2026-12-01T10:00:00.000Z',
    expiresAt: '2027-03-01T10:00:00.000Z',
    lastUsedAt: null,
    revokedAt: null,
    status: 'active',
    ...overrides,
  }
}

const TEST_REVEALED_SECRET = ['lf_live', 'bbbbbb', 'example'].join('_')

function installApiTokensMock(initial: Partial<ApiTokenListResponse> = {}) {
  const recorded: ApiCall[] = []
  let tokens: ApiTokenDto[] = initial.tokens ?? [sampleToken()]
  const isEnabled = initial.isEnabled ?? true
  const eligiblePlan = initial.eligiblePlan === undefined ? 'pro' : initial.eligiblePlan
  const maxActiveTokens = initial.maxActiveTokens ?? 5
  const allowedScopes = initial.allowedScopes ?? [
    'workspace:read',
    'presets:read',
    'presets:write',
    'photos:write',
  ]

  function handleFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
    const method = init.method ?? 'GET'
    const url = new URL(requestUrl(input), window.location.origin)
    const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : null
    recorded.push({ url, method, body })

    if (method === 'GET' && url.pathname.endsWith('/api-tokens')) {
      const payload: ApiTokenListResponse = {
        isEnabled,
        eligiblePlan,
        maxActiveTokens,
        allowedScopes,
        tokens,
      }
      return Promise.resolve(Response.json(payload))
    }

    if (method === 'POST' && url.pathname.endsWith('/api-tokens')) {
      const created = sampleToken({
        id: 'tok-2',
        name: 'Codex Agent',
        keyPrefix: 'lf_live_bbbbbb',
        scopes: ['workspace:read', 'presets:read', 'photos:write'],
      })
      tokens = [created, ...tokens]
      return Promise.resolve(
        Response.json(
          { token: created, secret: TEST_REVEALED_SECRET },
          { status: HTTP_STATUS.created },
        ),
      )
    }

    if (method === 'DELETE' && url.pathname.includes('/api-tokens/')) {
      const id = url.pathname.split('/').at(-1)
      tokens = tokens.map((item) =>
        item.id === id
          ? { ...item, status: 'revoked', revokedAt: '2026-12-05T12:00:00.000Z' }
          : item,
      )
      return Promise.resolve(new Response(null, { status: HTTP_STATUS.noContent }))
    }

    return Promise.reject(new Error(`unexpected fetch ${method} ${url.href}`))
  }

  vi.stubGlobal('fetch', vi.fn(handleFetch))
  return recorded
}

beforeEach(() => {
  installFakeAuth()
  seedOwnerWorkspace(fakeAuth())
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('api access page', () => {
  it('creates a token, reveals the secret once into MCP snippets, and revokes tokens', async () => {
    const user = userEvent.setup()
    const calls = installApiTokensMock()
    renderApp('/app/api-access')

    expect(await screen.findByText('Studio Automation')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Token name'), 'Codex Agent')
    await user.click(screen.getByLabelText('photos:write'))
    await user.click(screen.getByRole('button', { name: 'Create token' }))

    expect(await screen.findByText(TEST_REVEALED_SECRET)).toBeInTheDocument()
    expect(
      calls.some(
        (call) =>
          call.method === 'POST' &&
          JSON.stringify(call.body).includes('"name":"Codex Agent"') &&
          JSON.stringify(call.body).includes('"photos:write"'),
      ),
    ).toBe(true)

    // The one-time secret and custom allowed directory flow into the active MCP snippet.
    const dirInput = screen.getByLabelText('Allowed local folder (--allowed-dir)')
    await user.clear(dirInput)
    await user.type(dirInput, '/Users/photographer/Shoots')
    await user.click(screen.getByRole('tab', { name: 'Codex CLI' }))
    const codeBlock = screen.getByText(/\[mcp_servers\.lumafoil\]/)
    expect(codeBlock.textContent).toContain('/Users/photographer/Shoots')
    expect(codeBlock.textContent).toContain(TEST_REVEALED_SECRET)

    await user.click(screen.getByRole('button', { name: 'I have saved this token' }))
    expect(screen.queryByText(TEST_REVEALED_SECRET)).not.toBeInTheDocument()

    const revokeButtons = screen.getAllByRole('button', { name: 'Revoke' })
    const firstRevoke = revokeButtons[0]
    expect(firstRevoke).toBeDefined()
    if (firstRevoke !== undefined) {
      await user.click(firstRevoke)
    }

    await waitFor(() =>
      expect(
        calls.some((call) => call.method === 'DELETE' && call.url.pathname.endsWith('/tok-2')),
      ).toBe(true),
    )
    expect(await screen.findByText('Revoked')).toBeInTheDocument()
  })

  it('validates missing name or scopes without calling the API', async () => {
    const user = userEvent.setup()
    const calls = installApiTokensMock()
    renderApp('/app/api-access')

    await screen.findByText('Studio Automation')
    await user.click(screen.getByRole('button', { name: 'Create token' }))
    expect(screen.getByText('Enter a token name between 1 and 60 characters.')).toBeInTheDocument()
    const tokenPosts = () =>
      calls.filter((call) => call.method === 'POST' && call.url.pathname.endsWith('/api-tokens'))
    expect(tokenPosts()).toHaveLength(0)

    await user.click(screen.getByLabelText('workspace:read'))
    await user.click(screen.getByLabelText('presets:read'))
    await user.click(screen.getByRole('button', { name: 'Create token' }))
    expect(screen.getByText('Select at least one permission scope.')).toBeInTheDocument()
    expect(tokenPosts()).toHaveLength(0)
  })

  it('hides token creation when API access is closed or the plan is ineligible', async () => {
    installApiTokensMock({ isEnabled: false, eligiblePlan: null, tokens: [] })
    const { unmount } = renderApp('/app/api-access')
    expect(
      await screen.findByText(
        'API and agent access is currently restricted to owner testing until public launch.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create token' })).not.toBeInTheDocument()
    unmount()

    installApiTokensMock({ isEnabled: true, eligiblePlan: null, tokens: [] })
    renderApp('/app/api-access')
    expect(
      await screen.findByText(
        'Workspace API tokens and @lumafoil/mcp require an active Pro or Team workspace plan.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create token' })).not.toBeInTheDocument()
  })
})
