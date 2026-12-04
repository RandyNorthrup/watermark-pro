/**
 * Runs inside workerd with real D1: the export reads the application tables
 * (referral link, passkeys, audit history) that the Node harness cannot hold,
 * and never copies a stored secret such as a passkey's public key.
 */
import { env } from 'cloudflare:workers'

import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { z } from 'zod'

import { passkey, user, workspaceAccessLink } from '../db/schema'
import { createApp } from '../index'
import { getServices } from '../services'
import { TestClient } from '../test-support/client'

const app = createApp()
const PERSON = {
  name: 'Dana Download',
  email: 'dana-download@example.test',
  password: 'a download fixture passphrase',
}
const PUBLIC_KEY_MARKER = 'stored-public-key-never-exported'
const TOKEN_HASH_MARKER = 'stored-token-hash-never-exported'
const auditEntrySchema = z.object({ action: z.string() })
const exportedPasskeySchema = z.object({ name: z.string().nullable(), backedUp: z.boolean() })
const accessReceivedSchema = z.object({ role: z.string(), accepted: z.boolean() })
const referralSchema = z.object({ createdAt: z.string(), revokedAt: z.string().nullable() })
const exportSchema = z.object({
  profile: z.object({ id: z.string(), locale: z.string().nullable() }),
  passkeys: z.array(exportedPasskeySchema),
  workspaceAccessReceived: z.array(accessReceivedSchema),
  referralLink: referralSchema.nullable(),
  auditEntries: z.array(auditEntrySchema),
})

describe('POST /api/me/export over D1', () => {
  let client: TestClient

  beforeAll(async () => {
    const { devMailbox } = getServices(env)
    if (devMailbox === undefined) throw new Error('workers tests expect EMAIL_PROVIDER=console')
    client = new TestClient(app, env)
    await client.signUpAndVerify(devMailbox, PERSON)
  })

  it('includes the application records and no stored secret', async () => {
    const { db } = getServices(env)
    const [account] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, PERSON.email))
    if (account === undefined) throw new Error('fixture account missing')
    await client.request('/api/me', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ locale: 'fr' }),
    })
    const referral = await client.post('/api/me/referral-link', {})
    expect(referral.status).toBe(200)
    await db.insert(passkey).values({
      id: 'passkey-export-fixture',
      name: 'Studio Mac',
      publicKey: PUBLIC_KEY_MARKER,
      userId: account.id,
      credentialID: 'credential-export-fixture',
      counter: 0,
      deviceType: 'multiDevice',
      backedUp: true,
      createdAt: new Date(),
    })

    const workspace = await client.post('/api/me/workspace', {})
    expect(workspace.status).toBe(200)
    await db.insert(workspaceAccessLink).values({
      id: 'access-export-fixture',
      organizationId: `personal-${account.id}`,
      createdBy: account.id,
      tokenHash: TOKEN_HASH_MARKER,
      role: 'viewer',
      email: PERSON.email,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 86_400_000),
    })

    const first = await client.post('/api/me/export', {})
    expect(first.status).toBe(200)
    const text = await first.text()
    expect(text).not.toContain(PUBLIC_KEY_MARKER)
    expect(text).not.toContain('credential-export-fixture')
    expect(text).not.toContain(TOKEN_HASH_MARKER)
    const document = exportSchema.parse(JSON.parse(text))
    expect(document.profile).toEqual({ id: account.id, locale: 'fr' })
    expect(document.passkeys).toEqual([{ name: 'Studio Mac', backedUp: true }])
    expect(document.workspaceAccessReceived).toEqual([{ role: 'viewer', accepted: false }])
    expect(document.referralLink?.revokedAt).toBeNull()
    expect(document.auditEntries.map((entry) => entry.action)).toContain('referral.created')

    // Each export is itself recorded, so the next one lists the first.
    const again = await client.post('/api/me/export', {})
    const second = exportSchema.parse(await again.json())
    expect(second.auditEntries.map((entry) => entry.action)).toContain('account.exported')
  })
})
