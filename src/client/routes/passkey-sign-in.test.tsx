import { screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { seedOwnerWorkspace } from '../test-support/fake-auth-client'
import { fakeAuth, installFakeAuth } from '../test-support/fake-auth-module'
import { installLibraryApi } from '../test-support/fake-library-api'
import { renderApp } from '../test-support/render-app'

vi.mock('../lib/auth-client', () => import('../test-support/fake-auth-module'))

/** jsdom has no WebAuthn; stand in for a browser that has it. */
function installWebAuthn({ hasAutofill }: { hasAutofill: boolean }) {
  const credential = Object.assign(vi.fn(), {
    isConditionalMediationAvailable: () => Promise.resolve(hasAutofill),
  })
  vi.stubGlobal('PublicKeyCredential', credential)
}

beforeEach(() => {
  installFakeAuth()
  installLibraryApi()
  const seeded = fakeAuth()
  seedOwnerWorkspace(seeded)
  seeded.state.user = null
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('passkey sign-in', () => {
  it('signs in with a passkey and no password', async () => {
    installWebAuthn({ hasAutofill: false })
    const user = userEvent.setup()
    const { router } = renderApp('/login?redirect=/app/account')
    await user.click(await screen.findByRole('button', { name: 'Sign in with a passkey' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/app/account'))
    expect(fakeAuth().signIn.passkey).toHaveBeenCalledWith({ autoFill: false })
  })

  it('offers passkeys in the email autofill when the browser supports it', async () => {
    installWebAuthn({ hasAutofill: true })
    fakeAuth().state.nextPasskeyResult = 'cancelled'
    renderApp('/login')
    expect(await screen.findByLabelText('Email')).toHaveAttribute('autocomplete', 'email webauthn')
    await waitFor(() => expect(fakeAuth().signIn.passkey).toHaveBeenCalledWith({ autoFill: true }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('explains a passkey this site does not know', async () => {
    installWebAuthn({ hasAutofill: false })
    fakeAuth().state.nextPasskeyResult = { code: 'PASSKEY_NOT_FOUND', message: 'Not found' }
    const user = userEvent.setup()
    renderApp('/login')
    await user.click(await screen.findByRole('button', { name: 'Sign in with a passkey' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "This passkey isn't saved for any Lumafoil account.",
    )
  })

  it('reports a failed request instead of silently resetting', async () => {
    installWebAuthn({ hasAutofill: false })
    fakeAuth().signIn.passkey.mockImplementationOnce(() =>
      Promise.reject(new Error('The connection dropped.')),
    )
    const user = userEvent.setup()
    renderApp('/login')
    await user.click(await screen.findByRole('button', { name: 'Sign in with a passkey' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The connection dropped.')
  })

  it('asks again when a late autofill request aborted the button prompt', async () => {
    installWebAuthn({ hasAutofill: false })
    fakeAuth().state.nextPasskeyResult = { code: 'ERROR_CEREMONY_ABORTED', message: 'Aborted' }
    const user = userEvent.setup()
    const { router } = renderApp('/login?redirect=/app/account')
    await user.click(await screen.findByRole('button', { name: 'Sign in with a passkey' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/app/account'))
    expect(fakeAuth().signIn.passkey).toHaveBeenCalledTimes(2)
  })

  it('hides the option where the browser has no passkeys', async () => {
    renderApp('/login')
    await screen.findByLabelText('Email')
    expect(screen.queryByRole('button', { name: 'Sign in with a passkey' })).toBeNull()
  })
})
