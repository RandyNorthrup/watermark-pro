/**
 * Account deletion over real D1, R2 and Better Auth: what the staging batch
 * removes and queues, what the scheduled cleanup then erases, what survives,
 * and that every refusal or failure leaves the account and its content intact.
 */
import { env } from 'cloudflare:workers'

import { eq } from 'drizzle-orm'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { ACCOUNT_DELETION_ERROR } from '../shared/constants'
import { DEFAULT_STYLE } from '../shared/watermark'
import {
  cloudConnection,
  member,
  passkey,
  photo,
  referralLink,
  siteInvitation,
  twoFactor,
  uploadReservation,
  workspaceFolder,
} from './db/schema'
import { createApp } from './index'
import { getServices } from './services'
import { signShareToken } from './share-token'
import { TestClient } from './test-support/client'
import { responseJson, responseStatus } from './test-support/response'
import { cleanupUploads, persistUpload } from './upload-lifecycle'
import { UPLOAD_POLICY, type UploadRecord, type UploadReservation } from './upload-store'

const services = getServices(env)
const app = createApp({ resolveServices: () => services })
const sessionSchema = z.object({ user: z.object({ id: z.string() }) })
const PASSWORD = 'account deletion fixture passphrase'
const PAYLOAD = new Uint8Array([7, 11, 13]).buffer
let networkIdentity = 0

/** Separate TEST-NET addresses keep the real per-address auth limiter out of the way. */
class DeletionClient extends TestClient {
  readonly #address = `192.0.2.${String(++networkIdentity)}`
  constructor() {
    super(app, env)
  }
  override async request(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers)
    headers.set('cf-connecting-ip', this.#address)
    return await super.request(path, { ...init, headers })
  }
}

interface Person {
  userId: string
  organizationId: string
  client: DeletionClient
  credentials: { name: string; email: string; password: string }
}

let manager: Person

async function person(name = 'Deletion account'): Promise<Person> {
  const mailbox = services.devMailbox
  if (mailbox === undefined) throw new Error('Deletion fixtures need the console mailbox.')
  const client = new DeletionClient()
  const credentials = { name, email: `${crypto.randomUUID()}@example.test`, password: PASSWORD }
  await client.signUpAndVerify(mailbox, credentials)
  const { userId } = {
    userId: sessionSchema.parse(await responseJson(client.get('/api/auth/get-session'))).user.id,
  }
  const organizationId = await services.accounts.ensurePrivateWorkspace(userId)
  return { userId, organizationId, client, credentials }
}

function upload(scope: { userId: string; organizationId: string }, kind: 'photo' | 'logo') {
  const id = crypto.randomUUID()
  const lease = crypto.randomUUID()
  const key = `org/${scope.organizationId}/${kind}/${id}/${lease}`
  const keys = kind === 'photo' ? [key, `${key}-thumbnail`] : [key]
  const reservation: UploadReservation = {
    id: lease,
    organizationId: scope.organizationId,
    userId: scope.userId,
    uploadId: id,
    kind,
    fingerprint: 'deletion-fixture',
    keys,
    bytes: PAYLOAD.byteLength * keys.length,
    expiresAt: new Date(Date.now() + UPLOAD_POLICY.leaseMs),
  }
  const value = {
    id,
    organizationId: scope.organizationId,
    createdBy: scope.userId,
    key,
    name: 'Deletion fixture',
    contentType: 'image/png',
    size: PAYLOAD.byteLength,
    width: 1,
    height: 1,
  }
  const record: UploadRecord =
    kind === 'photo'
      ? {
          kind,
          value: {
            ...value,
            thumbnailKey: `${key}-thumbnail`,
            thumbnailSize: PAYLOAD.byteLength,
            presetId: null,
            presetName: null,
          },
        }
      : { kind, value: { ...value, kind: 'logo' } }
  return {
    id,
    reservation,
    record,
    parts: keys.map((part) => ({ key: part, bytes: PAYLOAD, contentType: 'image/png' })),
  }
}

/** A photo in a nested folder, a logo used by a preset, and a live sharing link. */
async function content(scope: { userId: string; organizationId: string }) {
  const image = upload(scope, 'photo')
  const logo = upload(scope, 'logo')
  for (const item of [image, logo])
    await persistUpload(
      services,
      item.reservation,
      item.record,
      {
        organizationId: scope.organizationId,
        actorUserId: scope.userId,
        action: 'fixture.uploaded',
        targetType: item.record.kind,
      },
      item.parts,
    )
  const parent = crypto.randomUUID()
  const child = crypto.randomUUID()
  for (const [id, parentId] of [
    [parent, null],
    [child, parent],
  ] as const)
    await services.db.insert(workspaceFolder).values({
      id,
      organizationId: scope.organizationId,
      kind: 'photo',
      name: id,
      nameKey: id,
      parentId,
      versionId: crypto.randomUUID(),
      createdBy: scope.userId,
    })
  await services.db.update(photo).set({ folderId: child }).where(eq(photo.id, image.id))
  await services.watermarks.create({
    id: crypto.randomUUID(),
    organizationId: scope.organizationId,
    name: 'Logo preset',
    createdBy: scope.userId,
    spec: {
      kind: 'image',
      assetId: logo.id,
      placement: { mode: 'smart' },
      contrast: { mode: 'auto' },
      style: DEFAULT_STYLE,
    },
  })
  const link = await services.shares.create({
    id: crypto.randomUUID(),
    organizationId: scope.organizationId,
    title: 'Fixture share',
    photoIds: [image.id],
    expiresAt: 0,
    createdBy: scope.userId,
  })
  const token = await signShareToken(services.config.BETTER_AUTH_SECRET, {
    id: link.id,
    expiresAt: 0,
  })
  return { link, token, keys: [...image.reservation.keys, ...logo.reservation.keys] }
}

async function count(table: string, column: string, value: string): Promise<number> {
  const row = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${column} = ?`)
    .bind(value)
    .first<{ n: number }>()
  return row?.n ?? -1
}

async function cleanupQueue(organizationId: string) {
  const result = await env.DB.prepare(
    "SELECT keys FROM upload_reservation WHERE organization_id = ? AND status = 'cleanup'",
  )
    .bind(organizationId)
    .all<{ keys: string }>()
  return result.results.flatMap((row) => z.array(z.string()).parse(JSON.parse(row.keys)))
}

async function stored(key: string) {
  const object = await env.BUCKET.get(key)
  return await object?.arrayBuffer()
}

async function hasWorkspace(id: string) {
  const rows = await count('organization', 'id', id)
  return rows === 1
}

/** The queued keys, in a stable order. */
async function queuedKeys(organizationId: string) {
  const keys = await cleanupQueue(organizationId)
  return keys.toSorted((left, right) => left.localeCompare(right))
}

function sortedKeys(keys: string[]) {
  return keys.toSorted((left, right) => left.localeCompare(right))
}

async function auditRows(action: string, targetId: string) {
  const result = await env.DB.prepare(
    'SELECT organization_id, actor_user_id, metadata FROM audit_log WHERE action = ? AND target_id = ?',
  )
    .bind(action, targetId)
    .all<{
      organization_id: string | null
      actor_user_id: string | null
      metadata: string | null
    }>()
  return result.results
}

async function remove(actor: 'self' | 'admin', target: Person) {
  return actor === 'self'
    ? await target.client.post('/api/auth/delete-user', {})
    : await manager.client.post('/api/auth/admin/remove-user', { userId: target.userId })
}

beforeAll(async () => {
  manager = await person('Deletion site owner')
  expect(await services.users.promoteToSiteOwner(manager.credentials.email)).toBe(true)
  // A fresh sign-in after promotion carries the owner role and recent proof.
  await manager.client.signIn(manager.credentials)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('account deletion over D1 and R2', () => {
  it.each(['self', 'admin'] as const)(
    '%s deletion queues every personal file, removes the records and keeps what belongs to others',
    async (actor) => {
      const target = await person()
      const saved = await content(target)
      // A co-owned shared workspace keeps its content and loses only the membership.
      const coOwner = await person('Co-owner')
      const coOwned = await target.client.createOrganization(
        'Co-owned',
        `co-owned-${crypto.randomUUID()}`,
      )
      await services.db.insert(member).values({
        id: crypto.randomUUID(),
        organizationId: coOwned,
        userId: coOwner.userId,
        role: 'owner',
        createdAt: new Date(),
      })
      const shared = await content({ userId: target.userId, organizationId: coOwned })
      // A workspace someone else owns, where the account is only a member.
      const other = await person('Other owner')
      const othersWorkspace = await other.client.createOrganization(
        'Others',
        `others-${crypto.randomUUID()}`,
      )
      expect(
        await services.workspaceAccess.add(
          othersWorkspace,
          other.userId,
          target.credentials.email,
          'editor',
        ),
      ).toBe(true)
      // Rows held only through the account: tokens, a second factor, a referral invitation.
      await services.db.insert(cloudConnection).values({
        userId: target.userId,
        provider: 'dropbox',
        status: 'connected',
        accessCipher: 'not-a-real-cipher',
        refreshCipher: 'not-a-real-cipher',
      })
      await services.db.insert(twoFactor).values({
        id: crypto.randomUUID(),
        userId: target.userId,
        secret: 'fixture',
        backupCodes: 'fixture',
      })
      await services.db.insert(passkey).values({
        id: crypto.randomUUID(),
        userId: target.userId,
        publicKey: 'fixture',
        credentialID: crypto.randomUUID(),
        counter: 0,
        deviceType: 'singleDevice',
        backedUp: false,
      })
      const referral = crypto.randomUUID()
      await services.db.insert(referralLink).values({
        id: referral,
        userId: target.userId,
        nonce: referral,
        tokenHash: referral,
      })
      await services.db.insert(siteInvitation).values({
        id: crypto.randomUUID(),
        inviterId: target.userId,
        email: `${crypto.randomUUID()}@example.test`,
        tokenHash: crypto.randomUUID(),
        referralId: referral,
        expiresAt: new Date(Date.now() + UPLOAD_POLICY.leaseMs),
      })
      expect(await responseStatus(new DeletionClient().get(`/api/share/${saved.token}`))).toBe(200)

      expect(await responseStatus(remove(actor, target))).toBe(200)

      for (const table of [
        'session',
        'account',
        'two_factor',
        'passkey',
        'member',
        'private_workspace',
        'cloud_connection',
        'referral_link',
        'site_invitation',
      ])
        expect(
          await count(table, table === 'site_invitation' ? 'inviter_id' : 'user_id', target.userId),
        ).toBe(0)
      expect(await count('user', 'id', target.userId)).toBe(0)
      for (const table of ['photo', 'asset', 'watermark', 'workspace_folder'])
        expect(await count(table, 'organization_id', target.organizationId)).toBe(0)
      expect(await responseStatus(new DeletionClient().get(`/api/share/${saved.token}`))).toBe(404)
      // Files are queued, not yet erased; the workspace row holds the queue.
      expect(await queuedKeys(target.organizationId)).toEqual(sortedKeys(saved.keys))
      for (const key of saved.keys) expect(await stored(key)).toEqual(PAYLOAD)
      expect(await hasWorkspace(target.organizationId)).toBe(true)

      const [deleted] = await auditRows('account.deleted', target.userId)
      expect(deleted?.actor_user_id).toBe(actor === 'self' ? target.userId : manager.userId)
      expect(JSON.parse(deleted?.metadata ?? 'null')).toEqual({
        initiatedBy: actor === 'self' ? 'self' : 'administrator',
        removedWorkspaces: 0,
        cloudConnections: [{ provider: 'dropbox', providerRevoked: false }],
      })
      expect(deleted?.metadata).not.toContain(target.credentials.email)
      expect(await auditRows('account.deletion_staged', target.userId)).toEqual([
        expect.objectContaining({ organization_id: target.organizationId }),
      ])

      // Shared work survives; only the membership went.
      expect(await count('photo', 'organization_id', coOwned)).toBe(1)
      expect(await count('watermark', 'organization_id', coOwned)).toBe(1)
      expect(await count('member', 'organization_id', coOwned)).toBe(1)
      expect(
        await env.DB.prepare('SELECT creation_owner_id FROM organization WHERE id = ?')
          .bind(coOwned)
          .first(),
      ).toEqual({ creation_owner_id: null })
      expect(await count('member', 'organization_id', othersWorkspace)).toBe(1)
      expect(
        await env.DB.prepare('SELECT revoked_at FROM share WHERE id = ?')
          .bind(shared.link.id)
          .first(),
      ).toEqual({ revoked_at: null })

      // The scheduled cleanup erases the files, then retires the workspace.
      expect(await cleanupUploads(services, target.organizationId)).toBe(0)
      for (const key of saved.keys) expect(await env.BUCKET.get(key)).toBeNull()
      for (const key of shared.keys) expect(await stored(key)).toEqual(PAYLOAD)
      expect(await hasWorkspace(target.organizationId)).toBe(false)
      for (const table of ['upload_reservation', 'share', 'workspace_plan', 'recent_activity'])
        expect(await count(table, 'organization_id', target.organizationId)).toBe(0)
      // Audit history stays, including the entries about the personal workspace.
      expect(await count('audit_log', 'organization_id', target.organizationId)).toBeGreaterThan(0)

      // The old credentials no longer sign in.
      const signIn = await new DeletionClient().post('/api/auth/sign-in/email', {
        email: target.credentials.email,
        password: PASSWORD,
      })
      expect(signIn.status).toBe(401)
    },
  )

  it('deletes an empty personal workspace and an empty workspace the account alone owns at once', async () => {
    const target = await person()
    const alone = await target.client.createOrganization('Alone', `alone-${crypto.randomUUID()}`)
    expect(await responseStatus(remove('self', target))).toBe(200)
    expect(await hasWorkspace(target.organizationId)).toBe(false)
    expect(await hasWorkspace(alone)).toBe(false)
    expect(await auditRows('organization.deleted', alone)).toHaveLength(1)
    const [deleted] = await auditRows('account.deleted', target.userId)
    expect(JSON.parse(deleted?.metadata ?? 'null')).toMatchObject({
      removedWorkspaces: 1,
      cloudConnections: [],
    })
  })

  it.each([
    ['site owner', ACCOUNT_DELETION_ERROR.siteOwner],
    ['personal workspace guest', ACCOUNT_DELETION_ERROR.personalWorkspaceShared],
    ['sole owner with members', ACCOUNT_DELETION_ERROR.soleOwner],
    ['sole owner with content', ACCOUNT_DELETION_ERROR.workspaceHasContent],
  ] as const)('refuses a %s before changing anything', async (situation, code) => {
    const target = situation === 'site owner' ? manager : await person()
    const saved = await content(target)
    if (situation === 'personal workspace guest') {
      const guest = await person('Guest')
      expect(
        await services.workspaceAccess.add(
          target.organizationId,
          target.userId,
          guest.credentials.email,
          'viewer',
        ),
      ).toBe(true)
    } else if (situation === 'sole owner with members' || situation === 'sole owner with content') {
      const workspace = await target.client.createOrganization(
        'Owned',
        `owned-${crypto.randomUUID()}`,
      )
      if (situation === 'sole owner with members') {
        const guest = await person('Member')
        expect(
          await services.workspaceAccess.add(
            workspace,
            target.userId,
            guest.credentials.email,
            'viewer',
          ),
        ).toBe(true)
      } else await content({ userId: target.userId, organizationId: workspace })
    }
    const response = await remove('self', target)
    expect(await response.json()).toMatchObject({ code })
    expect(response.status).toBe(situation === 'site owner' ? 403 : 409)
    expect(
      await env.DB.prepare('SELECT banned FROM user WHERE id = ?').bind(target.userId).first(),
    ).toEqual({ banned: 0 })
    expect(await count('photo', 'organization_id', target.organizationId)).toBeGreaterThan(0)
    expect(await cleanupQueue(target.organizationId)).toEqual([])
    expect(await responseStatus(new DeletionClient().get(`/api/share/${saved.token}`))).toBe(200)
  })

  it('keeps the account usable when the staging batch fails, then deletes it on retry', async () => {
    const target = await person()
    const saved = await content(target)
    await env.DB.exec(
      `CREATE TRIGGER deletion_fixture_failure BEFORE DELETE ON photo WHEN OLD.organization_id = '${target.organizationId}' BEGIN SELECT RAISE(ABORT, 'fixture failure'); END`,
    )
    const failed = await remove('self', target)
    expect(failed.status).toBe(503)
    expect(await failed.json()).toMatchObject({ code: ACCOUNT_DELETION_ERROR.pending })
    await env.DB.exec('DROP TRIGGER deletion_fixture_failure')
    // The whole batch rolled back and the temporary ban was lifted.
    expect(await cleanupQueue(target.organizationId)).toEqual([])
    expect(await count('watermark', 'organization_id', target.organizationId)).toBe(1)
    expect(await responseStatus(new DeletionClient().get(`/api/share/${saved.token}`))).toBe(200)
    expect(
      await env.DB.prepare('SELECT banned, ban_reason FROM user WHERE id = ?')
        .bind(target.userId)
        .first(),
    ).toEqual({ banned: 0, ban_reason: null })
    await target.client.signIn(target.credentials)
    expect(await responseStatus(remove('self', target))).toBe(200)
    expect(await queuedKeys(target.organizationId)).toEqual(sortedKeys(saved.keys))
  })

  it('never lifts a moderator’s ban placed while deletion runs', async () => {
    const target = await person()
    await content(target)
    const didStage = services.deletions.stage.bind(services.deletions)
    vi.spyOn(services.deletions, 'stage').mockImplementationOnce(async (plan) => {
      expect(
        await responseStatus(
          manager.client.post('/api/auth/admin/ban-user', {
            userId: target.userId,
            banReason: 'Moderation fixture',
          }),
        ),
      ).toBe(200)
      return await didStage(plan)
    })
    const response = await remove('self', target)
    expect(response.status).toBe(503)
    expect(
      await env.DB.prepare('SELECT banned, ban_reason FROM user WHERE id = ?')
        .bind(target.userId)
        .first(),
    ).toEqual({ banned: 1, ban_reason: 'Moderation fixture' })
    expect(await count('photo', 'organization_id', target.organizationId)).toBe(1)
    expect(await count('user', 'id', target.userId)).toBe(1)
  })

  it('stops a bootstrap racing the deletion from recreating the personal workspace', async () => {
    const target = await person()
    const didStage = services.deletions.stage.bind(services.deletions)
    let raced: unknown = null
    vi.spyOn(services.deletions, 'stage').mockImplementationOnce(async (plan) => {
      const isStaged = await didStage(plan)
      // The empty personal workspace is gone now and the account not yet.
      expect(await hasWorkspace(target.organizationId)).toBe(false)
      try {
        raced = await services.accounts.ensurePrivateWorkspace(target.userId)
      } catch (error) {
        raced = error
      }
      return isStaged
    })
    expect(await responseStatus(remove('self', target))).toBe(200)
    expect(raced).toMatchObject({ status: 403 })
    expect(await hasWorkspace(target.organizationId)).toBe(false)
    expect(await count('private_workspace', 'user_id', target.userId)).toBe(0)
  })

  it('lets an upload still inside its lease settle, refuses its commit, then cleans it up', async () => {
    const target = await person()
    const item = upload(target, 'logo')
    expect(await services.uploads.reserve(item.reservation)).toBe('reserved')
    expect(await responseStatus(remove('self', target))).toBe(200)
    // Still inside its lease the reservation stays pending: the upload may be
    // writing, so nothing may release its keys yet.
    expect(await cleanupQueue(target.organizationId)).toEqual([])
    await services.objects.put(item.parts[0]?.key ?? '', PAYLOAD, 'image/png')
    await expect(
      services.uploads.commit(item.reservation, item.record, {
        organizationId: target.organizationId,
        action: 'fixture.late',
        targetType: 'asset',
      }),
    ).rejects.toMatchObject({ status: 403 })
    expect(await count('asset', 'organization_id', target.organizationId)).toBe(0)
    expect(await cleanupUploads(services, target.organizationId)).toBe(0)
    expect(await env.BUCKET.get(item.reservation.keys[0] ?? '')).not.toBeNull()
    expect(await hasWorkspace(target.organizationId)).toBe(true)
    // Once the lease has run out the cleanup job queues it, erases the late
    // write and retires the workspace.
    await services.db
      .update(uploadReservation)
      .set({ expiresAt: new Date(Date.now() - 1) })
      .where(eq(uploadReservation.id, item.reservation.id))
    await cleanupUploads(services, target.organizationId)
    expect(await env.BUCKET.get(item.reservation.keys[0] ?? '')).toBeNull()
    expect(await hasWorkspace(target.organizationId)).toBe(false)
  })
})
