import { screen, waitFor, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  OWNER,
  seedOwnerWorkspace,
  seedViewerWorkspace,
  VIEWER,
} from '../../test-support/fake-auth-client'
import { fakeAuth, installFakeAuth } from '../../test-support/fake-auth-module'
import { installLibraryApi } from '../../test-support/fake-library-api'
import { renderApp } from '../../test-support/render-app'

vi.mock('../../lib/auth-client', () => import('../../test-support/fake-auth-module'))

const SWITCH = { name: 'Require Two-Step Sign-In Or A Passkey' }

beforeEach(() => {
  installFakeAuth()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

async function policySection() {
  return await screen.findByRole('region', { name: 'Sign-In Requirement' })
}

describe('workspace sign-in policy on the members page', () => {
  it('asks an owner whose session is not strong to sign in with one first, linking to Account settings', async () => {
    const user = userEvent.setup()
    seedOwnerWorkspace(fakeAuth())
    installLibraryApi()
    const { router } = renderApp('/app/members')
    const section = await policySection()
    const toggle = await within(section).findByRole('switch', SWITCH)
    expect(toggle).toBeDisabled()
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    expect(
      within(section).getByText(
        /To turn this on, sign in with a passkey or your authenticator code/,
      ),
    ).toBeInTheDocument()
    await user.click(within(section).getByRole('link', { name: 'Open Account Settings' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/app/account'))
  })

  it('lets an owner who meets it turn it on and off', async () => {
    const user = userEvent.setup()
    const organization = seedOwnerWorkspace(fakeAuth())
    const api = installLibraryApi()
    api.access.strongSignInUsers.add(OWNER.id)
    renderApp('/app/members')
    const section = await policySection()
    const toggle = await within(section).findByRole('switch', SWITCH)
    expect(toggle).toBeEnabled()
    expect(within(section).queryByRole('link')).not.toBeInTheDocument()
    await user.click(toggle)
    expect(
      await within(section).findByText(
        'Members now need to sign in with a passkey or an authenticator code to open this workspace.',
      ),
    ).toBeInTheDocument()
    expect(toggle).toHaveAttribute('aria-checked', 'true')
    expect(api.access.requiresStrongSignIn.has(organization.id)).toBe(true)
    await user.click(toggle)
    expect(
      await within(section).findByText(
        'Members can open this workspace with any sign-in method again.',
      ),
    ).toBeInTheDocument()
    expect(api.access.requiresStrongSignIn.has(organization.id)).toBe(false)
  })

  it('shows the server refusal when the owner no longer meets it', async () => {
    const user = userEvent.setup()
    seedOwnerWorkspace(fakeAuth())
    const api = installLibraryApi()
    api.access.strongSignInUsers.add(OWNER.id)
    renderApp('/app/members')
    const toggle = await within(await policySection()).findByRole('switch', SWITCH)
    api.access.strongSignInUsers.delete(OWNER.id)
    await user.click(toggle)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'To require this, sign in with a passkey or your authenticator code first.',
    )
    expect(toggle).toHaveAttribute('aria-checked', 'false')
  })

  it('shows a member the setting read-only', async () => {
    const organization = seedViewerWorkspace(fakeAuth())
    const api = installLibraryApi()
    api.access.requiresStrongSignIn.add(organization.id)
    api.access.strongSignInUsers.add(VIEWER.id)
    renderApp('/app/members')
    const section = await policySection()
    const toggle = await within(section).findByRole('switch', SWITCH)
    expect(toggle).toBeDisabled()
    expect(toggle).toHaveAttribute('aria-checked', 'true')
    expect(
      within(section).getByText('Only the workspace owner or an admin can change this.'),
    ).toBeInTheDocument()
  })

  it('rechecks eligibility when the person comes back after signing in strongly', async () => {
    seedOwnerWorkspace(fakeAuth())
    const api = installLibraryApi()
    const { router } = renderApp('/app/members')
    const toggle = await within(await policySection()).findByRole('switch', SWITCH)
    expect(toggle).toBeDisabled()
    api.access.strongSignInUsers.add(OWNER.id)
    await router.navigate({ to: '/app/account' })
    await waitFor(() => expect(router.state.location.pathname).toBe('/app/account'))
    await router.navigate({ to: '/app/members' })
    const refreshed = await within(await policySection()).findByRole('switch', SWITCH)
    await waitFor(() => expect(refreshed).toBeEnabled())
  })

  it('explains the refusal to a member whose session is not strong', async () => {
    const organization = seedViewerWorkspace(fakeAuth())
    const api = installLibraryApi()
    api.access.requiresStrongSignIn.add(organization.id)
    renderApp('/app/members')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Manage Access')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This workspace requires signing in with a passkey or an authenticator code. Sign out, then sign in again with your passkey or authenticator code.',
    )
    expect(screen.queryByRole('region', { name: 'Sign-In Requirement' })).not.toBeInTheDocument()
  })
})
