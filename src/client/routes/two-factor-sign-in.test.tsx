import { screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { FAKE_TOTP_CODE, seedOwnerWorkspace } from '../test-support/fake-auth-client'
import { fakeAuth, installFakeAuth } from '../test-support/fake-auth-module'
import { installLibraryApi } from '../test-support/fake-library-api'
import { renderApp } from '../test-support/render-app'

vi.mock('../lib/auth-client', () => import('../test-support/fake-auth-module'))

const EMAIL = 'olivia@example.test'

beforeEach(() => {
  installFakeAuth()
  installLibraryApi()
  const seeded = fakeAuth()
  seedOwnerWorkspace(seeded)
  seeded.state.user = null
  seeded.state.twoFactor.isEnabled = true
  seeded.state.twoFactor.backupCodes = ['A0000-CODE', 'A0001-CODE']
})

async function enterPassword(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Email'), EMAIL)
  await user.type(screen.getByLabelText('Password'), 'correct horse battery')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  await screen.findByRole('heading', { name: 'Enter your sign-in code' })
}

describe('two-step sign-in', () => {
  it('asks for the authenticator code after the password, then signs in', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/login?redirect=/app/account')
    await enterPassword(user)
    expect(fakeAuth().state.user).toBeNull()
    await user.type(screen.getByLabelText('6-digit code'), '111111')
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("That code isn't right")
    await user.clear(screen.getByLabelText('6-digit code'))
    await user.type(screen.getByLabelText('6-digit code'), FAKE_TOTP_CODE)
    await user.click(
      screen.getByRole('switch', { name: "Don't ask again on this device for 30 days" }),
    )
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/app/account'))
    expect(fakeAuth().twoFactor.verifyTotp).toHaveBeenLastCalledWith({
      code: FAKE_TOTP_CODE,
      trustDevice: true,
    })
  })

  it('accepts a backup code once', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/login')
    await enterPassword(user)
    await user.click(screen.getByRole('button', { name: 'Use a backup code' }))
    await user.type(screen.getByLabelText('Backup code'), 'A0001-CODE')
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    await waitFor(() => expect(router.state.location.pathname).not.toBe('/login'))
    expect(fakeAuth().state.twoFactor.backupCodes).toEqual(['A0000-CODE'])
  })

  it('goes back to the password form', async () => {
    const user = userEvent.setup()
    renderApp('/login')
    await enterPassword(user)
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(await screen.findByLabelText('Password')).toHaveValue('')
    expect(screen.getByLabelText('Email')).toHaveValue(EMAIL)
  })

  it('asks for the code before sending anything', async () => {
    const user = userEvent.setup()
    renderApp('/login')
    await enterPassword(user)
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter the code.')
    expect(fakeAuth().twoFactor.verifyTotp).not.toHaveBeenCalled()
  })
})
