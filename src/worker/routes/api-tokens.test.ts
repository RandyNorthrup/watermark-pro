import { beforeEach, describe, expect, it } from 'vitest'

import { apiTokenCreatedResponseSchema, apiTokenListResponseSchema } from '../../shared/api-tokens'
import { API_ERROR_CODE, HTTP_STATUS } from '../../shared/constants'
import { errorCodeOf, joinAsMember, signUpOwner, TestClient } from '../test-support/client'
import { responseJson, responseStatus } from '../test-support/response'
import { createTestHarness, type TestHarness } from '../test-support/test-app'

const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000

const ownerUser = {
  name: 'Olivia Owner',
  email: 'olivia-tokens@example.test',
  password: 'correct horse battery staple',
}
const adminUser = {
  name: 'Adam Admin',
  email: 'adam-tokens@example.test',
  password: 'admin strong password value',
}
const editorUser = {
  name: 'Eddy Editor',
  email: 'eddy-tokens@example.test',
  password: 'editor strong password value',
}
const viewerUser = {
  name: 'Vera Viewer',
  email: 'vera-tokens@example.test',
  password: 'viewer strong password value',
}
const outsiderUser = {
  name: 'Oscar Outsider',
  email: 'oscar-tokens@example.test',
  password: 'outsider strong password value',
}

async function seedPaidPlan(
  harness: TestHarness,
  organizationId: string,
  tier: 'pro' | 'team',
  overrides: { expired?: boolean; suspended?: boolean; retainedMemberLimit?: number } = {},
) {
  const current = await harness.services.plans.get(organizationId)
  harness.plans.seed({
    ...current,
    kind: tier === 'team' ? 'shared' : 'personal',
    baseMemberLimit: tier === 'team' ? 3 : 1,
    retainedMemberLimit: overrides.retainedMemberLimit ?? current.retainedMemberLimit,
    paidPlan: tier,
    paidThrough: new Date(Date.now() + (overrides.expired === true ? -1000 : ONE_MONTH_MS)),
    paidAccessSuspended: overrides.suspended === true,
  })
}

async function deleteWith(client: TestClient, path: string): Promise<Response> {
  return await client.request(path, { method: 'DELETE' })
}

describe('workspace API token management (/api/orgs/:orgId/api-tokens)', () => {
  let harness: TestHarness
  let ownerClient: TestClient
  let organizationId: string

  beforeEach(async () => {
    harness = createTestHarness({ apiAccess: { API_ACCESS_ENABLED: 'true' } })
    const setup = await signUpOwner(harness, ownerUser, {
      name: 'Studio Team',
      slug: 'studio-team',
    })
    ownerClient = setup.client
    organizationId = setup.organizationId
    await seedPaidPlan(harness, organizationId, 'team', { retainedMemberLimit: 5 })
  })

  it('enforces the owner-only release switch while allowing site-owner hand-testing', async () => {
    const closedHarness = createTestHarness({ apiAccess: { API_ACCESS_ENABLED: 'false' } })
    const siteOwner = await signUpOwner(closedHarness, ownerUser, {
      name: 'Owner Lab',
      slug: 'owner-lab',
    })
    const { adapter } = await closedHarness.services.auth.$context
    await adapter.update({
      model: 'user',
      where: [{ field: 'email', value: ownerUser.email }],
      update: { role: 'owner' },
    })
    const ownerPlan = await closedHarness.services.plans.get(siteOwner.organizationId)
    closedHarness.plans.seed({ ...ownerPlan, basePlan: 'private' })

    const ownerCreated = await siteOwner.client.post(
      `/api/orgs/${siteOwner.organizationId}/api-tokens`,
      { name: 'Owner MCP', scopes: ['workspace:read', 'audit:read'] },
    )
    expect(ownerCreated.status).toBe(HTTP_STATUS.created)

    const regular = await signUpOwner(closedHarness, editorUser, {
      name: 'Outside Pro',
      slug: 'outside-pro',
    })
    await seedPaidPlan(closedHarness, regular.organizationId, 'pro')
    const blocked = await regular.client.post(`/api/orgs/${regular.organizationId}/api-tokens`, {
      name: 'Outside MCP',
      scopes: ['workspace:read'],
    })
    expect(blocked.status).toBe(HTTP_STATUS.forbidden)
  })

  it('blocks Free, expired, and suspended workspaces with 403 plan_required', async () => {
    const regular = await signUpOwner(harness, outsiderUser, {
      name: 'Free Studio',
      slug: 'free-studio',
    })
    const freePlan = await harness.services.plans.get(regular.organizationId)
    harness.plans.seed({ ...freePlan, basePlan: 'free', paidPlan: null, paidThrough: null })

    const freeAttempt = await regular.client.post(
      `/api/orgs/${regular.organizationId}/api-tokens`,
      { name: 'Free Agent', scopes: ['workspace:read'] },
    )
    expect(freeAttempt.status).toBe(HTTP_STATUS.forbidden)
    expect(await errorCodeOf(freeAttempt)).toBe(API_ERROR_CODE.planRequired)

    await seedPaidPlan(harness, regular.organizationId, 'pro', { expired: true })
    const expiredAttempt = await regular.client.post(
      `/api/orgs/${regular.organizationId}/api-tokens`,
      { name: 'Expired Agent', scopes: ['workspace:read'] },
    )
    expect(expiredAttempt.status).toBe(HTTP_STATUS.forbidden)
    expect(await errorCodeOf(expiredAttempt)).toBe(API_ERROR_CODE.planRequired)

    await seedPaidPlan(harness, regular.organizationId, 'pro', { suspended: true })
    const suspendedAttempt = await regular.client.post(
      `/api/orgs/${regular.organizationId}/api-tokens`,
      { name: 'Suspended Agent', scopes: ['workspace:read'] },
    )
    expect(suspendedAttempt.status).toBe(HTTP_STATUS.forbidden)
    expect(await errorCodeOf(suspendedAttempt)).toBe(API_ERROR_CODE.planRequired)
  })

  it('enforces 6-role RBAC, scope boundaries, token visibility, and revocation authority', async () => {
    const adminClient = await joinAsMember(harness, ownerClient, organizationId, adminUser, 'admin')
    const editorClient = await joinAsMember(
      harness,
      ownerClient,
      organizationId,
      editorUser,
      'editor',
    )
    const viewerClient = await joinAsMember(
      harness,
      ownerClient,
      organizationId,
      viewerUser,
      'viewer',
    )
    const outsider = await signUpOwner(harness, outsiderUser, {
      name: 'Other Org',
      slug: 'other-org',
    })
    const anonymous = new TestClient(harness.app, harness.env)
    const path = `/api/orgs/${organizationId}/api-tokens`

    expect(await responseStatus(anonymous.get(path))).toBe(HTTP_STATUS.unauthorized)
    expect(await responseStatus(outsider.client.get(path))).toBe(HTTP_STATUS.forbidden)
    expect(
      await responseStatus(
        outsider.client.post(path, { name: 'Intruder', scopes: ['workspace:read'] }),
      ),
    ).toBe(HTTP_STATUS.forbidden)

    expect(
      await responseStatus(
        viewerClient.post(path, { name: 'Bad Viewer', scopes: ['presets:write'] }),
      ),
    ).toBe(HTTP_STATUS.forbidden)
    const viewerCreate = await viewerClient.post(path, {
      name: 'Viewer Read',
      scopes: ['workspace:read', 'presets:read'],
      expiresInDays: 30,
    })
    expect(viewerCreate.status).toBe(HTTP_STATUS.created)
    const viewerToken = apiTokenCreatedResponseSchema.parse(await viewerCreate.json())

    expect(
      await responseStatus(editorClient.post(path, { name: 'Bad Editor', scopes: ['audit:read'] })),
    ).toBe(HTTP_STATUS.forbidden)
    const editorCreate = await editorClient.post(path, {
      name: 'Editor MCP',
      scopes: ['presets:write', 'photos:write', 'shares:write'],
    })
    expect(editorCreate.status).toBe(HTTP_STATUS.created)
    const editorToken = apiTokenCreatedResponseSchema.parse(await editorCreate.json())

    const editorList = apiTokenListResponseSchema.parse(await responseJson(editorClient.get(path)))
    expect(editorList.tokens.map((entry) => entry.id)).toEqual([editorToken.token.id])
    expect(await responseStatus(deleteWith(editorClient, `${path}/${viewerToken.token.id}`))).toBe(
      HTTP_STATUS.forbidden,
    )

    const adminList = apiTokenListResponseSchema.parse(await responseJson(adminClient.get(path)))
    expect(adminList.tokens.map((entry) => entry.id)).toEqual(
      expect.arrayContaining([viewerToken.token.id, editorToken.token.id]),
    )
    expect(await responseStatus(deleteWith(adminClient, `${path}/${viewerToken.token.id}`))).toBe(
      HTTP_STATUS.noContent,
    )
    expect(await responseStatus(deleteWith(editorClient, `${path}/${editorToken.token.id}`))).toBe(
      HTTP_STATUS.noContent,
    )

    const auditPage = await harness.audit.listForOrganization(organizationId, { limit: 50 })
    const tokenEvents = auditPage.records.filter((entry) => entry.targetType === 'api_token')
    expect(tokenEvents.length).toBeGreaterThanOrEqual(4)
    expect(JSON.stringify(tokenEvents)).not.toContain(viewerToken.secret)
    expect(JSON.stringify(tokenEvents)).not.toContain(editorToken.secret)
  })

  it('enforces per-plan active token quotas and frees slots upon revocation', async () => {
    const proSetup = await signUpOwner(harness, outsiderUser, {
      name: 'Pro Solo',
      slug: 'pro-solo',
    })
    await seedPaidPlan(harness, proSetup.organizationId, 'pro')
    const path = `/api/orgs/${proSetup.organizationId}/api-tokens`

    expect(
      await responseStatus(
        proSetup.client.post(path, { name: 'Team Scope', scopes: ['audit:read'] }),
      ),
    ).toBe(HTTP_STATUS.forbidden)

    const createdIds: string[] = []
    for (let index = 0; index < 5; index += 1) {
      const response = await proSetup.client.post(path, {
        name: `Pro Agent ${String(index)}`,
        scopes: ['workspace:read'],
      })
      expect(response.status).toBe(HTTP_STATUS.created)
      createdIds.push(apiTokenCreatedResponseSchema.parse(await response.json()).token.id)
    }

    const overflow = await proSetup.client.post(path, {
      name: 'Sixth Agent',
      scopes: ['workspace:read'],
    })
    expect(overflow.status).toBe(HTTP_STATUS.badRequest)
    expect(await errorCodeOf(overflow)).toBe(API_ERROR_CODE.quotaExceeded)

    expect(
      await responseStatus(deleteWith(proSetup.client, `${path}/${createdIds[0] ?? ''}`)),
    ).toBe(HTTP_STATUS.noContent)
    const replacement = await proSetup.client.post(path, {
      name: 'Replacement Agent',
      scopes: ['workspace:read'],
    })
    expect(replacement.status).toBe(HTTP_STATUS.created)
  })
})
