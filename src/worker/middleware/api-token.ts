/**
 * Bearer-only authentication, 4-way live authorization intersection, and
 * per-token/per-workspace rate limiting for `/api/v1/*`.
 *
 * Cookies are never accepted on `/api/v1/*`, preventing CSRF confusion.
 * Every request re-verifies:
 *   1. Owner release switch (`API_ACCESS_ENABLED` or site owner hand-testing).
 *   2. Live workspace plan (active Pro/Team or site-owner private workspace).
 *   3. Live user & member role (unbanned creator, active org membership).
 *   4. Token scopes ∩ live role ∩ live plan tier.
 */
import { createMiddleware } from 'hono/factory'

import {
  API_TOKEN_POLICY,
  type ApiTokenScope,
  apiTokenRateLimit,
  canPlanUseScope,
  canRoleUseScope,
} from '../../shared/api-tokens'
import { isApiTokenSecretValid, parseApiToken } from '../api-token-crypto'
import {
  type ApiTokenSession,
  apiTokenVerificationSecrets,
  isApiAccessEnabledFor,
  isUserActivelyBanned,
  resolveEffectiveApiPlan,
} from '../api-token-policy'
import type { AppContext } from '../app-context'
import { apiErrors } from '../errors'

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])
const WORKSPACE_RATE_MULTIPLIER = 2
const BEARER_PREFIX = 'bearer '

function extractBearerToken(headerValue: string | undefined): string | null {
  if (headerValue === undefined) {
    return null
  }
  const trimmed = headerValue.trim()
  if (
    trimmed.length <= BEARER_PREFIX.length ||
    !trimmed.slice(0, BEARER_PREFIX.length).toLowerCase().startsWith(BEARER_PREFIX)
  ) {
    return null
  }
  const token = trimmed.slice(BEARER_PREFIX.length).trim()
  return token.length > 0 && !/\s/.test(token) ? token : null
}

/** Authenticates a `/api/v1/*` request via `Authorization: Bearer <token>`. */
export const requireApiToken = createMiddleware<AppContext>(async (c, next) => {
  const services = c.get('services')
  const { config } = services

  // Defense-in-depth: block cross-site browser requests even on Bearer routes.
  const origin = c.req.header('origin')
  const expectedOrigin = new URL(config.APP_URL).origin
  if (
    (origin !== undefined && origin !== expectedOrigin) ||
    c.req.header('sec-fetch-site') === 'cross-site'
  ) {
    throw apiErrors.forbidden()
  }

  c.header('Vary', 'Authorization')
  c.header('Cache-Control', 'private, no-store')

  const rawToken = extractBearerToken(c.req.header('authorization'))
  if (rawToken === null) {
    throw apiErrors.unauthenticated()
  }

  const environment = config.APP_ENV === 'production' ? 'production' : 'non-production'
  const parsed = parseApiToken(rawToken, environment)
  if (parsed === null) {
    throw apiErrors.unauthenticated()
  }

  const authContext = await services.apiTokens.findAuthContextByKeyId(parsed.keyId)
  if (authContext === null) {
    throw apiErrors.unauthenticated()
  }

  const { verification } = apiTokenVerificationSecrets(config)
  const isSecretValid = await isApiTokenSecretValid(
    parsed.secret,
    parsed.keyId,
    authContext.token.secretHash,
    verification,
  )
  if (!isSecretValid) {
    throw apiErrors.unauthenticated()
  }

  const now = Date.now()
  if (authContext.token.revokedAt !== null || authContext.token.expiresAt.getTime() <= now) {
    throw apiErrors.unauthenticated()
  }

  if (
    isUserActivelyBanned(authContext.user.banned, authContext.user.banExpires, now) ||
    !isApiAccessEnabledFor(config.API_ACCESS_ENABLED, authContext.user.siteRole)
  ) {
    throw apiErrors.forbidden()
  }

  const effectivePlan = resolveEffectiveApiPlan(authContext.plan, authContext.user.siteRole, now)
  if (effectivePlan === null) {
    throw apiErrors.planRequired()
  }

  if (authContext.memberRole === null) {
    throw apiErrors.forbidden()
  }

  const isMutation = !READ_METHODS.has(c.req.method)
  const bucket = isMutation ? 'write' : 'read'
  const limits = apiTokenRateLimit(effectivePlan, isMutation)
  const tokenLimit = await services.rateLimit.consume(
    `api-token:${authContext.token.id}|${bucket}`,
    { window: limits.windowSeconds, max: limits.max },
  )
  if (!tokenLimit.allowed) {
    throw apiErrors.rateLimited(tokenLimit.retryAfter ?? limits.windowSeconds)
  }
  const orgLimit = await services.rateLimit.consume(
    `api-org:${authContext.token.organizationId}|${bucket}`,
    { window: limits.windowSeconds, max: limits.max * WORKSPACE_RATE_MULTIPLIER },
  )
  if (!orgLimit.allowed) {
    throw apiErrors.rateLimited(orgLimit.retryAfter ?? limits.windowSeconds)
  }

  // Best-effort throttled last_used_at update; never fails an otherwise valid request.
  try {
    await services.apiTokens.touchLastUsed(
      authContext.token.id,
      new Date(now),
      API_TOKEN_POLICY.lastUsedThrottleMs,
    )
  } catch {
    // Non-fatal telemetry write; ignore transient errors.
  }

  const session: ApiTokenSession = {
    tokenId: authContext.token.id,
    tokenName: authContext.token.name,
    keyPrefix: authContext.token.keyPrefix,
    organizationId: authContext.token.organizationId,
    organizationName: authContext.organizationName,
    userId: authContext.user.id,
    userName: authContext.user.name,
    siteRole: authContext.user.siteRole,
    memberRole: authContext.memberRole,
    plan: effectivePlan,
    scopes: authContext.token.scopes,
  }
  c.set('apiToken', session)
  await next()
})

/** Enforces that the token holds `scope` AND the live role and workspace plan permit it. */
export function requireApiScope(scope: ApiTokenScope) {
  return createMiddleware<AppContext>(async (c, next) => {
    const token = c.get('apiToken')
    if (
      !token.scopes.includes(scope) ||
      !canRoleUseScope(token.memberRole, scope) ||
      !canPlanUseScope(token.plan, scope)
    ) {
      throw apiErrors.forbidden()
    }
    await next()
  })
}
