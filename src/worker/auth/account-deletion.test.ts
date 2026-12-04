/**
 * Account deletion policy through real Better Auth (memory adapter): who may
 * delete, what is refused with which code, that a recent sign-in is required,
 * and that both the self-service and the administrator path finish cleanup.
 * The D1 batch itself is proven in `account-deletion.workers.test.ts`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { cloudConnectSchema } from '../../shared/cloud-connections'
import {
  ACCOUNT_DELETION_BAN_PREFIX,
  ACCOUNT_DELETION_ERROR,
  AUTH_RECENT_AUTHENTICATION_REQUIRED,
  RECENT_AUTHENTICATION_WINDOW_MS,
} from '../../shared/constants'
import { DEFAULT_TEXT_SPEC } from '../../shared/watermark'
import { joinAsMember, TestClient } from '../test-support/client'
import { dropboxConnectionFetch } from '../test-support/dropbox-replies'
import { responseJson, responseStatus } from '../test-support/response'
import { createTestHarness, type TestHarness } from '../test-support/test-app'
import { cleanupUploads, persistUpload } from '../upload-lifecycle'
import { UPLOAD_POLICY } from '../upload-store'

const PASSWORD = 'account deletion node passphrase'
const sessionSchema = z.object({ user: z.object({ id: z.string() }) })
const CLOUD = {
  CLOUD_TOKEN_SECRET: 'fixture-cloud-key-more-than-32-characters',
  DROPBOX_APP_KEY: 'fixture-dropbox-app',
  DROPBOX_APP_SECRET: 'fixture-dropbox-secret',
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function signedUp(harness: TestHarness, name = 'Deleting person') {
  const client = new TestClient(harness.app, harness.env)
  const credentials = { name, email: `${crypto.randomUUID()}@example.test`, password: PASSWORD }
  await client.signUpAndVerify(harness.mailbox, credentials)
  const userId = sessionSchema.parse(await responseJson(client.get('/api/auth/get-session'))).user
    .id
  const organizationId = await harness.services.accounts.ensurePrivateWorkspace(userId)
  return { client, credentials, userId, organizationId }
}

async function savePhoto(harness: TestHarness, scope: { userId: string; organizationId: string }) {
  const id = crypto.randomUUID()
  const key = `org/${scope.organizationId}/photos/${id}`
  const keys = [key, `${key}-thumbnail`]
  const bytes = new Uint8Array([1, 2, 3]).buffer
  await persistUpload(
    harness.services,
    {
      id: crypto.randomUUID(),
      organizationId: scope.organizationId,
      userId: scope.userId,
      uploadId: id,
      kind: 'photo',
      fingerprint: 'node-fixture',
      keys,
      bytes: bytes.byteLength * keys.length,
      expiresAt: new Date(Date.now() + UPLOAD_POLICY.leaseMs),
    },
    {
      kind: 'photo',
      value: {
        id,
        organizationId: scope.organizationId,
        createdBy: scope.userId,
        key,
        thumbnailKey: keys[1] ?? key,
        thumbnailSize: bytes.byteLength,
        name: 'Fixture',
        contentType: 'image/png',
        size: bytes.byteLength,
        width: 1,
        height: 1,
        presetId: null,
        presetName: null,
      },
    },
    {
      organizationId: scope.organizationId,
      actorUserId: scope.userId,
      action: 'fixture.saved',
      targetType: 'photo',
    },
    keys.map((part) => ({ key: part, bytes, contentType: 'image/png' })),
  )
  return keys
}

async function deletionEntry(harness: TestHarness) {
  const entries = await harness.audit.listAll()
  return entries.find((entry) => entry.action === 'account.deleted')
}

async function codeOf(response: Promise<Response>) {
  return z.object({ code: z.string() }).parse(await responseJson(response)).code
}

/** Connects Dropbox through the real OAuth routes; `revocation` answers the later revoke call. */
async function connectDropbox(client: TestClient, revocation: () => Promise<Response>) {
  const fetcher = dropboxConnectionFetch().mockImplementationOnce(revocation)
  vi.stubGlobal('fetch', fetcher)
  const start = cloudConnectSchema.parse(
    await responseJson(client.post('/api/me/cloud/dropbox/connect', {})),
  )
  const state = new URL(start.authorizationUrl).searchParams.get('state') ?? ''
  expect(
    await responseStatus(client.get(`/api/cloud/dropbox/callback?state=${state}&code=ok`)),
  ).toBe(200)
  return fetcher
}

async function siteOwner(harness: TestHarness) {
  const owner = await signedUp(harness, 'Site owner')
  expect(await harness.services.users.promoteToSiteOwner(owner.credentials.email)).toBe(true)
  await owner.client.signIn(owner.credentials)
  return owner
}

describe('self-service account deletion', () => {
  it('needs a sign-in from the last few minutes', async () => {
    const harness = createTestHarness()
    const person = await signedUp(harness)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + RECENT_AUTHENTICATION_WINDOW_MS + 1)
    expect(await codeOf(person.client.post('/api/auth/delete-user', {}))).toBe(
      AUTH_RECENT_AUTHENTICATION_REQUIRED,
    )
    vi.useRealTimers()
    await person.client.signIn(person.credentials)
    expect(await responseStatus(person.client.post('/api/auth/delete-user', {}))).toBe(200)
  })

  it('signs the person out everywhere, revokes cloud storage and queues personal files', async () => {
    const harness = createTestHarness({ cloudConnections: CLOUD })
    const person = await signedUp(harness)
    const elsewhere = new TestClient(harness.app, harness.env)
    await elsewhere.signIn(person.credentials)
    const keys = await savePhoto(harness, person)
    const fetcher = await connectDropbox(person.client, () =>
      Promise.resolve(new Response(null, { status: 200 })),
    )

    const response = await person.client.post('/api/auth/delete-user', {})
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ success: true, message: 'User deleted' })

    expect(fetcher.mock.calls[2]?.[0]).toBe('https://api.dropboxapi.com/2/auth/token/revoke')
    expect(await harness.services.cloud.find(person.userId, 'dropbox')).toMatchObject({
      status: 'disconnected',
      refreshCipher: null,
    })
    for (const client of [person.client, elsewhere])
      expect(await responseJson(client.get('/api/auth/get-session'))).toBeNull()
    expect(
      await responseStatus(
        new TestClient(harness.app, harness.env).post('/api/auth/sign-in/email', {
          email: person.credentials.email,
          password: PASSWORD,
        }),
      ),
    ).toBe(401)
    const entries = await harness.audit.listAll()
    expect(entries.find((entry) => entry.action === 'account.deleted')).toMatchObject({
      actorUserId: person.userId,
      targetId: person.userId,
      metadata: {
        initiatedBy: 'self',
        removedWorkspaces: 0,
        cloudConnections: [{ provider: 'dropbox', providerRevoked: true }],
      },
    })
    expect(JSON.stringify(entries)).not.toContain(`"${person.credentials.email}"`)
    for (const key of keys) expect(await harness.objects.get(key)).not.toBeNull()
    expect(await cleanupUploads(harness.services)).toBe(0)
    for (const key of keys) expect(await harness.objects.get(key)).toBeNull()
  })

  it('records a provider that refuses revocation without blocking the deletion', async () => {
    const harness = createTestHarness({ cloudConnections: CLOUD })
    const person = await signedUp(harness)
    await connectDropbox(person.client, () => Promise.reject(new TypeError('Offline')))
    expect(await responseStatus(person.client.post('/api/auth/delete-user', {}))).toBe(200)
    const entry = await deletionEntry(harness)
    expect(entry?.metadata).toMatchObject({
      cloudConnections: [{ provider: 'dropbox', providerRevoked: false }],
    })
  })

  it.each([
    ['the site owner', ACCOUNT_DELETION_ERROR.siteOwner, 403],
    [
      'someone sharing their personal workspace',
      ACCOUNT_DELETION_ERROR.personalWorkspaceShared,
      409,
    ],
    ['the only owner of a workspace with members', ACCOUNT_DELETION_ERROR.soleOwner, 409],
    [
      'the only member of a workspace with content',
      ACCOUNT_DELETION_ERROR.workspaceHasContent,
      409,
    ],
  ] as const)('refuses %s and changes nothing', async (situation, code, status) => {
    const harness = createTestHarness()
    const person =
      situation === 'the site owner' ? await siteOwner(harness) : await signedUp(harness)
    if (situation === 'someone sharing their personal workspace') {
      const guest = await signedUp(harness, 'Guest')
      expect(
        await harness.services.workspaceAccess.add(
          person.organizationId,
          person.userId,
          guest.credentials.email,
          'viewer',
        ),
      ).toBe(true)
    } else if (situation.startsWith('the only')) {
      const workspace = await person.client.createOrganization(
        'Team',
        `team-${crypto.randomUUID()}`,
      )
      if (situation === 'the only owner of a workspace with members')
        await joinAsMember(
          harness,
          person.client,
          workspace,
          { name: 'Member', email: `${crypto.randomUUID()}@example.test`, password: PASSWORD },
          'editor',
        )
      else
        await harness.services.watermarks.create({
          id: crypto.randomUUID(),
          organizationId: workspace,
          name: 'Team preset',
          createdBy: person.userId,
          spec: DEFAULT_TEXT_SPEC,
        })
    }
    const response = await person.client.post('/api/auth/delete-user', {})
    expect(response.status).toBe(status)
    expect(await codeOf(Promise.resolve(response))).toBe(code)
    expect(await responseJson(person.client.get('/api/auth/get-session'))).toMatchObject({
      user: { id: person.userId, banned: false },
    })
  })

  it('keeps a moderator’s ban out of self-service but resumes its own unfinished deletion', async () => {
    const harness = createTestHarness()
    const context = await harness.services.auth.$context
    const moderated = await signedUp(harness)
    await context.internalAdapter.updateUser(moderated.userId, {
      banned: true,
      banReason: 'Moderation',
    })
    expect(await codeOf(moderated.client.post('/api/auth/delete-user', {}))).toBe('BANNED_USER')
    const unfinished = await signedUp(harness)
    await context.internalAdapter.updateUser(unfinished.userId, {
      banned: true,
      banReason: `${ACCOUNT_DELETION_BAN_PREFIX}earlier-attempt`,
    })
    expect(await responseStatus(unfinished.client.post('/api/auth/delete-user', {}))).toBe(200)
    expect(await context.internalAdapter.findUserById(unfinished.userId)).toBeNull()
  })

  it('lets the account sign in again once a deletion that died part-way has expired', async () => {
    const harness = createTestHarness()
    const context = await harness.services.auth.$context
    const person = await signedUp(harness)
    // What a request that died after placing its ban leaves behind, once the
    // ban's window has passed.
    await context.internalAdapter.updateUser(person.userId, {
      banned: true,
      banReason: `${ACCOUNT_DELETION_BAN_PREFIX}died-part-way`,
      banExpires: new Date(Date.now() - 1),
    })
    const again = new TestClient(harness.app, harness.env)
    await again.signIn(person.credentials)
    expect(await context.internalAdapter.findUserById(person.userId)).toMatchObject({
      banned: false,
    })
    expect(await responseStatus(again.post('/api/auth/delete-user', {}))).toBe(200)
    expect(await context.internalAdapter.findUserById(person.userId)).toBeNull()
  })

  it('lifts its temporary ban and keeps the account when staging cannot finish', async () => {
    const harness = createTestHarness()
    const person = await signedUp(harness)
    vi.spyOn(harness.services.deletions, 'stage')
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(new Error('Storage unavailable'))
    for (const attempt of [0, 1]) {
      const response = await person.client.post('/api/auth/delete-user', {})
      expect({ attempt, status: response.status }).toEqual({ attempt, status: 503 })
      expect(await codeOf(Promise.resolve(response))).toBe(ACCOUNT_DELETION_ERROR.pending)
      expect(await responseJson(person.client.get('/api/auth/get-session'))).toMatchObject({
        user: { id: person.userId, banned: false, banReason: null },
      })
    }
    expect(await responseStatus(person.client.post('/api/auth/delete-user', {}))).toBe(200)
  })

  it('refuses a deletion that does not come from an account deletion endpoint', async () => {
    const harness = createTestHarness()
    const person = await signedUp(harness)
    const context = await harness.services.auth.$context
    await expect(context.internalAdapter.deleteUser(person.userId)).rejects.toMatchObject({
      statusCode: 403,
    })
    expect(await context.internalAdapter.findUserById(person.userId)).not.toBeNull()
  })
})

describe('administrator removal', () => {
  it('runs the same cleanup and records the administrator', async () => {
    const harness = createTestHarness()
    const owner = await siteOwner(harness)
    const person = await signedUp(harness)
    const keys = await savePhoto(harness, person)
    const response = await owner.client.post('/api/auth/admin/remove-user', {
      userId: person.userId,
    })
    expect(response.status).toBe(200)
    expect(await responseJson(person.client.get('/api/auth/get-session'))).toBeNull()
    expect(await deletionEntry(harness)).toMatchObject({
      actorUserId: owner.userId,
      targetId: person.userId,
      metadata: { initiatedBy: 'administrator' },
    })
    expect(await harness.services.photos.find(person.organizationId, keys[0] ?? '')).toBeNull()
    expect(await cleanupUploads(harness.services)).toBe(0)
    for (const key of keys) expect(await harness.objects.get(key)).toBeNull()
  })

  it('cannot orphan the content of a person who still shares their workspace', async () => {
    const harness = createTestHarness()
    const owner = await siteOwner(harness)
    const person = await signedUp(harness)
    const guest = await signedUp(harness, 'Guest')
    expect(
      await harness.services.workspaceAccess.add(
        person.organizationId,
        person.userId,
        guest.credentials.email,
        'viewer',
      ),
    ).toBe(true)
    const keys = await savePhoto(harness, person)
    expect(
      await codeOf(owner.client.post('/api/auth/admin/remove-user', { userId: person.userId })),
    ).toBe(ACCOUNT_DELETION_ERROR.personalWorkspaceShared)
    expect(await harness.services.uploads.hasContent(person.organizationId)).toBe(true)
    for (const key of keys) expect(await harness.objects.get(key)).not.toBeNull()
  })
})
