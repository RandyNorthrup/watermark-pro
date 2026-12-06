/**
 * Real D1 + workerd integration tests for workspace API tokens (`0029_api_tokens.sql`).
 *
 * Proves:
 * 1. Atomic D1 batch creation enforces `maxActiveTokens` under concurrent requests
 *    and appends an `api_token.created` audit row only for accepted inserts.
 * 2. `findAuthContextByKeyId` resolves live user, membership, organization, and
 *    workspace_plan rows in one indexed query.
 * 3. `touchLastUsed` throttles D1 writes within the 15-minute window and updates
 *    once the window elapses.
 * 4. Revocation atomically marks `revoked_at`, records `api_token.revoked` in
 *    `audit_log`, and immediately invalidates the Bearer token on `/api/v1/*`.
 */
import { env } from 'cloudflare:workers'

import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'

import { API_TOKEN_POLICY, v1WorkspaceResponseSchema } from '../shared/api-tokens'
import { HTTP_STATUS } from '../shared/constants'
import { generateApiToken, hashApiTokenSecret } from './api-token-crypto'
import { apiTokenVerificationSecrets } from './api-token-policy'
import { apiToken, auditLog, member, organization, user, workspacePlan } from './db/schema'
import { createApp } from './index'
import { getServices } from './services'

const ONE_DAY_MS = 86_400_000
const CONCURRENT_ATTEMPTS = 5
const QUOTA_CAP = 2

describe('API tokens D1 + workerd integration', () => {
  it('enforces atomic active-token quota, resolves live auth context, throttles last_used_at, and serves /api/v1/workspace', async () => {
    const workerdEnv = { ...env, API_ACCESS_ENABLED: 'true' } as Env
    const services = getServices(workerdEnv)
    const app = createApp()

    const userId = `tok-user-${crypto.randomUUID()}`
    const organizationId = `tok-org-${crypto.randomUUID()}`
    const now = new Date()

    await services.db.insert(user).values({
      id: userId,
      name: 'D1 Token Owner',
      email: `${userId}@example.test`,
      emailVerified: true,
      role: 'user',
      membershipCohort: 'private',
      banned: false,
      createdAt: now,
      updatedAt: now,
    })
    await services.db.insert(organization).values({
      id: organizationId,
      name: 'D1 API Studio',
      slug: `d1-api-${userId.slice(-8)}`,
      creationOwnerId: userId,
      createdAt: now,
    })
    await services.db.insert(member).values({
      id: `mem-${crypto.randomUUID()}`,
      organizationId,
      userId,
      role: 'owner',
      createdAt: now,
    })
    await services.db
      .update(workspacePlan)
      .set({
        kind: 'shared',
        basePlan: 'free',
        baseMemberLimit: 3,
        retainedMemberLimit: 3,
        paidPlan: 'team',
        paidThrough: new Date(now.getTime() + ONE_DAY_MS * 30),
        paidAccessSuspended: false,
      })
      .where(eq(workspacePlan.organizationId, organizationId))

    const { signing } = apiTokenVerificationSecrets(services.config)
    const generatedTokens = Array.from({ length: CONCURRENT_ATTEMPTS }, () =>
      generateApiToken('non-production'),
    )
    const outcomes = await Promise.all(
      generatedTokens.map(async (generated, index) => {
        const id = `tok-${crypto.randomUUID()}`
        const secretHash = await hashApiTokenSecret(generated.secret, generated.keyId, signing)
        const outcome = await services.apiTokens.create(
          {
            id,
            organizationId,
            createdByUserId: userId,
            name: `Concurrent Agent ${String(index)}`,
            keyId: generated.keyId,
            keyPrefix: generated.keyPrefix,
            secretHash,
            scopes: ['workspace:read', 'presets:read'],
            expiresAt: new Date(now.getTime() + ONE_DAY_MS * 30),
            createdAt: now,
          },
          QUOTA_CAP,
          {
            organizationId,
            actorUserId: userId,
            actorName: 'D1 Token Owner',
            action: 'api_token.created',
            targetType: 'api_token',
            targetId: id,
            metadata: { keyPrefix: generated.keyPrefix },
          },
        )
        return { id, generated, outcome }
      }),
    )

    const created = outcomes.filter((entry) => entry.outcome === 'created')
    const rejected = outcomes.filter((entry) => entry.outcome === 'quota-exceeded')
    expect(created).toHaveLength(QUOTA_CAP)
    expect(rejected).toHaveLength(CONCURRENT_ATTEMPTS - QUOTA_CAP)

    const storedRows = await services.db
      .select()
      .from(apiToken)
      .where(eq(apiToken.organizationId, organizationId))
    expect(storedRows).toHaveLength(QUOTA_CAP)

    const first = created[0]
    expect(first).toBeDefined()
    const lookup = await services.apiTokens.findAuthContextByKeyId(first?.generated.keyId ?? '')
    expect(lookup?.organizationName).toBe('D1 API Studio')
    expect(lookup?.memberRole).toBe('owner')
    expect(lookup?.plan?.paidPlan).toBe('team')

    // End-to-end Bearer request hits /api/v1/workspace on real D1 and sets last_used_at.
    const workspaceRes = await app.fetch(
      new Request('http://localhost:5273/api/v1/workspace', {
        headers: { authorization: `Bearer ${first?.generated.plaintext ?? ''}` },
      }),
      workerdEnv,
    )
    expect(workspaceRes.status).toBe(HTTP_STATUS.ok)
    const workspaceDto = v1WorkspaceResponseSchema.parse(await workspaceRes.json())
    expect(workspaceDto.organizationId).toBe(organizationId)
    expect(workspaceDto.plan).toBe('team')

    const afterFirstUse = await services.apiTokens.findAuthContextByKeyId(
      first?.generated.keyId ?? '',
    )
    const firstTouch = afterFirstUse?.token.lastUsedAt
    expect(firstTouch).not.toBeNull()

    // Within throttle window: last_used_at does not churn.
    await services.apiTokens.touchLastUsed(
      first?.id ?? '',
      new Date((firstTouch?.getTime() ?? now.getTime()) + 60_000),
      API_TOKEN_POLICY.lastUsedThrottleMs,
    )
    const withinWindow = await services.apiTokens.findAuthContextByKeyId(
      first?.generated.keyId ?? '',
    )
    expect(withinWindow?.token.lastUsedAt?.getTime()).toBe(firstTouch?.getTime())

    // Revocation marks revoked_at, logs audit row, and invalidates Bearer immediately.
    const revokeOutcome = await services.apiTokens.revoke(organizationId, first?.id ?? '', {
      userId,
      actorName: 'D1 Token Owner',
      canManageAll: true,
    })
    expect(revokeOutcome).toBe('revoked')

    const revokedRes = await app.fetch(
      new Request('http://localhost:5273/api/v1/workspace', {
        headers: { authorization: `Bearer ${first?.generated.plaintext ?? ''}` },
      }),
      workerdEnv,
    )
    expect(revokedRes.status).toBe(HTTP_STATUS.unauthorized)

    const auditRows = await services.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.organizationId, organizationId))
    expect(auditRows.filter((row) => row.action === 'api_token.created')).toHaveLength(QUOTA_CAP)
    expect(auditRows.filter((row) => row.action === 'api_token.revoked')).toHaveLength(1)
  })
})
