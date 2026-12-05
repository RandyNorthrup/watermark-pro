/**
 * Workspace sign-in policy through real Better Auth on the memory adapter.
 * The policy binds to how a session signed in: only a session completed with
 * an authenticator or backup code after the password, or with a passkey,
 * satisfies it. Only an owner or admin using such a session can turn it on,
 * every change is audited, members using any other session are refused by
 * that workspace's API but keep Account settings, and non-members learn
 * nothing about the policy.
 */
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import {
  API_ERROR_CODE,
  MILLISECONDS_PER_SECOND,
  RECENT_AUTHENTICATION_WINDOW_MS,
  SESSION_EXPIRES_IN_SECONDS,
  SESSION_UPDATE_AGE_SECONDS,
} from '../../shared/constants'
import { roles } from '../../shared/permissions'
import {
  WORKSPACE_SIGN_IN_POLICY,
  workspaceSignInPolicySchema,
} from '../../shared/workspace-sign-in-policy'
import { strongSignInForNewSession } from '../auth/recent-authentication'
import { errorCodeOf, joinAsMember, signUpOwner, TestClient } from '../test-support/client'
import { responseJson, responseStatus } from '../test-support/response'
import { createTestHarness, type TestHarness } from '../test-support/test-app'
import { totpCode, totpSecretFrom } from '../test-support/totp'

const OWNER = {
  name: 'Policy Owner',
  email: 'policy-owner@example.test',
  password: 'a policy owner fixture passphrase',
}
const EDITOR = {
  name: 'Policy Editor',
  email: 'policy-editor@example.test',
  password: 'a policy editor fixture passphrase',
}
const ADMIN = {
  name: 'Policy Admin',
  email: 'policy-admin@example.test',
  password: 'a policy admin fixture passphrase',
}
const VIEWER = {
  name: 'Policy Viewer',
  email: 'policy-viewer@example.test',
  password: 'a policy viewer fixture passphrase',
}
const byName = (left: string, right: string) => left.localeCompare(right)
const enabledSchema = z.object({ totpURI: z.string(), backupCodes: z.array(z.string()).min(2) })
const challengeSchema = z.object({ twoFactorRedirect: z.literal(true) })
const sessionSchema = z.object({
  session: z.object({ id: z.string(), strongSignInAt: z.coerce.date().nullish() }),
  user: z.object({ id: z.string() }),
})

type Person = typeof OWNER

async function fixture() {
  const harness = createTestHarness()
  const { client: owner, organizationId } = await signUpOwner(harness, OWNER, {
    name: 'Policy Workspace',
    slug: 'policy-workspace',
  })
  const editor = await joinAsMember(harness, owner, organizationId, EDITOR, 'editor')
  return {
    harness,
    owner,
    editor,
    organizationId,
    path: `/api/orgs/${organizationId}/sign-in-policy`,
    content: `/api/orgs/${organizationId}/watermarks`,
  }
}

function put(client: TestClient, path: string, requiresStrongSignIn: unknown) {
  return client.request(path, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ requiresStrongSignIn }),
  })
}

async function policy(client: TestClient, path: string) {
  return workspaceSignInPolicySchema.parse(await responseJson(client.get(path)))
}

async function currentSession(client: TestClient) {
  return sessionSchema.parse(await responseJson(client.get('/api/auth/get-session')))
}

/**
 * Turns two-step sign-in on the way Account settings does. Confirming the
 * code (after the password) replaces the session with a strong one.
 */
async function enableTwoFactor(client: TestClient, person: Person) {
  const enabled = enabledSchema.parse(
    await responseJson(client.post('/api/auth/two-factor/enable', { password: person.password })),
  )
  const secret = totpSecretFrom(enabled.totpURI)
  const confirmed = await client.post('/api/auth/two-factor/verify-totp', {
    code: await totpCode(secret),
  })
  expect(confirmed.status).toBe(200)
  return { secret, backupCodes: enabled.backupCodes }
}

/** A new browser that completes the password step and then the given second step. */
async function signInWithSecondStep(
  harness: TestHarness,
  person: Person,
  path: '/api/auth/two-factor/verify-totp' | '/api/auth/two-factor/verify-backup-code',
  code: string,
) {
  const client = new TestClient(harness.app, harness.env)
  challengeSchema.parse(await responseJson(client.post('/api/auth/sign-in/email', person)))
  expect(await responseStatus(client.post(path, { code }))).toBe(200)
  return client
}

async function signInWithPasswordOnly(harness: TestHarness, person: Person) {
  const client = new TestClient(harness.app, harness.env)
  await client.signIn(person)
  return client
}

function policyAudits(harness: TestHarness) {
  return harness.audit.records.filter(
    (record) => record.action === WORKSPACE_SIGN_IN_POLICY.auditAction,
  )
}

async function refused(response: Promise<Response>, code: string) {
  const answered = await response
  expect(answered.status).toBe(403)
  expect(await errorCodeOf(answered)).toBe(code)
}

describe('which sign-ins count as strong', () => {
  it.each([
    '/two-factor/verify-totp',
    '/two-factor/verify-backup-code',
    '/passkey/verify-authentication',
  ])('marks a session completed through %s', (path) => {
    expect(strongSignInForNewSession(path, null)).toBeInstanceOf(Date)
  })

  it.each(['/sign-in/email', '/sign-in/social', '/callback/google', '/callback/microsoft'])(
    'never marks or inherits a marker through %s',
    (path) => {
      expect(strongSignInForNewSession(path, new Date())).toBeNull()
    },
  )

  it('keeps the marker Better Auth copies when it replaces a session outside sign-in', () => {
    const copied = new Date('2026-12-04T10:00:00.000Z')
    expect(strongSignInForNewSession('/two-factor/enable', copied)).toBe(copied)
    expect(strongSignInForNewSession('/change-password', undefined)).toBeNull()
    expect(strongSignInForNewSession('/verify-email', 'forged')).toBeNull()
    expect(strongSignInForNewSession(undefined, copied)).toBeNull()
  })
})

describe('workspace sign-in policy', () => {
  it('lets exactly the roles that can update the workspace manage the policy', () => {
    const managers = Object.entries(roles)
      .filter(([, role]) => role.authorize({ organization: ['update'] }).success)
      .map(([name]) => name)
    expect(managers.toSorted(byName)).toEqual(
      [...WORKSPACE_SIGN_IN_POLICY.managerRoles].toSorted(byName),
    )
  })

  it('needs the owner to be using a strong session to turn it on', async () => {
    const { harness, owner, path, organizationId } = await fixture()
    expect(await policy(owner, path)).toEqual({
      requiresStrongSignIn: false,
      canManage: true,
      meetsRequirement: false,
    })
    const refusedToEnable = await put(owner, path, true)
    expect(refusedToEnable.status).toBe(409)
    expect(await errorCodeOf(refusedToEnable)).toBe(API_ERROR_CODE.strongSignInSetupRequired)

    expect(policyAudits(harness)).toHaveLength(0)

    const { secret } = await enableTwoFactor(owner, OWNER)
    const strong = await signInWithSecondStep(
      harness,
      OWNER,
      '/api/auth/two-factor/verify-totp',
      await totpCode(secret),
    )
    const enabled = await put(strong, path, true)
    expect(enabled.status).toBe(200)
    expect(workspaceSignInPolicySchema.parse(await enabled.json())).toEqual({
      requiresStrongSignIn: true,
      canManage: true,
      meetsRequirement: true,
    })
    expect(policyAudits(harness)).toEqual([
      expect.objectContaining({
        organizationId,
        actorName: OWNER.name,
        targetType: 'organization',
        targetId: organizationId,
        metadata: { requiresStrongSignIn: true },
      }),
    ])
    // Asking for the value it already has changes nothing and records nothing.
    expect(await responseStatus(put(strong, path, true))).toBe(200)
    expect(policyAudits(harness)).toHaveLength(1)
  })

  it('admits only sessions completed with a second step or passkey', async () => {
    const { harness, owner, editor, path, content } = await fixture()
    await enableTwoFactor(owner, OWNER)
    expect(await responseStatus(put(owner, path, true))).toBe(200)

    // The editor's existing password session is refused, with a code that
    // sends them to sign in again; the owner's strong session keeps working.
    await refused(editor.get(content), API_ERROR_CODE.strongSignInRequired)
    await refused(editor.get(path), API_ERROR_CODE.strongSignInRequired)
    expect(await responseStatus(owner.get(content))).toBe(200)

    // Turning two-step sign-in on (password, then a confirmed code) gives the
    // editor a strong session in this browser.
    const { secret, backupCodes } = await enableTwoFactor(editor, EDITOR)
    const replaced = await currentSession(editor)
    expect(replaced.session.strongSignInAt).toBeInstanceOf(Date)
    expect(await responseStatus(editor.get(content))).toBe(200)

    // Fresh sign-ins: password and authenticator code, password and backup code.
    const withCode = await signInWithSecondStep(
      harness,
      EDITOR,
      '/api/auth/two-factor/verify-totp',
      await totpCode(secret),
    )
    expect(await responseStatus(withCode.get(content))).toBe(200)
    const withBackupCode = await signInWithSecondStep(
      harness,
      EDITOR,
      '/api/auth/two-factor/verify-backup-code',
      backupCodes[0] ?? '',
    )
    expect(await responseStatus(withBackupCode.get(content))).toBe(200)
    expect(await policy(withBackupCode, path)).toEqual({
      requiresStrongSignIn: true,
      canManage: false,
      meetsRequirement: true,
    })
  })

  it('keeps refusing a password-only session even after the account gains a second step', async () => {
    const { harness, owner, editor, path, content } = await fixture()
    await enableTwoFactor(owner, OWNER)
    expect(await responseStatus(put(owner, path, true))).toBe(200)
    const oldSession = await signInWithPasswordOnly(harness, EDITOR)
    await enableTwoFactor(editor, EDITOR)
    expect(await responseStatus(editor.get(content))).toBe(200)
    // A session from before, never signed in strongly, still does not count.
    await refused(oldSession.get(content), API_ERROR_CODE.strongSignInRequired)
    // And the browser cannot claim the marker for itself.
    await oldSession.post('/api/auth/update-session', { strongSignInAt: new Date() })
    const unchanged = await currentSession(oldSession)
    expect(unchanged.session.strongSignInAt).toBeNull()
    await refused(oldSession.get(content), API_ERROR_CODE.strongSignInRequired)
  })

  it('keeps the marker through renewal and the absolute-lifetime cap', async () => {
    const { harness, owner, path, content } = await fixture()
    await enableTwoFactor(owner, OWNER)
    expect(await responseStatus(put(owner, path, true))).toBe(200)
    const before = await currentSession(owner)
    const context = await harness.services.auth.$context
    const dueForRenewal = new Date(
      Date.now() +
        (SESSION_EXPIRES_IN_SECONDS - SESSION_UPDATE_AGE_SECONDS) * MILLISECONDS_PER_SECOND -
        1,
    )
    await context.adapter.update({
      model: 'session',
      where: [{ field: 'id', value: before.session.id }],
      update: { expiresAt: dueForRenewal },
    })
    const renewed = await currentSession(owner)
    expect(renewed.session.id).toBe(before.session.id)
    expect(renewed.session.strongSignInAt).toEqual(before.session.strongSignInAt)
    expect(await responseStatus(owner.get(content))).toBe(200)
  })

  it('refuses a member without a strong session on workspace routes but keeps account routes', async () => {
    const { owner, editor, path, content } = await fixture()
    await enableTwoFactor(owner, OWNER)
    expect(await responseStatus(put(owner, path, true))).toBe(200)
    await refused(editor.get(content), API_ERROR_CODE.strongSignInRequired)
    // Account settings, the shell bootstrap and the member's personal workspace stay open.
    expect(await responseStatus(editor.post('/api/me/bootstrap', {}))).toBe(200)
    expect(await responseStatus(editor.get('/api/me/recent-view'))).toBe(200)
    const personal = z
      .object({ organizationId: z.string() })
      .parse(await responseJson(editor.post('/api/me/workspace', {})))
    expect(
      await responseStatus(editor.get(`/api/orgs/${personal.organizationId}/watermarks`)),
    ).toBe(200)
  })

  it('gives non-members the ordinary refusal, never the policy code', async () => {
    const { harness, owner, path, content } = await fixture()
    await enableTwoFactor(owner, OWNER)
    expect(await responseStatus(put(owner, path, true))).toBe(200)
    const { client: outsider } = await signUpOwner(
      harness,
      { name: 'Outsider', email: 'policy-outsider@example.test', password: OWNER.password },
      { name: 'Elsewhere', slug: 'policy-elsewhere' },
    )
    await refused(outsider.get(content), API_ERROR_CODE.forbidden)
    await refused(outsider.get(path), API_ERROR_CODE.forbidden)
    await refused(put(outsider, path, false), API_ERROR_CODE.forbidden)
    // The same answer as for a workspace that does not exist.
    await refused(outsider.get('/api/orgs/no-such-workspace/watermarks'), API_ERROR_CODE.forbidden)
  })

  it('lets a viewer read it but not change it', async () => {
    const { harness, owner, path, organizationId } = await fixture()
    const viewer = await joinAsMember(harness, owner, organizationId, VIEWER, 'viewer')
    expect(await policy(viewer, path)).toEqual({
      requiresStrongSignIn: false,
      canManage: false,
      meetsRequirement: false,
    })
    await refused(put(viewer, path, false), API_ERROR_CODE.forbidden)
    await enableTwoFactor(viewer, VIEWER)
    await refused(put(viewer, path, true), API_ERROR_CODE.forbidden)
    expect(policyAudits(harness)).toHaveLength(0)
  })

  it('rejects anonymous requests', async () => {
    const { harness, path } = await fixture()
    const anonymous = new TestClient(harness.app, harness.env)
    for (const response of [anonymous.get(path), put(anonymous, path, true)]) {
      const answered = await response
      expect(answered.status).toBe(401)
      expect(await errorCodeOf(answered)).toBe(API_ERROR_CODE.unauthenticated)
    }
  })

  it('lets an admin change it and refuses an editor', async () => {
    const { harness, owner, editor, path, organizationId } = await fixture()
    const admin = await joinAsMember(harness, owner, organizationId, ADMIN, 'admin')
    await enableTwoFactor(editor, EDITOR)
    await refused(put(editor, path, true), API_ERROR_CODE.forbidden)

    await enableTwoFactor(admin, ADMIN)
    expect(await responseStatus(put(admin, path, true))).toBe(200)
    expect(await responseStatus(put(admin, path, false))).toBe(200)
    expect(policyAudits(harness).map((record) => record.metadata)).toEqual([
      { requiresStrongSignIn: true },
      { requiresStrongSignIn: false },
    ])
  })

  it('turns off again, letting password-only sessions back in', async () => {
    const { owner, editor, path, content } = await fixture()
    await enableTwoFactor(owner, OWNER)
    expect(await responseStatus(put(owner, path, true))).toBe(200)
    await refused(editor.get(content), API_ERROR_CODE.strongSignInRequired)
    expect(await responseStatus(put(owner, path, false))).toBe(200)
    expect(await responseStatus(editor.get(content))).toBe(200)
  })

  it('needs a recent sign-in and a well-formed body to change', async () => {
    const { harness, owner, path } = await fixture()
    await enableTwoFactor(owner, OWNER)
    expect(await responseStatus(put(owner, path, 'yes'))).toBe(400)
    const extra = await owner.request(path, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ requiresStrongSignIn: true, scope: 'everyone' }),
    })
    expect(extra.status).toBe(400)

    const { session } = await currentSession(owner)
    const context = await harness.services.auth.$context
    await context.adapter.update({
      model: 'session',
      where: [{ field: 'id', value: session.id }],
      update: { credentialVerifiedAt: new Date(Date.now() - RECENT_AUTHENTICATION_WINDOW_MS) },
    })
    await refused(put(owner, path, true), API_ERROR_CODE.recentAuthenticationRequired)
    expect(policyAudits(harness)).toHaveLength(0)
  })
})
