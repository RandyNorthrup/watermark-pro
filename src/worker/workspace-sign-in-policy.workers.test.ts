/**
 * D1 wiring for the workspace sign-in policy and the absolute session
 * lifetime: the policy row and its audit entry are written in one batch, the
 * requirement is met only by the session's own `strong_sign_in_at` (an
 * account's passkey alone is not enough), the atomic write checks the actor's
 * session, and the session cap holds with drizzle's stored timestamps.
 */
import { env } from 'cloudflare:workers'

import { and, eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { z } from 'zod'

import {
  API_ERROR_CODE,
  MILLISECONDS_PER_SECOND,
  SESSION_ABSOLUTE_LIFETIME_SECONDS,
  SESSION_EXPIRES_IN_SECONDS,
  SESSION_UPDATE_AGE_SECONDS,
} from '../shared/constants'
import {
  WORKSPACE_SIGN_IN_POLICY,
  workspaceSignInPolicySchema,
} from '../shared/workspace-sign-in-policy'
import { absoluteSessionEnd } from './auth/session-lifetime'
import { auditLog, member, passkey, session, workspacePolicy } from './db/schema'
import { createApp } from './index'
import { getServices } from './services'
import { errorCodeOf, TestClient } from './test-support/client'
import { responseJson, responseStatus } from './test-support/response'

const app = createApp()
const OWNER = {
  name: 'D1 Policy Owner',
  email: 'd1-policy-owner@example.test',
  password: 'a d1 policy owner passphrase',
}
const MEMBER = {
  name: 'D1 Policy Member',
  email: 'd1-policy-member@example.test',
  password: 'a d1 policy member passphrase',
}
const sessionSchema = z.object({
  session: z.object({ id: z.string(), expiresAt: z.coerce.date() }),
  user: z.object({ id: z.string() }),
})

async function identity(client: TestClient) {
  return sessionSchema.parse(await responseJson(client.get('/api/auth/get-session')))
}

function put(client: TestClient, path: string, requiresStrongSignIn: boolean) {
  return client.request(path, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ requiresStrongSignIn }),
  })
}

describe('workspace sign-in policy in D1', () => {
  let owner: TestClient
  let other: TestClient
  let ownerId: string
  let otherId: string
  let organizationId: string
  beforeAll(async () => {
    const mailbox = getServices(env).devMailbox
    if (mailbox === undefined) throw new Error('D1 fixture requires console mailbox')
    owner = new TestClient(app, env)
    other = new TestClient(app, env)
    await owner.signUpAndVerify(mailbox, OWNER)
    await other.signUpAndVerify(mailbox, MEMBER)
    const ownerIdentity = await identity(owner)
    const otherIdentity = await identity(other)
    ownerId = ownerIdentity.user.id
    otherId = otherIdentity.user.id
    organizationId = await owner.createOrganization('D1 Policy', 'd1-policy')
    await getServices(env).db.insert(member).values({
      id: crypto.randomUUID(),
      organizationId,
      userId: otherId,
      role: 'editor',
      createdAt: new Date(),
    })
  })

  it('writes the policy and its audit entry together and enforces it from D1', async () => {
    const { db, workspacePolicies } = getServices(env)
    const path = `/api/orgs/${organizationId}/sign-in-policy`
    const refused = await put(owner, path, true)
    expect(refused.status).toBe(409)
    expect(await errorCodeOf(refused)).toBe(API_ERROR_CODE.strongSignInSetupRequired)
    expect(await db.select().from(workspacePolicy)).toHaveLength(0)

    // The marker belongs to the session, read from D1 on every request.
    const ownerSession = await identity(owner)
    await db
      .update(session)
      .set({ strongSignInAt: new Date() })
      .where(eq(session.id, ownerSession.session.id))
    const enabled = await put(owner, path, true)
    expect(enabled.status).toBe(200)
    expect(workspaceSignInPolicySchema.parse(await enabled.json()).requiresStrongSignIn).toBe(true)
    const [row] = await db
      .select()
      .from(workspacePolicy)
      .where(eq(workspacePolicy.organizationId, organizationId))
    expect(row?.requiresStrongSignIn).toBe(true)
    const audits = await db
      .select()
      .from(auditLog)
      .where(
        and(
          eq(auditLog.organizationId, organizationId),
          eq(auditLog.action, WORKSPACE_SIGN_IN_POLICY.auditAction),
        ),
      )
    expect(audits).toEqual([
      expect.objectContaining({
        actorUserId: ownerId,
        actorName: OWNER.name,
        targetType: 'organization',
        targetId: organizationId,
        metadata: { requiresStrongSignIn: true },
      }),
    ])

    const blocked = await other.get(`/api/orgs/${organizationId}/watermarks`)
    expect(blocked.status).toBe(403)
    expect(await errorCodeOf(blocked)).toBe(API_ERROR_CODE.strongSignInRequired)
    const otherSession = await identity(other)
    // An editor cannot change it, even directly against the store's atomic write.
    expect(
      await workspacePolicies.setStrongSignIn(
        organizationId,
        { userId: otherId, sessionId: otherSession.session.id },
        false,
      ),
    ).toBe(false)
    // Unchanged values write no row and no audit entry.
    expect(
      await workspacePolicies.setStrongSignIn(
        organizationId,
        { userId: ownerId, sessionId: ownerSession.session.id },
        true,
      ),
    ).toBe(false)
    // A member's account-level passkey is not enough; the session must be strong.
    await db.insert(passkey).values({
      id: crypto.randomUUID(),
      name: 'D1 fixture passkey',
      publicKey: 'fixture-public-key',
      userId: otherId,
      credentialID: crypto.randomUUID(),
      counter: 0,
      deviceType: 'singleDevice',
      backedUp: false,
      createdAt: new Date(),
    })
    expect(await responseStatus(other.get(`/api/orgs/${organizationId}/watermarks`))).toBe(403)
    await db
      .update(session)
      .set({ strongSignInAt: new Date() })
      .where(eq(session.id, otherSession.session.id))
    expect(await responseStatus(other.get(`/api/orgs/${organizationId}/watermarks`))).toBe(200)

    // While it is on, the owner's own session without the marker is refused too.
    await db
      .update(session)
      .set({ strongSignInAt: null })
      .where(eq(session.id, ownerSession.session.id))
    expect(await responseStatus(put(owner, path, false))).toBe(403)
    await db
      .update(session)
      .set({ strongSignInAt: new Date() })
      .where(eq(session.id, ownerSession.session.id))
    expect(await responseStatus(put(owner, path, false))).toBe(200)
    expect(
      await workspacePolicies.setStrongSignIn(
        organizationId,
        { userId: ownerId, sessionId: otherSession.session.id },
        true,
      ),
    ).toBe(false)
    expect(
      await db
        .select()
        .from(auditLog)
        .where(eq(auditLog.action, WORKSPACE_SIGN_IN_POLICY.auditAction)),
    ).toHaveLength(2)
  })

  it('caps a D1 session renewal at the absolute lifetime from sign-in', async () => {
    const { db } = getServices(env)
    const before = await identity(owner)
    const createdAt = new Date(
      Date.now() -
        (SESSION_ABSOLUTE_LIFETIME_SECONDS - SESSION_EXPIRES_IN_SECONDS) * MILLISECONDS_PER_SECOND -
        (SESSION_UPDATE_AGE_SECONDS * MILLISECONDS_PER_SECOND) / 2,
    )
    await db
      .update(session)
      .set({
        createdAt,
        expiresAt: new Date(
          Date.now() +
            (SESSION_EXPIRES_IN_SECONDS - SESSION_UPDATE_AGE_SECONDS) * MILLISECONDS_PER_SECOND -
            1,
        ),
      })
      .where(eq(session.id, before.session.id))
    const renewed = await identity(owner)
    expect(renewed.session.id).toBe(before.session.id)
    expect(renewed.session.expiresAt).toEqual(absoluteSessionEnd(createdAt))
    const [stored] = await db.select().from(session).where(eq(session.id, before.session.id))
    expect(stored?.expiresAt).toEqual(absoluteSessionEnd(createdAt))
  })

  it('does not rewrite a D1 session that is already at its absolute end', async () => {
    const { db } = getServices(env)
    const before = await identity(owner)
    const createdAt = new Date(
      Date.now() -
        (SESSION_ABSOLUTE_LIFETIME_SECONDS - SESSION_UPDATE_AGE_SECONDS) * MILLISECONDS_PER_SECOND,
    )
    const lastWritten = new Date(Date.now() - SESSION_UPDATE_AGE_SECONDS * MILLISECONDS_PER_SECOND)
    await db
      .update(session)
      .set({ createdAt, expiresAt: absoluteSessionEnd(createdAt), updatedAt: lastWritten })
      .where(eq(session.id, before.session.id))
    for (let request = 0; request < 2; request += 1) {
      const current = await identity(owner)
      expect(current.session.expiresAt).toEqual(absoluteSessionEnd(createdAt))
      expect(await responseStatus(owner.get(`/api/orgs/${organizationId}/watermarks`))).toBe(200)
    }
    const [stored] = await db.select().from(session).where(eq(session.id, before.session.id))
    expect(stored?.updatedAt).toEqual(lastWritten)
    expect(stored?.expiresAt).toEqual(absoluteSessionEnd(createdAt))
  })
})
