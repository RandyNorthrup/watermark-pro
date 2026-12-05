/**
 * Runs inside workerd with real D1 and a real R2 bucket binding. Proves the
 * library stores (Drizzle queries, the json_extract reference count, R2 put
 * and get with content-type metadata) against the actual runtime rather than
 * the in-memory doubles used by the Node route tests.
 */
import { env } from 'cloudflare:workers'

import { beforeAll, describe, expect, it } from 'vitest'

import {
  assetDtoSchema,
  photoDtoSchema,
  photoListResponseSchema,
  publicShareSchema,
  shareDtoSchema,
} from '../shared/api'
import { watermarkDtoSchema, watermarkListResponseSchema } from '../shared/api-watermark'
import { HTTP_STATUS, SHARE_PATH_PREFIX } from '../shared/constants'
import { DEFAULT_STYLE, DEFAULT_TEXT_SPEC } from '../shared/watermark'
import { createApp } from './index'
import { getServices } from './services'
import { TestClient } from './test-support/client'

async function statusOf(client: TestClient, path: string): Promise<number> {
  const response = await client.get(path)
  return response.status
}

const app = createApp()
const owner = {
  name: 'Lena Library',
  email: 'lena@example.test',
  password: 'a perfectly fine passphrase',
}
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])

function mailbox() {
  const { devMailbox } = getServices(env)
  if (devMailbox === undefined) {
    throw new Error('workers tests expect EMAIL_PROVIDER=console')
  }
  return devMailbox
}

describe('library over D1 and R2', () => {
  let client: TestClient
  let organizationId: string

  beforeAll(async () => {
    client = new TestClient(app, env)
    await client.signUpAndVerify(mailbox(), owner)
    organizationId = await client.createOrganization('Library Studio', 'library-studio')
  })

  it('round-trips a preset through the watermark table', async () => {
    const created = await client.post(`/api/orgs/${organizationId}/watermarks`, {
      name: 'D1 preset',
      spec: DEFAULT_TEXT_SPEC,
    })
    expect(created.status).toBe(HTTP_STATUS.created)
    const dto = watermarkDtoSchema.parse(await created.json())

    const rows = await getServices(env).db.query.watermark.findMany()
    expect(rows.map((row) => row.id)).toEqual([dto.id])
    expect(rows[0]?.spec).toEqual(DEFAULT_TEXT_SPEC)

    const listed = await client.get(`/api/orgs/${organizationId}/watermarks`)
    expect(watermarkListResponseSchema.parse(await listed.json()).watermarks).toHaveLength(1)

    const edit = (name: string) =>
      client.request(`/api/orgs/${organizationId}/watermarks/${dto.id}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, spec: DEFAULT_TEXT_SPEC, expectedUpdatedAt: dto.updatedAt }),
      })
    const competing = await Promise.all([edit('Concurrent A'), edit('Concurrent B')])
    expect(
      competing.map((response) => response.status).toSorted((first, second) => first - second),
    ).toEqual([HTTP_STATUS.ok, HTTP_STATUS.conflict])
    const finalRows = await getServices(env).db.query.watermark.findMany()
    expect(finalRows).toHaveLength(1)
    expect(['Concurrent A', 'Concurrent B']).toContain(finalRows[0]?.name)

    const locked = await client.request(`/api/orgs/${organizationId}/watermarks/${dto.id}/lock`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ isLocked: true }),
    })
    expect(locked.status).toBe(HTTP_STATUS.ok)
    expect(watermarkDtoSchema.parse(await locked.json()).isLocked).toBe(true)
    const lockedRows = await getServices(env).db.query.watermark.findMany()
    expect(lockedRows[0]?.isLocked).toBe(true)

    const unlocked = await client.request(`/api/orgs/${organizationId}/watermarks/${dto.id}/lock`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ isLocked: false }),
    })
    expect(unlocked.status).toBe(HTTP_STATUS.ok)
    expect(watermarkDtoSchema.parse(await unlocked.json()).isLocked).toBe(false)
  })

  it('stores logo bytes in R2 and blocks deletion while a preset references them', async () => {
    const form = new FormData()
    form.append('file', new File([PNG_BYTES], 'mark.png', { type: 'image/png' }))
    form.append('name', 'Mark')
    form.append('width', '10')
    form.append('height', '10')
    const uploaded = await client.request(`/api/orgs/${organizationId}/assets`, {
      method: 'POST',
      body: form,
    })
    expect(uploaded.status).toBe(HTTP_STATUS.created)
    const asset = assetDtoSchema.parse(await uploaded.json())

    const record = await getServices(env).assets.find(organizationId, asset.id)
    if (record === null) throw new Error('Missing uploaded logo metadata')
    const stored = await env.BUCKET.get(record.key)
    expect(stored?.httpMetadata?.contentType).toBe('image/png')
    expect(new Uint8Array((await stored?.arrayBuffer()) ?? new ArrayBuffer(0))).toEqual(PNG_BYTES)

    const served = await client.get(`/api/orgs/${organizationId}/assets/${asset.id}/file`)
    expect(served.status).toBe(HTTP_STATUS.ok)
    expect(served.headers.get('content-length')).toBe(String(PNG_BYTES.byteLength))

    const preset = await client.post(`/api/orgs/${organizationId}/watermarks`, {
      name: 'Logo preset',
      spec: {
        kind: 'image',
        assetId: asset.id,
        placement: { mode: 'smart' },
        contrast: { mode: 'auto' },
        style: DEFAULT_STYLE,
      },
    })
    expect(preset.status).toBe(HTTP_STATUS.created)
    const blocked = await client.request(`/api/orgs/${organizationId}/assets/${asset.id}`, {
      method: 'DELETE',
    })
    expect(blocked.status).toBe(HTTP_STATUS.conflict)

    const presetId = watermarkDtoSchema.parse(await preset.json()).id
    await client.request(`/api/orgs/${organizationId}/watermarks/${presetId}`, {
      method: 'DELETE',
    })
    const removed = await client.request(`/api/orgs/${organizationId}/assets/${asset.id}`, {
      method: 'DELETE',
    })
    expect(removed.status).toBe(HTTP_STATUS.noContent)
    expect(await env.BUCKET.get(record.key)).toBeNull()
  })

  it('stores photos with thumbnails, pages and searches them, and deletes in bulk', async () => {
    const ids: string[] = []
    for (const name of ['Alpha shot', 'Beta shot', 'Gamma 100%']) {
      const form = new FormData()
      form.append('file', new File([PNG_BYTES], 'photo.png', { type: 'image/png' }))
      form.append('thumbnail', new File([PNG_BYTES], 'thumb.png', { type: 'image/png' }))
      form.append('name', name)
      form.append('width', '20')
      form.append('height', '10')
      const uploaded = await client.request(`/api/orgs/${organizationId}/photos`, {
        method: 'POST',
        body: form,
      })
      expect(uploaded.status).toBe(HTTP_STATUS.created)
      ids.push(photoDtoSchema.parse(await uploaded.json()).id)
    }
    const rows = await getServices(env).db.query.photo.findMany()
    expect(rows).toHaveLength(3)
    const first = ids[0] ?? ''
    const firstRecord = rows.find((row) => row.id === first)
    if (firstRecord === undefined) throw new Error('Missing uploaded photo metadata')
    expect(await env.BUCKET.get(firstRecord.key)).not.toBeNull()
    expect(await env.BUCKET.get(firstRecord.thumbnailKey)).not.toBeNull()

    const listed = await client.get(`/api/orgs/${organizationId}/photos`)
    const page = photoListResponseSchema.parse(await listed.json())
    expect(page.photos.map((photo) => photo.name)).toEqual([
      'Gamma 100%',
      'Beta shot',
      'Alpha shot',
    ])

    const searched = await client.get(`/api/orgs/${organizationId}/photos?search=100%25`)
    expect(photoListResponseSchema.parse(await searched.json()).photos.map((p) => p.name)).toEqual([
      'Gamma 100%',
    ])

    const removed = await client.post(`/api/orgs/${organizationId}/photos/delete`, {
      ids: ids.slice(0, 2),
    })
    expect(removed.status).toBe(HTTP_STATUS.ok)
    expect(await env.BUCKET.get(firstRecord.key)).toBeNull()
    expect(await env.BUCKET.get(firstRecord.thumbnailKey)).toBeNull()
    expect(await getServices(env).db.query.photo.findMany()).toHaveLength(1)
  })

  it('publishes a share link through the share table and revokes it', async () => {
    const [remaining] = await getServices(env).db.query.photo.findMany()
    expect(remaining).toBeDefined()
    const created = await client.post(`/api/orgs/${organizationId}/shares`, {
      title: 'Client preview',
      photoIds: [remaining?.id ?? ''],
      expiresInDays: 1,
    })
    expect(created.status).toBe(HTTP_STATUS.created)
    const share = shareDtoSchema.parse(await created.json())
    const token = new URL(share.url).pathname.slice(SHARE_PATH_PREFIX.length)
    const anonymous = new TestClient(app, env)
    const view = await anonymous.get(`/api/share/${token}`)
    expect(view.status).toBe(HTTP_STATUS.ok)
    expect(publicShareSchema.parse(await view.json()).photos).toHaveLength(1)
    const file = await anonymous.get(`/api/share/${token}/photos/${remaining?.id ?? ''}/file`)
    expect(file.status).toBe(HTTP_STATUS.ok)

    const revoked = await client.post(`/api/orgs/${organizationId}/shares/${share.id}/revoke`, {})
    expect(revoked.status).toBe(HTTP_STATUS.ok)
    expect(await statusOf(anonymous, `/api/share/${token}`)).toBe(HTTP_STATUS.notFound)
    const rows = await getServices(env).db.query.share.findMany()
    expect(rows[0]?.revokedAt).not.toBeNull()
  })
})
