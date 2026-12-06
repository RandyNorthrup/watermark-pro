import { createMiddleware } from 'hono/factory'

import { ACCOUNT_ID_HEADER, accountIdSchema } from '../../shared/account-identity'
import { MEMBERSHIP_COHORT, membershipCohortSchema } from '../../shared/api-accounts'
import { API_RATE_LIMIT } from '../../shared/constants'
import { SYNC_OPERATION_HEADER } from '../../shared/sync'
import type { AppContext } from '../app-context'
import {
  hasRecentCredentialProof,
  hasStrongSignIn,
  requiresRecentAuthentication,
} from '../auth/recent-authentication'
import { apiErrors } from '../errors'

/** Requires a verified cookie session before exposing custom account or workspace APIs. */
export const requireSession = createMiddleware<AppContext>(async (c, next) => {
  // This middleware owns custom API binding errors. Read the authoritative
  // cookie session first so the auth endpoint's APIError cannot bypass the
  // neutral HTTP errors below; the original request retains its binding.
  const sessionHeaders = new Headers(c.req.raw.headers)
  sessionHeaders.delete(ACCOUNT_ID_HEADER)
  const session = await c.get('services').auth.api.getSession({ headers: sessionHeaders })
  if (session === null) {
    throw apiErrors.unauthenticated()
  }
  if (!session.user.emailVerified || session.user.banned === true) throw apiErrors.forbidden()
  const cohort = membershipCohortSchema.safeParse(session.user.membershipCohort)
  if (!cohort.success || cohort.data === MEMBERSHIP_COHORT.pending) throw apiErrors.forbidden()
  const expectedAccount = c.req.header(ACCOUNT_ID_HEADER)
  if (expectedAccount !== undefined) {
    const parsed = accountIdSchema.safeParse(expectedAccount)
    if (!parsed.success) throw apiErrors.validation('Invalid account binding')
    if (parsed.data !== session.user.id) throw apiErrors.forbidden()
  } else if (c.req.header(SYNC_OPERATION_HEADER) !== undefined) {
    throw apiErrors.validation('Synchronization requires an account binding')
  }
  if (
    requiresRecentAuthentication(c.req.method, c.req.path) &&
    !hasRecentCredentialProof(session.session)
  )
    throw apiErrors.recentAuthenticationRequired()
  // Every workspace API route (`/api/orgs/:orgId/...`) passes through here, so
  // the workspace's sign-in policy is enforced in one place. It asks how this
  // session signed in, not what the account could do. Only members are told
  // about the policy; anyone else gets the route's ordinary refusal. Account
  // routes (`/api/me`, `/api/auth`) carry no workspace, so a refused member can
  // still reach Account settings and sign in again.
  const organizationId = c.req.param('orgId')
  if (
    organizationId !== undefined &&
    !hasStrongSignIn(session.session) &&
    (await c
      .get('services')
      .workspacePolicies.requiresStrongSignIn(organizationId, session.user.id))
  )
    throw apiErrors.strongSignInRequired()
  // Bound mutating signed-in API traffic per account (not by IP, so offices
  // and carrier-NAT users do not collide) without throttling gallery reads.
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    const result = await c
      .get('services')
      .rateLimit.consume(`user:${session.user.id}|/api/mutate`, {
        window: API_RATE_LIMIT.windowSeconds,
        max: API_RATE_LIMIT.max,
      })
    if (!result.allowed) {
      throw apiErrors.rateLimited(result.retryAfter ?? API_RATE_LIMIT.windowSeconds)
    }
  }
  c.set('session', session)
  await next()
})
