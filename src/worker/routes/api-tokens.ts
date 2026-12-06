/**
 * Cookie-authenticated workspace API token management routes (SPA only; never
 * callable via Bearer API token).
 *
 * Creating a token requires an interactive human session, recent credential
 * proof (enforced in `recent-authentication.ts` via `requireSession`), the
 * owner release switch (or site-owner hand-testing), an eligible Pro/Team
 * workspace plan, and requested scopes within the caller's own live role + plan.
 */
import { type Context, Hono } from 'hono'

import { accountIdSchema } from '../../shared/account-identity'
import {
  allowedScopesFor,
  API_TOKEN_POLICY,
  apiTokenCreatedResponseSchema,
  apiTokenCreateRequestSchema,
  apiTokenIdSchema,
  apiTokenListResponseSchema,
  maxActiveApiTokens,
} from '../../shared/api-tokens'
import { HTTP_STATUS } from '../../shared/constants'
import { isOrganizationRole, type OrganizationRole } from '../../shared/permissions'
import { generateApiToken, hashApiTokenSecret } from '../api-token-crypto'
import {
  apiTokenToDto,
  apiTokenVerificationSecrets,
  canManageAllWorkspaceTokens,
  isApiAccessEnabledFor,
  resolveEffectiveApiPlan,
} from '../api-token-policy'
import type { AppContext } from '../app-context'
import { apiErrors } from '../errors'
import { requireSession } from '../middleware/session'
import { readJsonBody } from '../request-body'

function workspaceId(c: Context<AppContext>): string {
  const parsed = accountIdSchema.safeParse(c.req.param('orgId'))
  if (!parsed.success) {
    throw apiErrors.validation('Invalid workspace ID')
  }
  return parsed.data
}

function tokenIdParam(c: Context<AppContext>): string {
  const parsed = apiTokenIdSchema.safeParse(c.req.param('id'))
  if (!parsed.success) {
    throw apiErrors.validation('Invalid token ID')
  }
  return parsed.data
}

async function callerRole(
  c: Context<AppContext>,
  organizationId: string,
): Promise<OrganizationRole> {
  const state = await c
    .get('services')
    .workspacePolicies.read(organizationId, c.get('session').user.id)
  if (state === null || !isOrganizationRole(state.role)) {
    throw apiErrors.forbidden()
  }
  return state.role
}

async function resolvePlanSafely(c: Context<AppContext>, organizationId: string) {
  try {
    return await c.get('services').plans.get(organizationId)
  } catch {
    return null
  }
}

export const apiTokenRoutes = new Hono<AppContext>()
  .get('/orgs/:orgId/api-tokens', requireSession, async (c) => {
    const organizationId = workspaceId(c)
    const role = await callerRole(c, organizationId)
    const { config, apiTokens } = c.get('services')
    const { user } = c.get('session')
    const isEnabled = isApiAccessEnabledFor(config.API_ACCESS_ENABLED, user.role)
    const planRecord = await resolvePlanSafely(c, organizationId)
    const eligiblePlan = resolveEffectiveApiPlan(planRecord, user.role)
    const canManageAll = canManageAllWorkspaceTokens(role)
    const records = await apiTokens.listForOrganization(
      organizationId,
      canManageAll ? undefined : user.id,
    )
    const now = Date.now()
    return c.json(
      apiTokenListResponseSchema.parse({
        tokens: records.map((record) => apiTokenToDto(record, now)),
        eligiblePlan,
        isEnabled,
        maxActiveTokens: eligiblePlan === null ? 0 : maxActiveApiTokens(eligiblePlan),
        allowedScopes: eligiblePlan === null ? [] : [...allowedScopesFor(role, eligiblePlan)],
      }),
      HTTP_STATUS.ok,
    )
  })
  .post('/orgs/:orgId/api-tokens', requireSession, async (c) => {
    const organizationId = workspaceId(c)
    const role = await callerRole(c, organizationId)
    const { config, apiTokens } = c.get('services')
    const { user } = c.get('session')

    if (!isApiAccessEnabledFor(config.API_ACCESS_ENABLED, user.role)) {
      throw apiErrors.forbidden()
    }
    const planRecord = await resolvePlanSafely(c, organizationId)
    const eligiblePlan = resolveEffectiveApiPlan(planRecord, user.role)
    if (eligiblePlan === null) {
      throw apiErrors.planRequired()
    }

    const parsed = apiTokenCreateRequestSchema.safeParse(
      await readJsonBody(c.req.raw, API_TOKEN_POLICY.requestBytes),
    )
    if (!parsed.success) {
      throw apiErrors.validation(parsed.error.issues)
    }

    const permitted = new Set(allowedScopesFor(role, eligiblePlan))
    const disallowed = parsed.data.scopes.filter((scope) => !permitted.has(scope))
    if (disallowed.length > 0) {
      throw apiErrors.forbidden()
    }

    const environment = config.APP_ENV === 'production' ? 'production' : 'non-production'
    const generated = generateApiToken(environment)
    const { signing } = apiTokenVerificationSecrets(config)
    const secretHash = await hashApiTokenSecret(generated.secret, generated.keyId, signing)
    const createdAt = new Date()
    const expiresAt = new Date(
      createdAt.getTime() + parsed.data.expiresInDays * API_TOKEN_POLICY.millisecondsPerDay,
    )
    const id = crypto.randomUUID()
    const outcome = await apiTokens.create(
      {
        id,
        organizationId,
        createdByUserId: user.id,
        name: parsed.data.name,
        keyId: generated.keyId,
        keyPrefix: generated.keyPrefix,
        secretHash,
        scopes: parsed.data.scopes,
        expiresAt,
        createdAt,
      },
      maxActiveApiTokens(eligiblePlan),
      {
        organizationId,
        actorUserId: user.id,
        actorName: user.name,
        action: 'api_token.created',
        targetType: 'api_token',
        targetId: id,
        metadata: {
          name: parsed.data.name,
          keyPrefix: generated.keyPrefix,
          scopes: parsed.data.scopes,
          expiresAt: expiresAt.toISOString(),
        },
      },
    )
    if (outcome === 'quota-exceeded') {
      throw apiErrors.quotaExceeded()
    }

    const dto = apiTokenToDto(
      {
        id,
        organizationId,
        createdByUserId: user.id,
        createdByName: user.name,
        name: parsed.data.name,
        keyId: generated.keyId,
        keyPrefix: generated.keyPrefix,
        secretHash,
        scopes: parsed.data.scopes,
        expiresAt,
        lastUsedAt: null,
        revokedAt: null,
        revokedByUserId: null,
        createdAt,
      },
      createdAt.getTime(),
    )
    return c.json(
      apiTokenCreatedResponseSchema.parse({ token: dto, secret: generated.plaintext }),
      HTTP_STATUS.created,
    )
  })
  .delete('/orgs/:orgId/api-tokens/:id', requireSession, async (c) => {
    const organizationId = workspaceId(c)
    const role = await callerRole(c, organizationId)
    const tokenId = tokenIdParam(c)
    const { user } = c.get('session')
    const outcome = await c.get('services').apiTokens.revoke(organizationId, tokenId, {
      userId: user.id,
      actorName: user.name,
      canManageAll: canManageAllWorkspaceTokens(role),
    })
    if (outcome === 'not-found') {
      throw apiErrors.notFound()
    }
    if (outcome === 'forbidden') {
      throw apiErrors.forbidden()
    }
    return c.body(null, HTTP_STATUS.noContent)
  })
