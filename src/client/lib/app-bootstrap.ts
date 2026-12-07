/** Route-specific authenticated boot. Kept lazy so unrelated public routes do not load private workspace code. */
import type { QueryClient } from '@tanstack/react-query'
import { redirect } from '@tanstack/react-router'

import type { BootstrapSnapshot } from '../../shared/bootstrap'
import { HTTP_STATUS } from '../../shared/constants'
import type { ShellSession } from '../../shared/shell-cache'
import { ApiRequestError, isTransportFailure } from './api'
import { fetchBootstrapSnapshot } from './bootstrap-request'
import { OfflineAccessError } from './offline-access'
import { activateOfflineAccount, lockOfflineAccount } from './offline-account'
import {
  captureOfflineGeneration,
  captureOfflineOwner,
  currentOfflineUser,
  hasOfflineDatabase,
} from './offline-context'
import { updateOfflineStatus } from './offline-status'
import { installPrivateBoot } from './private-boot'
import {
  activeOrganizationQueryOptions,
  organizationsQueryOptions,
  seedBootstrapQueries,
  sessionQueryOptions,
} from './queries'
import { UserFacingError } from './user-facing-error'
import { yieldToMain } from './yield-to-main'

function reportRefreshError(error: unknown): void {
  updateOfflineStatus({
    problem: error instanceof Error ? error : new UserFacingError('errors.generic'),
  })
}

const ONLINE_ONLY_PATHS = [
  '/app/admin',
  '/app/account',
  '/app/invitations',
  '/app/members',
  '/app/audit',
  '/app/organizations',
]

interface PendingBoot {
  assertReusable: () => void
  promise: ReturnType<typeof resolveAppContext>
}
const pendingBoots = new WeakMap<QueryClient, Map<string, PendingBoot>>()

/** Share only an unfinished admission for the same route and current account epoch. */
export function loadAppContext(queryClient: QueryClient, pathname: string) {
  installPrivateBoot(queryClient, pathname)
  const routes = pendingBoots.get(queryClient) ?? new Map<string, PendingBoot>()
  pendingBoots.set(queryClient, routes)
  const previous = routes.get(pathname)
  if (previous !== undefined) {
    try {
      previous.assertReusable()
      return previous.promise
    } catch {
      // A newer epoch cannot join old discovery; its existing fences still reject.
    }
  }
  let assertReusable = captureOfflineGeneration().assertCurrent
  const receiveTransition = (assertCurrent: () => void) => {
    assertReusable = assertCurrent
  }
  const request = resolveAppContext(queryClient, pathname, receiveTransition)
  async function finishAdmission() {
    try {
      return await request
    } finally {
      if (routes.get(pathname) === flight) routes.delete(pathname)
    }
  }
  const flight: PendingBoot = {
    assertReusable: () => assertReusable(),
    promise: finishAdmission(),
  }
  routes.set(pathname, flight)
  return flight.promise
}

/** Validate the live account before any private cached workspace is admitted. */
async function resolveAppContext(
  queryClient: QueryClient,
  pathname: string,
  receiveTransition: (assertCurrent: () => void) => void,
) {
  const admission = captureOfflineGeneration()
  let hasNetwork = navigator.onLine
  const isOnlineOnly = ONLINE_ONLY_PATHS.some((path) => pathname.startsWith(path))
  if (!hasNetwork && isOnlineOnly) throw new OfflineAccessError('online-only')
  const cachedSession = queryClient.getQueryData(sessionQueryOptions.queryKey)
  const offlineOwner =
    cachedSession?.user.id === currentOfflineUser() ? captureOfflineOwner() : null
  let session = cachedSession
  let snapshot: BootstrapSnapshot | undefined
  if (hasNetwork) {
    // Load the offline storage module while the bootstrap request is in flight
    // so account activation does not pay a serial module-download stall.
    if (hasOfflineDatabase()) {
      void import('./offline-database').catch(() => null)
    }
    try {
      snapshot = await fetchBootstrapSnapshot()
      admission.assertCurrent()
      session = snapshot.session
    } catch (error) {
      admission.assertCurrent()
      if (!isTransportFailure(error)) {
        if (
          error instanceof ApiRequestError &&
          (error.status === HTTP_STATUS.unauthorized || error.status === HTTP_STATUS.forbidden)
        ) {
          lockOfflineAccount(queryClient)
          if (error.status === HTTP_STATUS.unauthorized)
            throw redirect({ to: '/login', search: { redirect: pathname } })
        }
        throw error
      }
      hasNetwork = false
      if (isOnlineOnly) throw new OfflineAccessError('online-only')
      if (offlineOwner === null || cachedSession == null)
        throw new OfflineAccessError('not-prepared')
      offlineOwner.assertCurrent()
      session = cachedSession
      reportRefreshError(error)
    }
  }
  if (!hasNetwork) {
    if (offlineOwner === null || session == null) throw new OfflineAccessError('not-prepared')
    offlineOwner.assertCurrent()
  }
  admission.assertCurrent()
  if (session == null) {
    lockOfflineAccount(queryClient)
    throw redirect({ to: '/login', search: { redirect: pathname } })
  }
  let assertActivated = admission.assertCurrent
  await activateOfflineAccount(queryClient, session.user.id, (assertCurrent) => {
    assertActivated = assertCurrent
    receiveTransition(assertCurrent)
  })
  // Synchronous account observers may lock or switch even after storage commits.
  assertActivated()
  if (snapshot !== undefined) {
    await yieldToMain()
    assertActivated()
    seedBootstrapQueries(queryClient, snapshot)
    return {
      session: snapshot.session,
      organizations: snapshot.organizations,
      isOffline: false,
      selectionRequired: snapshot.selectionRequired,
    }
  }
  const owner = captureOfflineOwner()
  queryClient.setQueryData(sessionQueryOptions.queryKey, session)
  const cachedOrganizations = queryClient.getQueryData(organizationsQueryOptions.queryKey)
  if (cachedOrganizations === undefined || cachedOrganizations.length === 0)
    throw new OfflineAccessError('not-prepared')
  owner.assertCurrent()
  return { session, organizations: cachedOrganizations, isOffline: true, selectionRequired: false }
}

/** Resolve only the organization matching the admitted session. */
export async function loadAppOrganization(context: {
  queryClient: QueryClient
  session: ShellSession
  organizations: readonly { id: string }[]
  isOffline?: boolean
  selectionRequired?: boolean
}) {
  const owner = captureOfflineOwner()
  if (context.session.user.id !== owner.userId) throw new UserFacingError('errors.accountChanged')
  if (context.selectionRequired === true || context.organizations.length === 0) {
    return null
  }
  // Online bootstrap just validated this snapshot. Refetching here creates a
  // second request on the initial render; ordinary query freshness still applies.
  const cached = context.queryClient.getQueryData(activeOrganizationQueryOptions.queryKey)
  // A mounted layout can re-seed its old `initialData: null` after onboarding
  // clears the queries. That is not a usable workspace snapshot: returning it
  // freezes child route loader data at "Your workspace" even after refetch.
  if (cached?.id === context.session.session.activeOrganizationId) {
    return cached
  }
  if (context.isOffline === true) throw new OfflineAccessError('not-prepared')
  const organization = await context.queryClient.query({
    ...activeOrganizationQueryOptions,
    staleTime: 0,
  })
  owner.assertCurrent()
  if (organization?.id !== context.session.session.activeOrganizationId)
    throw new Error('The active workspace changed while loading.')
  return organization
}
