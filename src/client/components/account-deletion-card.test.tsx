import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { render, screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'

import { landingSearchSchema } from '../../shared/client-search'
import { ACCOUNT_DELETION_ERROR, HTTP_STATUS } from '../../shared/constants'
import { cancelPageExit, isPageExitPending } from '../lib/page-exit'
import { createQueryClient } from '../lib/query-client'
import { fakeAuth, installFakeAuth } from '../test-support/fake-auth-module'
import { AccountDeletionCard } from './account-deletion-card'
import { LandingPage } from './landing-page'

vi.mock('../lib/auth-client', () => import('../test-support/fake-auth-module'))

const EMAIL = 'olivia@example.test'

beforeEach(() => {
  installFakeAuth()
  cancelPageExit()
})

/** The card on an account route, and the landing page reading its confirmation flag. */
function renderAt(path: string, isSiteOwner = false) {
  const leave = vi.fn<(href: string) => void>()
  const root = createRootRoute({ component: Outlet })
  const landing = createRoute({
    getParentRoute: () => root,
    path: '/',
    validateSearch: landingSearchSchema,
    component: function Landing() {
      return <LandingPage isAccountDeleted={landing.useSearch().accountDeleted === true} />
    },
  })
  const account = createRoute({
    getParentRoute: () => root,
    path: '/app/account',
    component: () => (
      <AccountDeletionCard userId="user-1" email={EMAIL} isSiteOwner={isSiteOwner} leave={leave} />
    ),
  })
  const router = createRouter({
    routeTree: root.addChildren([landing, account]),
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { router, leave }
}

function renderCard(isSiteOwner = false) {
  return renderAt('/app/account', isSiteOwner)
}

async function openConfirmation() {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: 'Delete account' }))
  return user
}

it('says what is deleted and kept, and deletes nothing until the email is typed', async () => {
  renderCard()
  expect(await screen.findByText(/^Deleted: your personal workspace/)).toBeVisible()
  expect(screen.getByText(/^Kept: shared workspaces/)).toBeVisible()
  const user = await openConfirmation()
  const confirm = screen.getByRole('button', { name: 'Delete my account' })
  expect(confirm).toBeDisabled()
  const field = screen.getByLabelText(`Type your email address, ${EMAIL}, to confirm`)
  await user.type(field, 'someone@example.test')
  expect(confirm).toBeDisabled()
  await user.keyboard('{Enter}')
  expect(fakeAuth().deleteUser).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('button', { name: 'Delete my account' })).not.toBeInTheDocument()
})

it.each([
  [
    ACCOUNT_DELETION_ERROR.soleOwner,
    HTTP_STATUS.conflict,
    /only owner of a shared workspace that has other members/,
  ],
  [
    ACCOUNT_DELETION_ERROR.personalWorkspaceShared,
    HTTP_STATUS.conflict,
    /Other people have access to your personal workspace/,
  ],
  [ACCOUNT_DELETION_ERROR.workspaceHasContent, HTTP_STATUS.conflict, /still has saved content/],
  [ACCOUNT_DELETION_ERROR.siteOwner, HTTP_STATUS.forbidden, /site owner account can’t be deleted/],
  [ACCOUNT_DELETION_ERROR.pending, HTTP_STATUS.serviceUnavailable, /is still active/],
] as const)('words the %s refusal and keeps the person here', async (code, status, message) => {
  const { router, leave } = renderCard()
  fakeAuth().state.nextDeleteUserError = { code, status, message: 'English server message' }
  const user = await openConfirmation()
  await user.type(screen.getByRole('textbox'), ` ${EMAIL.toUpperCase()} `)
  await user.click(screen.getByRole('button', { name: 'Delete my account' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(message)
  expect(router.state.location.pathname).toBe('/app/account')
  expect(leave).not.toHaveBeenCalled()
  expect(isPageExitPending()).toBe(false)
})

it('deletes the account, then loads the landing page with its confirmation flag', async () => {
  const { leave } = renderCard()
  // The /app session observer stands aside from before the session empties
  // until this page is replaced.
  const exitPendingAtLeave: boolean[] = []
  leave.mockImplementation(() => {
    exitPendingAtLeave.push(isPageExitPending())
  })
  const user = await openConfirmation()
  await user.type(screen.getByRole('textbox'), EMAIL)
  await user.click(screen.getByRole('button', { name: 'Delete my account' }))
  await waitFor(() => expect(leave).toHaveBeenCalledWith('/?accountDeleted=true'))
  expect(exitPendingAtLeave).toEqual([true])
  expect(fakeAuth().deleteUser).toHaveBeenCalledTimes(1)
})

it('confirms the deletion on the landing page only when the flag is set', async () => {
  renderAt('/?accountDeleted=true')
  expect(
    await screen.findByText(
      'Your account has been deleted. Stored files are erased within a few days.',
    ),
  ).toBeVisible()
})

it('offers no deletion to the site owner', async () => {
  renderCard(true)
  expect(await screen.findByText('The site owner account can’t be deleted.')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Delete account' })).not.toBeInTheDocument()
})
