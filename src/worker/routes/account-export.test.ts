/**
 * The personal data export through the real app and Better Auth (memory
 * adapter): only the signed-in account with a recent sign-in gets it, as a
 * no-store attachment, and no secret ever appears in it.
 */
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { ACCOUNT_EXPORT_FORMAT } from '../../shared/account-export'
import { ACCOUNT_EXPORT_FILE_PREFIX, RECENT_AUTHENTICATION_WINDOW_MS } from '../../shared/constants'
import { TestClient } from '../test-support/client'
import { responseJson, responseStatus } from '../test-support/response'
import { createTestHarness } from '../test-support/test-app'

const PERSON = {
  name: 'Ella Export',
  email: 'export@example.test',
  password: 'an export fixture passphrase',
}
const profileSchema = z.object({ id: z.string(), email: z.string(), name: z.string() })
const methodSchema = z.object({ provider: z.string() })
const exportedSessionSchema = z.object({ userAgent: z.string().nullable() })
const workspaceSchema = z.object({ id: z.string(), role: z.string() })
const exportSchema = z.object({
  format: z.literal(ACCOUNT_EXPORT_FORMAT),
  profile: profileSchema,
  signInMethods: z.array(methodSchema),
  sessions: z.array(exportedSessionSchema),
  workspaces: z.array(workspaceSchema),
})
const sessionSchema = z.object({ session: z.object({ id: z.string(), token: z.string() }) })

describe('POST /api/me/export', () => {
  it('needs a signed-in account', async () => {
    const harness = createTestHarness()
    const anonymous = new TestClient(harness.app, harness.env)
    expect(await responseStatus(anonymous.post('/api/me/export', {}))).toBe(401)
  })

  it('gives the account its own data as a no-store attachment', async () => {
    const harness = createTestHarness()
    const client = new TestClient(harness.app, harness.env)
    await client.signUpAndVerify(harness.mailbox, PERSON)
    await client.post('/api/me/workspace', {})
    const response = await client.post('/api/me/export', {})
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('content-disposition')).toMatch(
      new RegExp(
        `^attachment; filename="${ACCOUNT_EXPORT_FILE_PREFIX}-\\d{4}-\\d{2}-\\d{2}\\.json"$`,
      ),
    )
    const text = await response.text()
    const document = exportSchema.parse(JSON.parse(text))
    expect(document.profile).toMatchObject({ email: PERSON.email, name: PERSON.name })
    expect(document.signInMethods.map((method) => method.provider)).toEqual(['credential'])
    expect(document.sessions.length).toBeGreaterThan(0)
    expect(document.workspaces.map((workspace) => workspace.id)).toContain(
      `personal-${document.profile.id}`,
    )
    // Never the password hash, the session token or the password itself.
    const current = sessionSchema.parse(await responseJson(client.get('/api/auth/get-session')))
    const context = await harness.services.auth.$context
    const credential = await context.internalAdapter.findAccounts(document.profile.id)
    const hash = credential.find((entry) => entry.providerId === 'credential')?.password
    expect(hash).toBeTruthy()
    for (const secret of [hash ?? '', current.session.token, PERSON.password]) {
      expect(text).not.toContain(secret)
    }
  })

  it('asks for a recent sign-in first', async () => {
    const harness = createTestHarness()
    const client = new TestClient(harness.app, harness.env)
    await client.signUpAndVerify(harness.mailbox, PERSON)
    const current = sessionSchema.parse(await responseJson(client.get('/api/auth/get-session')))
    const context = await harness.services.auth.$context
    await context.adapter.update({
      model: 'session',
      where: [{ field: 'id', value: current.session.id }],
      update: { credentialVerifiedAt: new Date(Date.now() - RECENT_AUTHENTICATION_WINDOW_MS) },
    })
    expect(await responseJson(client.post('/api/me/export', {}))).toEqual({
      error: 'recent_authentication_required',
    })
  })
})
