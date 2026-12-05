import { act, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { currentOfflineUser } from '../../lib/offline-context'
import { beginPageExit, cancelPageExit } from '../../lib/page-exit'
import { sessionQueryOptions } from '../../lib/queries'
import { OWNER, seedOwnerWorkspace } from '../../test-support/fake-auth-client'
import { fakeAuth, installFakeAuth } from '../../test-support/fake-auth-module'
import { renderApp } from '../../test-support/render-app'

vi.mock('../../lib/auth-client', () => import('../../test-support/fake-auth-module'))
beforeEach(() => {
  installFakeAuth()
  seedOwnerWorkspace(fakeAuth())
})
afterEach(() => {
  cancelPageExit()
})

it('moves to the sign-in page when the live session is gone', async () => {
  const { router, queryClient } = renderApp('/app')
  await screen.findByRole('heading', { level: 1 })
  act(() => {
    queryClient.setQueryData(sessionQueryOptions.queryKey, null)
  })
  await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
})

it('stays put while the page is about to replace itself (a deleted account leaving)', async () => {
  const { router, queryClient } = renderApp('/app')
  await screen.findByRole('heading', { level: 1 })
  await waitFor(() => expect(currentOfflineUser()).toBe(OWNER.id))
  const navigation = vi.spyOn(router, 'navigate')
  beginPageExit()
  act(() => {
    queryClient.setQueryData(sessionQueryOptions.queryKey, null)
  })
  // The observer still locks this device's account data (offline user cleared)...
  await waitFor(() => expect(currentOfflineUser()).toBeNull())
  // ...but leaves the move to the page that is about to replace this one.
  expect(navigation).not.toHaveBeenCalled()
  expect(router.state.location.pathname).not.toBe('/login')
})
