import { act, screen, waitFor, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { siteInvitationRequestSchema, type SiteInvitationDto } from '../../../shared/api-accounts'
import {
  makeMember,
  makeOrganization,
  seedOwnerWorkspace,
  OWNER,
} from '../../test-support/fake-auth-client'
import { fakeAuth, installFakeAuth } from '../../test-support/fake-auth-module'
import { installLibraryApi } from '../../test-support/fake-library-api'
import { renderApp } from '../../test-support/render-app'
import { requestUrl } from '../../test-support/request-url'

vi.mock('../../lib/auth-client', () => import('../../test-support/fake-auth-module'))

const INVITATION: SiteInvitationDto = {
  id: 'own-invitation',
  email: 'friend@example.test',
  role: 'user',
  status: 'pending',
  createdAt: '2026-09-08T00:00:00.000Z',
  expiresAt: '2026-09-15T00:00:00.000Z',
}

function invitationApi(hasFailure = false, referralResponse?: Promise<Response>) {
  const records: SiteInvitationDto[] = []
  const fetcher = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = requestUrl(input)
    if (url.startsWith('/api/me/referral-link'))
      return (
        referralResponse ??
        Promise.resolve(
          Response.json({
            url: 'https://lumafoil.com/signup?invitation=fixture-referral',
            acceptedAccounts: 0,
          }),
        )
      )
    if (!url.startsWith('/api/me/invitations'))
      throw new Error(`Unexpected fixture request: ${url}`)
    if (hasFailure)
      return Promise.resolve(Response.json({ error: 'rate_limited' }, { status: 429 }))
    if (init?.method === 'POST') {
      if (typeof init.body !== 'string') throw new TypeError('Invitation fixture expects JSON text')
      const request = siteInvitationRequestSchema.parse(JSON.parse(init.body))
      const invitation = { ...INVITATION, role: request.role }
      records.push(invitation)
      return Promise.resolve(Response.json(invitation, { status: 201 }))
    }
    if (init?.method === 'DELETE') {
      const invitation = records[0]
      if (invitation !== undefined) records[0] = { ...invitation, status: 'revoked' }
      return Promise.resolve(new Response(null, { status: 204 }))
    }
    return Promise.resolve(Response.json({ invitations: records }))
  })
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}

beforeEach(() => {
  installFakeAuth()
  seedOwnerWorkspace(fakeAuth())
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('site invitation page', () => {
  it.each(['owner', 'admin'] as const)(
    'lets the site %s invite an Admin while defaulting to User',
    async (role) => {
      fakeAuth().state.user = { ...OWNER, role }
      const fetcher = invitationApi()
      const user = userEvent.setup()
      renderApp('/app/invitations')
      const selector = await screen.findByRole('combobox', { name: 'Site role' })
      expect(selector).toHaveValue('user')
      expect(screen.queryByRole('option', { name: 'Owner' })).not.toBeInTheDocument()
      await user.selectOptions(selector, 'admin')
      await user.type(screen.getByLabelText('Email address'), INVITATION.email)
      await user.click(screen.getByRole('button', { name: 'Send invitation' }))
      await screen.findByText('Invitation sent. It expires in seven days.')
      expect(
        fetcher.mock.calls.some(
          ([url, init]) =>
            url === '/api/me/invitations' &&
            init?.body === JSON.stringify({ email: INVITATION.email, role: 'admin' }),
        ),
      ).toBe(true)
      expect(selector).toHaveValue('user')
      const row = screen.getByText(INVITATION.email).closest('li')
      if (row === null) throw new Error('Sent invitation row was not rendered')
      expect(within(row).getByText('Admin')).toBeInTheDocument()
    },
  )
  it('renders stable referral controls while loading without offering an unavailable link', async () => {
    const pending = Promise.withResolvers<Response>()
    invitationApi(false, pending.promise)
    renderApp('/app/invitations')
    await screen.findByRole('heading', { name: 'Invite people' })
    const link = screen.getByLabelText('Invitation link')
    const copy = screen.getByRole('button', { name: 'Copy link' })
    const rotate = screen.getByRole('button', { name: 'Create new link' })
    const revoke = screen.getByRole('button', { name: 'Disable link' })
    for (const control of [link, copy, rotate, revoke]) expect(control).toBeDisabled()
    expect(link).toHaveValue('')
    expect(screen.queryByText('Accounts created from your link: 0')).not.toBeInTheDocument()
    pending.resolve(
      Response.json({
        url: 'https://lumafoil.com/signup?invitation=fixture-referral',
        acceptedAccounts: 3,
      }),
    )
    await screen.findByText('Accounts created from your link: 3')
    for (const control of [link, copy, rotate, revoke]) expect(control).toBeEnabled()
    expect(screen.getByLabelText('Invitation link')).toBe(link)
    expect(link).toHaveValue('https://lumafoil.com/signup?invitation=fixture-referral')
  })

  it('keeps failed referral controls disabled and offers no empty-link action', async () => {
    const fetcher = invitationApi(
      false,
      Promise.resolve(Response.json({ error: 'forbidden' }, { status: 403 })),
    )
    const user = userEvent.setup()
    renderApp('/app/invitations')
    await screen.findByRole('alert')
    expect(screen.getByLabelText('Invitation link')).toBeDisabled()
    for (const name of ['Copy link', 'Create new link', 'Disable link']) {
      const control = screen.getByRole('button', { name })
      expect(control).toBeDisabled()
      await user.click(control)
    }
    expect(fetcher.mock.calls.some(([input]) => requestUrl(input).endsWith('/rotate'))).toBe(false)
  })

  it('keeps a disabled link visible while allowing its owner to create a replacement', async () => {
    invitationApi(false, Promise.resolve(Response.json({ url: null, acceptedAccounts: 2 })))
    renderApp('/app/invitations')
    await screen.findByText('Accounts created from your link: 2')
    expect(screen.getByLabelText('Invitation link')).toBeDisabled()
    expect(screen.getByPlaceholderText('This link is disabled.')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Disable link' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Create new link' })).toBeEnabled()
  })

  it('explains isolation, validates email, sends and revokes only account-scoped invitations', async () => {
    const fetcher = invitationApi()
    const user = userEvent.setup()
    const { queryClient } = renderApp('/app/invitations')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Invite people')
    expect(screen.queryByRole('combobox', { name: 'Site role' })).not.toBeInTheDocument()
    expect(screen.getByText(/shares none of your photos/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Send invitation' }))
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(
      fetcher.mock.calls.some(
        ([url, init]) => url === '/api/me/invitations' && init?.method === 'POST',
      ),
    ).toBe(false)
    await user.type(screen.getByLabelText('Email address'), INVITATION.email)
    await user.click(screen.getByRole('button', { name: 'Send invitation' }))
    expect(
      await screen.findByText('Invitation sent. It expires in seven days.'),
    ).toBeInTheDocument()
    expect(queryClient.getQueryData(['site-invitations', OWNER.id])).toEqual({
      invitations: [INVITATION],
    })
    expect(
      fetcher.mock.calls.some(
        ([url, init]) =>
          url === '/api/me/invitations' &&
          init?.body === JSON.stringify({ email: INVITATION.email, role: 'user' }),
      ),
    ).toBe(true)
    await user.click(
      screen.getByRole('button', { name: `Revoke invitation to ${INVITATION.email}` }),
    )
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: `Revoke invitation to ${INVITATION.email}` }),
      ).toBeNull()
    })
    expect(screen.getByText(/Revoked/)).toBeInTheDocument()
  })
  it('shows failures and never presents an unsent invitation as sent', async () => {
    invitationApi(true)
    const user = userEvent.setup()
    renderApp('/app/invitations')
    await user.type(await screen.findByLabelText('Email address'), INVITATION.email)
    await user.click(screen.getByRole('button', { name: 'Send invitation' }))
    await waitFor(() => {
      expect(screen.getAllByRole('alert').length).toBeGreaterThan(0)
    })
    expect(screen.queryByText('Invitation sent. It expires in seven days.')).toBeNull()
  })
  it('keeps personal workspace sharing separate from site admission', async () => {
    const user = userEvent.setup()
    const state = fakeAuth().state
    const personalId = `personal-${OWNER.id}`
    const organization = makeOrganization(personalId, 'My workspace', personalId)
    organization.members = [makeMember(personalId, OWNER, 'owner')]
    state.organizations = [organization]
    state.activeOrganizationId = organization.id
    const api = installLibraryApi()
    const { router } = renderApp('/app/members')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Manage Access')
    await screen.findByRole('heading', { name: 'People With Access' })
    expect(organization.members.map((member) => member.userId)).toEqual([OWNER.id])
    expect(
      screen.getByText(
        'Only people granted access can open this workspace. Other workspaces remain private.',
      ),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Create Link' }))
    const workspaceLink = await screen.findByRole('textbox', { name: 'Invitation Link' })
    expect(workspaceLink.getAttribute('value')).toContain('/workspace-invitation/')
    expect(api.access.links.get(personalId)?.[0]).toMatchObject({
      role: 'viewer',
      email: null,
      status: 'pending',
    })
    expect(organization.members.map((member) => member.userId)).toEqual([OWNER.id])
    expect(
      vi
        .mocked(fetch)
        .mock.calls.some(([input]) => requestUrl(input).startsWith('/api/me/invitations')),
    ).toBe(false)

    const siteRequests = invitationApi()
    await act(async () => {
      await router.navigate({ to: '/app/invitations' })
    })
    await user.type(await screen.findByLabelText('Email address'), INVITATION.email)
    await user.click(screen.getByRole('button', { name: 'Send invitation' }))
    await screen.findByText('Invitation sent. It expires in seven days.')
    expect(
      siteRequests.mock.calls.some(
        ([input, init]) => requestUrl(input) === '/api/me/invitations' && init?.method === 'POST',
      ),
    ).toBe(true)
    expect(siteRequests.mock.calls.some(([input]) => requestUrl(input).includes('/access/'))).toBe(
      false,
    )
    expect(organization.members.map((member) => member.userId)).toEqual([OWNER.id])
    expect(api.access.links.get(personalId)).toHaveLength(1)
  })
})
