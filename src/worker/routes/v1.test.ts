import { beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'

import {
  assetDtoSchema,
  photoDeleteResponseSchema,
  photoDtoSchema,
  photoListResponseSchema,
  shareDtoSchema,
  shareListResponseSchema,
} from '../../shared/api'
import {
  API_TOKEN_SCOPES,
  type ApiTokenScope,
  apiTokenCreatedResponseSchema,
  v1WorkspaceResponseSchema,
} from '../../shared/api-tokens'
import { watermarkDtoSchema, watermarkListResponseSchema } from '../../shared/api-watermark'
import { auditPageSchema } from '../../shared/audit'
import { API_ERROR_CODE, HTTP_STATUS } from '../../shared/constants'
import { folderListSchema, folderWriteResultSchema } from '../../shared/folders'
import { DEFAULT_TEXT_SPEC } from '../../shared/watermark'
import { generateApiToken } from '../api-token-crypto'
import { errorCodeOf, joinAsMember, signUpOwner, type TestClient } from '../test-support/client'
import { responseJson, responseStatus } from '../test-support/response'
import { createTestHarness, type TestHarness } from '../test-support/test-app'

const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
])

const ownerUser = {
  name: 'Olivia V1',
  email: 'olivia-v1@example.test',
  password: 'correct horse battery staple',
}
const editorUser = {
  name: 'Eddy V1',
  email: 'eddy-v1@example.test',
  password: 'editor strong password value',
}

const openApiVersionSchema = z.object({ openapi: z.string() })
const accessMemberSchema = z.object({ id: z.string(), email: z.string(), role: z.string() })
const accessMembersSchema = z.object({ members: z.array(accessMemberSchema) })

async function seedTeamPlan(
  harness: TestHarness,
  organizationId: string,
  overrides: { expired?: boolean; suspended?: boolean } = {},
) {
  const current = await harness.services.plans.get(organizationId)
  harness.plans.seed({
    ...current,
    kind: 'shared',
    baseMemberLimit: 3,
    paidPlan: 'team',
    paidThrough: new Date(Date.now() + (overrides.expired === true ? -1000 : ONE_MONTH_MS)),
    paidAccessSuspended: overrides.suspended === true,
  })
}

async function mintToken(
  client: TestClient,
  organizationId: string,
  scopes: readonly ApiTokenScope[],
) {
  const response = await client.post(`/api/orgs/${organizationId}/api-tokens`, {
    name: 'MCP Agent',
    scopes,
  })
  expect(response.status).toBe(HTTP_STATUS.created)
  return apiTokenCreatedResponseSchema.parse(await response.json())
}

function bearerFetch(
  harness: TestHarness,
  path: string,
  secret: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set('authorization', `Bearer ${secret}`)
  return Promise.resolve(
    harness.app.fetch(
      new Request(`http://localhost:5273${path}`, { ...init, headers }),
      harness.env,
    ),
  )
}

describe('Public REST API (/api/v1/*)', () => {
  let harness: TestHarness
  let ownerClient: TestClient
  let organizationId: string

  beforeEach(async () => {
    harness = createTestHarness({ apiAccess: { API_ACCESS_ENABLED: 'true' } })
    const setup = await signUpOwner(harness, ownerUser, {
      name: 'V1 Studio',
      slug: 'v1-studio',
    })
    ownerClient = setup.client
    organizationId = setup.organizationId
    await seedTeamPlan(harness, organizationId)
  })

  it('enforces Bearer-only isolation, blocks cross-site browser origins, and serves OpenAPI 3.1', async () => {
    const openapi = await harness.app.fetch(
      new Request('http://localhost:5273/api/v1/openapi.json'),
      harness.env,
    )
    expect(openapi.status).toBe(HTTP_STATUS.ok)
    expect(openApiVersionSchema.parse(await openapi.json()).openapi).toBe('3.1.0')

    expect(await responseStatus(ownerClient.get('/api/v1/workspace'))).toBe(
      HTTP_STATUS.unauthorized,
    )

    const created = await mintToken(ownerClient, organizationId, [
      'workspace:read',
      'presets:write',
    ])

    expect(
      await responseStatus(
        bearerFetch(harness, `/api/orgs/${organizationId}/api-tokens`, created.secret),
      ),
    ).toBe(HTTP_STATUS.unauthorized)

    const liveToken = generateApiToken('production')
    expect(
      await responseStatus(bearerFetch(harness, '/api/v1/workspace', liveToken.plaintext)),
    ).toBe(HTTP_STATUS.unauthorized)

    const foreignOrigin = await bearerFetch(harness, '/api/v1/presets', created.secret, {
      method: 'POST',
      headers: {
        origin: 'https://evil.example',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ name: 'Evil', spec: DEFAULT_TEXT_SPEC }),
    })
    expect(foreignOrigin.status).toBe(HTTP_STATUS.forbidden)

    const crossSite = await bearerFetch(harness, '/api/v1/workspace', created.secret, {
      headers: { 'sec-fetch-site': 'cross-site' },
    })
    expect(crossSite.status).toBe(HTTP_STATUS.forbidden)

    const ok = await bearerFetch(harness, '/api/v1/workspace', created.secret)
    expect(ok.status).toBe(HTTP_STATUS.ok)
    expect(ok.headers.get('vary')).toContain('Authorization')
    expect(ok.headers.get('cache-control')).toBe('private, no-store')
  })

  it('enforces the 4-way live authorization intersection on every request', async () => {
    const editorClient = await joinAsMember(
      harness,
      ownerClient,
      organizationId,
      editorUser,
      'editor',
    )
    const created = await mintToken(editorClient, organizationId, [
      'workspace:read',
      'presets:read',
      'presets:write',
    ])

    expect(await responseStatus(bearerFetch(harness, '/api/v1/shares', created.secret))).toBe(
      HTTP_STATUS.forbidden,
    )
    expect(await responseStatus(bearerFetch(harness, '/api/v1/audit', created.secret))).toBe(
      HTTP_STATUS.forbidden,
    )
    expect(await responseStatus(bearerFetch(harness, '/api/v1/workspace', created.secret))).toBe(
      HTTP_STATUS.ok,
    )

    await seedTeamPlan(harness, organizationId, { suspended: true })
    const suspended = await bearerFetch(harness, '/api/v1/workspace', created.secret)
    expect(suspended.status).toBe(HTTP_STATUS.forbidden)
    expect(await errorCodeOf(suspended)).toBe(API_ERROR_CODE.planRequired)
    await seedTeamPlan(harness, organizationId)

    const accessData = accessMembersSchema.parse(
      await responseJson(ownerClient.get(`/api/orgs/${organizationId}/access`)),
    )
    const editorMember = accessData.members.find((member) => member.email === editorUser.email)
    expect(editorMember).toBeDefined()
    const demote = await ownerClient.request(
      `/api/orgs/${organizationId}/access/members/${editorMember?.id ?? ''}`,
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role: 'viewer' }),
      },
    )
    expect(demote.status).toBe(HTTP_STATUS.noContent)

    const deniedWrite = await bearerFetch(harness, '/api/v1/presets', created.secret, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Blocked Write', spec: DEFAULT_TEXT_SPEC }),
    })
    expect(deniedWrite.status).toBe(HTTP_STATUS.forbidden)
    expect(await responseStatus(bearerFetch(harness, '/api/v1/presets', created.secret))).toBe(
      HTTP_STATUS.ok,
    )

    expect(
      await responseStatus(
        ownerClient.request(`/api/orgs/${organizationId}/api-tokens/${created.token.id}`, {
          method: 'DELETE',
        }),
      ),
    ).toBe(HTTP_STATUS.noContent)
    expect(await responseStatus(bearerFetch(harness, '/api/v1/presets', created.secret))).toBe(
      HTTP_STATUS.unauthorized,
    )
  })

  it('supports full CRUD across workspace, presets, logos, folders, photos, shares, and audit with token provenance', async () => {
    const created = await mintToken(ownerClient, organizationId, [...API_TOKEN_SCOPES])

    const ws = v1WorkspaceResponseSchema.parse(
      await responseJson(bearerFetch(harness, '/api/v1/workspace', created.secret)),
    )
    expect(ws.organizationId).toBe(organizationId)
    expect(ws.plan).toBe('team')

    const presetCreate = await bearerFetch(harness, '/api/v1/presets', created.secret, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'API Preset', spec: DEFAULT_TEXT_SPEC }),
    })
    expect(presetCreate.status).toBe(HTTP_STATUS.created)
    const preset = watermarkDtoSchema.parse(await presetCreate.json())
    const presetList = watermarkListResponseSchema.parse(
      await responseJson(bearerFetch(harness, '/api/v1/presets', created.secret)),
    )
    expect(presetList.watermarks.map((entry) => entry.id)).toContain(preset.id)
    expect(
      await responseStatus(bearerFetch(harness, `/api/v1/presets/${preset.id}`, created.secret)),
    ).toBe(HTTP_STATUS.ok)

    const presetUpdate = await bearerFetch(
      harness,
      `/api/v1/presets/${preset.id}`,
      created.secret,
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'API Preset v2', spec: DEFAULT_TEXT_SPEC }),
      },
    )
    expect(presetUpdate.status).toBe(HTTP_STATUS.ok)

    const logoForm = new FormData()
    logoForm.append('file', new File([PNG_BYTES], 'brand.png', { type: 'image/png' }))
    logoForm.append('name', 'Brand Logo')
    logoForm.append('width', '1')
    logoForm.append('height', '1')
    const logoCreate = await bearerFetch(harness, '/api/v1/logos', created.secret, {
      method: 'POST',
      body: logoForm,
    })
    expect(logoCreate.status).toBe(HTTP_STATUS.created)
    const logo = assetDtoSchema.parse(await logoCreate.json())
    expect(
      await responseStatus(bearerFetch(harness, `/api/v1/logos/${logo.id}/file`, created.secret)),
    ).toBe(HTTP_STATUS.ok)

    const folderId = crypto.randomUUID()
    const folderCreate = await bearerFetch(harness, '/api/v1/folders', created.secret, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: folderId, kind: 'photo', name: 'Client Proofs', parentId: null }),
    })
    expect(folderCreate.status).toBe(HTTP_STATUS.ok)
    folderWriteResultSchema.parse(await folderCreate.json())
    const folders = folderListSchema.parse(
      await responseJson(bearerFetch(harness, '/api/v1/folders?kind=photo', created.secret)),
    )
    expect(folders.folders.map((entry) => entry.id)).toContain(folderId)

    const photoForm = new FormData()
    photoForm.append('file', new File([PNG_BYTES], 'proof.png', { type: 'image/png' }))
    photoForm.append('thumbnail', new File([PNG_BYTES], 'thumb.png', { type: 'image/png' }))
    photoForm.append('name', 'Proof 01')
    photoForm.append('width', '1')
    photoForm.append('height', '1')
    photoForm.append('presetId', preset.id)
    photoForm.append('folderId', folderId)
    const photoCreate = await bearerFetch(harness, '/api/v1/photos', created.secret, {
      method: 'POST',
      body: photoForm,
    })
    expect(photoCreate.status).toBe(HTTP_STATUS.created)
    const photo = photoDtoSchema.parse(await photoCreate.json())
    expect(photo.folderId).toBe(folderId)
    const photoList = photoListResponseSchema.parse(
      await responseJson(bearerFetch(harness, '/api/v1/photos', created.secret)),
    )
    expect(photoList.photos.map((entry) => entry.id)).toContain(photo.id)
    expect(
      await responseStatus(bearerFetch(harness, `/api/v1/photos/${photo.id}/file`, created.secret)),
    ).toBe(HTTP_STATUS.ok)
    expect(
      await responseStatus(
        bearerFetch(harness, `/api/v1/photos/${photo.id}/thumbnail`, created.secret),
      ),
    ).toBe(HTTP_STATUS.ok)

    const shareCreate = await bearerFetch(harness, '/api/v1/shares', created.secret, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Client Delivery', photoIds: [photo.id], expiresInDays: 7 }),
    })
    expect(shareCreate.status).toBe(HTTP_STATUS.created)
    const share = shareDtoSchema.parse(await shareCreate.json())
    const shares = shareListResponseSchema.parse(
      await responseJson(bearerFetch(harness, '/api/v1/shares', created.secret)),
    )
    expect(shares.shares.map((entry) => entry.id)).toContain(share.id)
    expect(
      await responseStatus(
        bearerFetch(harness, `/api/v1/shares/${share.id}`, created.secret, { method: 'DELETE' }),
      ),
    ).toBe(HTTP_STATUS.noContent)

    const bulkBody = JSON.stringify({ ids: [photo.id] })
    const bulkResponse = bearerFetch(harness, '/api/v1/photos/delete', created.secret, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: bulkBody,
    })
    const deleted = photoDeleteResponseSchema.parse(await responseJson(bulkResponse))
    expect(deleted.deleted).toBe(1)
    expect(
      await responseStatus(
        bearerFetch(harness, `/api/v1/logos/${logo.id}`, created.secret, { method: 'DELETE' }),
      ),
    ).toBe(HTTP_STATUS.noContent)
    expect(
      await responseStatus(
        bearerFetch(harness, `/api/v1/presets/${preset.id}`, created.secret, { method: 'DELETE' }),
      ),
    ).toBe(HTTP_STATUS.noContent)

    const audit = auditPageSchema.parse(
      await responseJson(bearerFetch(harness, '/api/v1/audit', created.secret)),
    )
    const apiEvents = audit.entries.filter((entry) => {
      const metadata: unknown = entry.metadata
      return (
        typeof metadata === 'object' &&
        metadata !== null &&
        Reflect.get(metadata, 'via') === 'api_token' &&
        Reflect.get(metadata, 'tokenId') === created.token.id
      )
    })
    expect(apiEvents.length).toBeGreaterThanOrEqual(5)
  })

  it('rate-limits abusive Bearer traffic with 429 and Retry-After', async () => {
    const limitedHarness = createTestHarness({
      apiAccess: { API_ACCESS_ENABLED: 'true' },
      rateLimit: {
        consume: (key) =>
          Promise.resolve(
            key.startsWith('api-token:')
              ? { allowed: false, retryAfter: 45 }
              : { allowed: true, retryAfter: null },
          ),
      },
    })
    const setup = await signUpOwner(limitedHarness, ownerUser, {
      name: 'Rate Limit Studio',
      slug: 'rate-limit-studio',
    })
    await seedTeamPlan(limitedHarness, setup.organizationId)
    const created = await mintToken(setup.client, setup.organizationId, ['workspace:read'])
    const blocked = await bearerFetch(limitedHarness, '/api/v1/workspace', created.secret)
    expect(blocked.status).toBe(HTTP_STATUS.tooManyRequests)
    expect(blocked.headers.get('retry-after')).toBe('45')
  })

  it('enforces locked brand presets and encoded image dimensions over /api/v1/*', async () => {
    const editorClient = await joinAsMember(
      harness,
      ownerClient,
      organizationId,
      editorUser,
      'editor',
    )
    const ownerToken = await mintToken(ownerClient, organizationId, [
      'presets:read',
      'presets:write',
      'presets:lock',
      'photos:write',
    ])
    const editorToken = await mintToken(editorClient, organizationId, [
      'presets:read',
      'presets:write',
    ])

    const created = await bearerFetch(harness, '/api/v1/presets', ownerToken.secret, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Brand Lock', spec: DEFAULT_TEXT_SPEC }),
    })
    expect(created.status).toBe(HTTP_STATUS.created)
    const preset = watermarkDtoSchema.parse(await created.json())
    expect(preset.isLocked).toBe(false)

    const locked = await bearerFetch(
      harness,
      `/api/v1/presets/${preset.id}/lock`,
      ownerToken.secret,
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ isLocked: true }),
      },
    )
    expect(locked.status).toBe(HTTP_STATUS.ok)
    expect(watermarkDtoSchema.parse(await locked.json()).isLocked).toBe(true)

    const editorEdit = await bearerFetch(
      harness,
      `/api/v1/presets/${preset.id}`,
      editorToken.secret,
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Tampered', spec: DEFAULT_TEXT_SPEC }),
      },
    )
    expect(editorEdit.status).toBe(HTTP_STATUS.forbidden)

    const editorDelete = await bearerFetch(
      harness,
      `/api/v1/presets/${preset.id}`,
      editorToken.secret,
      { method: 'DELETE' },
    )
    expect(editorDelete.status).toBe(HTTP_STATUS.forbidden)

    const editorLockAttempt = await bearerFetch(
      harness,
      `/api/v1/presets/${preset.id}/lock`,
      editorToken.secret,
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ isLocked: false }),
      },
    )
    expect(editorLockAttempt.status).toBe(HTTP_STATUS.forbidden)

    const unlocked = await bearerFetch(
      harness,
      `/api/v1/presets/${preset.id}/lock`,
      ownerToken.secret,
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ isLocked: false }),
      },
    )
    expect(unlocked.status).toBe(HTTP_STATUS.ok)
    expect(watermarkDtoSchema.parse(await unlocked.json()).isLocked).toBe(false)

    const editorEditAfterUnlock = await bearerFetch(
      harness,
      `/api/v1/presets/${preset.id}`,
      editorToken.secret,
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Unlocked Edit', spec: DEFAULT_TEXT_SPEC }),
      },
    )
    expect(editorEditAfterUnlock.status).toBe(HTTP_STATUS.ok)

    const badPhoto = new FormData()
    badPhoto.append('file', new File([PNG_BYTES], 'proof.png', { type: 'image/png' }))
    badPhoto.append('thumbnail', new File([PNG_BYTES], 'thumb.png', { type: 'image/png' }))
    badPhoto.append('name', 'Mismatched')
    badPhoto.append('width', '999')
    badPhoto.append('height', '999')
    const rejected = await bearerFetch(harness, '/api/v1/photos', ownerToken.secret, {
      method: 'POST',
      body: badPhoto,
    })
    expect(rejected.status).toBe(HTTP_STATUS.badRequest)
  })

  it('blocks deleting a logo referenced by a preset, persists photo delete cleanup, and tags folder audit receipts with token provenance', async () => {
    const ownerToken = await mintToken(ownerClient, organizationId, [
      'logos:read',
      'logos:write',
      'presets:read',
      'presets:write',
      'folders:write',
      'photos:write',
      'photos:delete',
      'audit:read',
    ])

    // Upload a logo and attach it to a saved preset.
    const logoForm = new FormData()
    logoForm.append('file', new File([PNG_BYTES], 'brand.png', { type: 'image/png' }))
    logoForm.append('name', 'Brand Mark')
    logoForm.append('width', '1')
    logoForm.append('height', '1')
    const uploadedLogo = await bearerFetch(harness, '/api/v1/logos', ownerToken.secret, {
      method: 'POST',
      body: logoForm,
    })
    expect(uploadedLogo.status).toBe(HTTP_STATUS.created)
    const logo = await uploadedLogo.json<{ id: string }>()

    const presetResp = await bearerFetch(harness, '/api/v1/presets', ownerToken.secret, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Logo Preset',
        spec: {
          ...DEFAULT_TEXT_SPEC,
          kind: 'image',
          assetId: logo.id,
        },
      }),
    })
    expect(presetResp.status).toBe(HTTP_STATUS.created)
    const preset = watermarkDtoSchema.parse(await presetResp.json())

    // Deleting a referenced logo must fail with 409 Conflict and preserve the asset.
    const blockedDelete = await bearerFetch(
      harness,
      `/api/v1/logos/${logo.id}`,
      ownerToken.secret,
      { method: 'DELETE' },
    )
    expect(blockedDelete.status).toBe(HTTP_STATUS.conflict)
    const preservedLogo = await bearerFetch(
      harness,
      `/api/v1/logos/${logo.id}/file`,
      ownerToken.secret,
    )
    expect(preservedLogo.status).toBe(HTTP_STATUS.ok)

    // Once the preset is deleted, logo deletion succeeds via uploads.deleteLogo.
    const presetDeleted = await bearerFetch(
      harness,
      `/api/v1/presets/${preset.id}`,
      ownerToken.secret,
      { method: 'DELETE' },
    )
    expect(presetDeleted.status).toBe(HTTP_STATUS.noContent)
    const logoDeleted = await bearerFetch(harness, `/api/v1/logos/${logo.id}`, ownerToken.secret, {
      method: 'DELETE',
    })
    expect(logoDeleted.status).toBe(HTTP_STATUS.noContent)

    // Folder creation must include API token provenance in its transactional audit receipt.
    const folderResp = await bearerFetch(harness, '/api/v1/folders', ownerToken.secret, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: '11111111-1111-4111-8111-111111111111',
        kind: 'photo',
        name: 'API Folder',
        parentId: null,
      }),
    })
    expect(folderResp.status).toBe(HTTP_STATUS.ok)

    const auditResp = await bearerFetch(harness, '/api/v1/audit', ownerToken.secret)
    expect(auditResp.status).toBe(HTTP_STATUS.ok)
    const auditPage = await auditResp.json<{
      entries: { action: string; metadata: Record<string, unknown> }[]
    }>()
    const folderEntry = auditPage.entries.find((entry) => entry.action === 'folder.created')
    expect(folderEntry?.metadata).toMatchObject({
      via: 'api_token',
      tokenId: ownerToken.token.id,
      keyPrefix: ownerToken.token.keyPrefix,
    })

    // Photo delete must commit cleanup intent before physical R2 deletion.
    const photoForm = new FormData()
    photoForm.append('file', new File([PNG_BYTES], 'delete-me.png', { type: 'image/png' }))
    photoForm.append('thumbnail', new File([PNG_BYTES], 'thumb.png', { type: 'image/png' }))
    photoForm.append('name', 'Delete Me')
    photoForm.append('width', '1')
    photoForm.append('height', '1')
    const uploadedPhoto = await bearerFetch(harness, '/api/v1/photos', ownerToken.secret, {
      method: 'POST',
      body: photoForm,
    })
    expect(uploadedPhoto.status).toBe(HTTP_STATUS.created)
    const photo = await uploadedPhoto.json<{ id: string }>()

    const deletedPhoto = await bearerFetch(harness, '/api/v1/photos/delete', ownerToken.secret, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ids: [photo.id] }),
    })
    expect(deletedPhoto.status).toBe(HTTP_STATUS.ok)
    expect(await deletedPhoto.json<{ deleted: number }>()).toEqual({ deleted: 1 })
  })
})
