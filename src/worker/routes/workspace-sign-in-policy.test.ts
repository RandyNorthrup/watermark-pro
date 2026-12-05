/**
 * Workspace sign-in policy through real Better Auth on the memory adapter:
 * only an owner or admin who meets the policy can turn it on, every change is
 * audited, and while it is on a member without two-step sign-in or a passkey
 * is refused by that workspace's API but keeps Account settings.
 */
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { API_ERROR_CODE, RECENT_AUTHENTICATION_WINDOW_MS } from '../../shared/constants'
import { roles } from '../../shared/permissions'
import {
  WORKSPACE_SIGN_IN_POLICY,
  workspaceSignInPolicySchema,
} from '../../shared/workspace-sign-in-policy'
import { errorCodeOf, joinAsMember, signUpOwner, type TestClient } from '../test-support/client'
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
const byName = (left: string, right: string) => left.localeCompare(right)
const totpSchema = z.object({ totpURI: z.string() })
const sessionSchema = z.object({
  session: z.object({ id: z.string() }),
  user: z.object({ id: z.string() }),
})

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

/** Turns two-step sign-in on the way Account settings does. */
async function enableTwoFactor(client: TestClient, password: string) {
  const { totpURI } = totpSchema.parse(
    await responseJson(client.post('/api/auth/two-factor/enable', { password })),
  )
  const confirmed = await client.post('/api/auth/two-factor/verify-totp', {
    code: await totpCode(totpSecretFrom(totpURI)),
  })
  expect(confirmed.status).toBe(200)
}

async function addPasskey(harness: TestHarness, client: TestClient) {
  const { user } = sessionSchema.parse(await responseJson(client.get('/api/auth/get-session')))
  const context = await harness.services.auth.$context
  await context.adapter.create({
    model: 'passkey',
    data: {
      name: 'Fixture passkey',
      publicKey: 'fixture-public-key',
      userId: user.id,
      credentialID: crypto.randomUUID(),
      counter: 0,
      deviceType: 'singleDevice',
      backedUp: false,
      createdAt: new Date(),
    },
  })
}

function policyAudits(harness: TestHarness) {
  return harness.audit.records.filter(
    (record) => record.action === WORKSPACE_SIGN_IN_POLICY.auditAction,
  )
}

describe('workspace sign-in policy', () => {
  it('lets exactly the roles that can update the workspace manage the policy', () => {
    const managers = Object.entries(roles)
      .filter(([, role]) => role.authorize({ organization: ['update'] }).success)
      .map(([name]) => name)
    expect(managers.toSorted(byName)).toEqual(
      [...WORKSPACE_SIGN_IN_POLICY.managerRoles].toSorted(byName),
    )
  })

  it('refuses to turn on for an owner who does not meet it, then turns on once they do', async () => {
    const { harness, owner, path, organizationId } = await fixture()
    expect(await policy(owner, path)).toEqual({
      requiresStrongSignIn: false,
      canManage: true,
      meetsRequirement: false,
    })
    const refused = await put(owner, path, true)
    expect(refused.status).toBe(409)
    expect(await errorCodeOf(refused)).toBe(API_ERROR_CODE.strongSignInSetupRequired)
    expect(policyAudits(harness)).toHaveLength(0)

    await enableTwoFactor(owner, OWNER.password)
    const enabled = await put(owner, path, true)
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
    expect(await responseStatus(put(owner, path, true))).toBe(200)
    expect(policyAudits(harness)).toHaveLength(1)
  })

  it('refuses a member without either method on workspace routes but keeps Account settings', async () => {
    const { owner, editor, path, organizationId } = await fixture()
    await enableTwoFactor(owner, OWNER.password)
    expect(await responseStatus(editor.get(`/api/orgs/${organizationId}/watermarks`))).toBe(200)
    expect(await responseStatus(put(owner, path, true))).toBe(200)

    for (const workspaceRoute of ['watermarks', 'photos', 'folders', 'sign-in-policy', 'access']) {
      const refused = await editor.get(`/api/orgs/${organizationId}/${workspaceRoute}`)
      expect(refused.status).toBe(403)
      expect(await errorCodeOf(refused)).toBe(API_ERROR_CODE.strongSignInRequired)
    }
    // The owner, who meets it, keeps working.
    expect(await responseStatus(owner.get(`/api/orgs/${organizationId}/watermarks`))).toBe(200)
    // Account settings and the member's own personal workspace stay reachable;
    // the app shell's bootstrap still loads, so the refusal can be read and acted on.
    expect(await responseStatus(editor.post('/api/me/bootstrap', {}))).toBe(200)
    expect(await responseStatus(editor.get('/api/me/recent-view'))).toBe(200)
    const personal = z
      .object({ organizationId: z.string() })
      .parse(await responseJson(editor.post('/api/me/workspace', {})))
    expect(
      await responseStatus(editor.get(`/api/orgs/${personal.organizationId}/watermarks`)),
    ).toBe(200)

    await enableTwoFactor(editor, EDITOR.password)
    expect(await responseStatus(editor.get(`/api/orgs/${organizationId}/watermarks`))).toBe(200)
    expect(await policy(editor, path)).toEqual({
      requiresStrongSignIn: true,
      canManage: false,
      meetsRequirement: true,
    })
  })

  it('accepts a passkey in place of two-step sign-in', async () => {
    const { harness, owner, editor, path, organizationId } = await fixture()
    await addPasskey(harness, owner)
    expect(await responseStatus(put(owner, path, true))).toBe(200)
    expect(await responseStatus(editor.get(`/api/orgs/${organizationId}/watermarks`))).toBe(403)
    await addPasskey(harness, editor)
    expect(await responseStatus(editor.get(`/api/orgs/${organizationId}/watermarks`))).toBe(200)
  })

  it('lets an admin change it and refuses editors, viewers and non-members', async () => {
    const { harness, owner, editor, path, organizationId } = await fixture()
    const admin = await joinAsMember(harness, owner, organizationId, ADMIN, 'admin')
    await enableTwoFactor(editor, EDITOR.password)
    const editorChange = await put(editor, path, true)
    expect(editorChange.status).toBe(403)
    expect(await errorCodeOf(editorChange)).toBe(API_ERROR_CODE.forbidden)

    await enableTwoFactor(admin, ADMIN.password)
    expect(await responseStatus(put(admin, path, true))).toBe(200)
    expect(await responseStatus(put(admin, path, false))).toBe(200)
    expect(policyAudits(harness).map((record) => record.metadata)).toEqual([
      { requiresStrongSignIn: true },
      { requiresStrongSignIn: false },
    ])

    const { client: outsider } = await signUpOwner(
      harness,
      { name: 'Outsider', email: 'policy-outsider@example.test', password: OWNER.password },
      { name: 'Elsewhere', slug: 'policy-elsewhere' },
    )
    expect(await responseStatus(outsider.get(path))).toBe(403)
    expect(await responseStatus(put(outsider, path, false))).toBe(403)
    expect(policyAudits(harness)).toHaveLength(2)
  })

  it('turns off again, letting members without either method back in', async () => {
    const { owner, editor, path, organizationId } = await fixture()
    await enableTwoFactor(owner, OWNER.password)
    expect(await responseStatus(put(owner, path, true))).toBe(200)
    expect(await responseStatus(editor.get(`/api/orgs/${organizationId}/watermarks`))).toBe(403)
    expect(await responseStatus(put(owner, path, false))).toBe(200)
    expect(await responseStatus(editor.get(`/api/orgs/${organizationId}/watermarks`))).toBe(200)
  })

  it('needs a recent sign-in and a well-formed body to change', async () => {
    const { harness, owner, path } = await fixture()
    await enableTwoFactor(owner, OWNER.password)
    expect(await responseStatus(put(owner, path, 'yes'))).toBe(400)
    const extra = await owner.request(path, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ requiresStrongSignIn: true, scope: 'everyone' }),
    })
    expect(extra.status).toBe(400)

    const { session } = sessionSchema.parse(await responseJson(owner.get('/api/auth/get-session')))
    const context = await harness.services.auth.$context
    await context.adapter.update({
      model: 'session',
      where: [{ field: 'id', value: session.id }],
      update: { credentialVerifiedAt: new Date(Date.now() - RECENT_AUTHENTICATION_WINDOW_MS) },
    })
    const stale = await put(owner, path, true)
    expect(stale.status).toBe(403)
    expect(await errorCodeOf(stale)).toBe(API_ERROR_CODE.recentAuthenticationRequired)
    expect(policyAudits(harness)).toHaveLength(0)
  })
})
