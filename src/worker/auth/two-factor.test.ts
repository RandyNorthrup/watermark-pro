/**
 * Two-factor sign-in through real Better Auth: turning it on needs the
 * password and fresh credential proof, a password alone then stops short of a
 * session, and only a correct authenticator or backup code completes sign-in
 * with the credential proof sensitive changes ask for.
 */
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import {
  AUTH_RECENT_AUTHENTICATION_REQUIRED,
  RECENT_AUTHENTICATION_WINDOW_MS,
} from '../../shared/constants'
import { TestClient } from '../test-support/client'
import { responseJson, responseStatus } from '../test-support/response'
import { createTestHarness, type TestHarness } from '../test-support/test-app'
import { totpCode, totpSecretFrom } from '../test-support/totp'

const PERSON = {
  name: 'Second Factor',
  email: 'second-factor@example.test',
  password: 'a second factor fixture passphrase',
}
const enabledSchema = z.object({ totpURI: z.string(), backupCodes: z.array(z.string()).min(1) })
const sessionSchema = z.object({
  session: z.object({ id: z.string(), credentialVerifiedAt: z.coerce.date().nullish() }),
  user: z.object({ id: z.string(), twoFactorEnabled: z.boolean().nullish() }),
})
const challengeSchema = z.object({ twoFactorRedirect: z.literal(true) })
const errorSchema = z.object({ code: z.string() })

async function signedUp(harness: TestHarness): Promise<TestClient> {
  const client = new TestClient(harness.app, harness.env)
  await client.signUpAndVerify(harness.mailbox, PERSON)
  return client
}

/** Turns two-factor on the way the account screen does and returns the authenticator secret. */
async function enable(client: TestClient) {
  const enabled = enabledSchema.parse(
    await responseJson(client.post('/api/auth/two-factor/enable', { password: PERSON.password })),
  )
  const secret = totpSecretFrom(enabled.totpURI)
  const confirmed = await client.post('/api/auth/two-factor/verify-totp', {
    code: await totpCode(secret),
  })
  expect(confirmed.status).toBe(200)
  return { secret, backupCodes: enabled.backupCodes, totpURI: enabled.totpURI }
}

async function session(client: TestClient) {
  const body: unknown = await responseJson(client.get('/api/auth/get-session'))
  return body === null ? null : sessionSchema.parse(body)
}

async function twoFactorEnabled(client: TestClient) {
  const current = await session(client)
  return current?.user.twoFactorEnabled
}

async function credentialProof(client: TestClient) {
  const current = await session(client)
  return current?.session.credentialVerifiedAt
}

async function passwordOnly(harness: TestHarness): Promise<TestClient> {
  const client = new TestClient(harness.app, harness.env)
  challengeSchema.parse(await responseJson(client.post('/api/auth/sign-in/email', PERSON)))
  return client
}

describe('two-factor sign-in', () => {
  it('turns on only after the password and a confirming authenticator code', async () => {
    const harness = createTestHarness()
    const client = await signedUp(harness)
    const wrongPassword = await client.post('/api/auth/two-factor/enable', {
      password: 'not the fixture passphrase',
    })
    expect(wrongPassword.status).toBe(400)
    const enabled = enabledSchema.parse(
      await responseJson(client.post('/api/auth/two-factor/enable', { password: PERSON.password })),
    )
    const link = new URL(enabled.totpURI)
    const secret = totpSecretFrom(enabled.totpURI)
    expect(link.protocol).toBe('otpauth:')
    expect(link.searchParams.get('issuer')).toBe('Lumafoil')
    // Until a code confirms the authenticator, a password still signs in.
    expect(await twoFactorEnabled(client)).toBe(false)
    const unconfirmed = new TestClient(harness.app, harness.env)
    await unconfirmed.signIn(PERSON)
    expect(await session(unconfirmed)).not.toBeNull()
    const wrongCode = await client.post('/api/auth/two-factor/verify-totp', { code: '000000' })
    expect(wrongCode.status).toBe(401)
    const code = await totpCode(secret)
    expect(await responseStatus(client.post('/api/auth/two-factor/verify-totp', { code }))).toBe(
      200,
    )
    expect(await twoFactorEnabled(client)).toBe(true)
  })

  it('stops a password-only sign-in short of a session until the code is right', async () => {
    const harness = createTestHarness()
    const { secret } = await enable(await signedUp(harness))
    const client = await passwordOnly(harness)
    expect(await session(client)).toBeNull()
    const wrong = client.post('/api/auth/two-factor/verify-totp', { code: '000000' })
    expect(errorSchema.parse(await responseJson(wrong)).code).toBe('INVALID_CODE')
    expect(await session(client)).toBeNull()
    const right = await client.post('/api/auth/two-factor/verify-totp', {
      code: await totpCode(secret),
    })
    expect(right.status).toBe(200)
    const signedIn = await session(client)
    expect(signedIn?.session.credentialVerifiedAt).toBeInstanceOf(Date)
    // The finished sign-in counts as fresh proof for sensitive changes.
    expect(await responseStatus(client.post('/api/me/referral-link', {}))).toBe(200)
  })

  it('needs the password step first: a code alone opens nothing', async () => {
    const harness = createTestHarness()
    const { secret } = await enable(await signedUp(harness))
    const stranger = new TestClient(harness.app, harness.env)
    const attempt = await stranger.post('/api/auth/two-factor/verify-totp', {
      code: await totpCode(secret),
    })
    expect(attempt.status).toBe(401)
    expect(await session(stranger)).toBeNull()
  })

  it('accepts each backup code once', async () => {
    const harness = createTestHarness()
    const { backupCodes } = await enable(await signedUp(harness))
    const [code] = backupCodes
    const first = await passwordOnly(harness)
    expect(
      await responseStatus(first.post('/api/auth/two-factor/verify-backup-code', { code })),
    ).toBe(200)
    expect(await credentialProof(first)).toBeInstanceOf(Date)
    const reused = await passwordOnly(harness)
    expect(
      await responseStatus(reused.post('/api/auth/two-factor/verify-backup-code', { code })),
    ).toBe(401)
    expect(await session(reused)).toBeNull()
  })

  it('ends the challenge after five wrong codes', async () => {
    const harness = createTestHarness()
    const { secret } = await enable(await signedUp(harness))
    const client = await passwordOnly(harness)
    const statuses: number[] = []
    // Better Auth allows five tries per sign-in challenge.
    for (let attempt = 0; attempt < 6; attempt += 1) {
      statuses.push(
        await responseStatus(client.post('/api/auth/two-factor/verify-totp', { code: '000000' })),
      )
    }
    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401])
    expect(statuses.at(-1)).toBe(400)
    const late = await client.post('/api/auth/two-factor/verify-totp', {
      code: await totpCode(secret),
    })
    expect(late.ok).toBe(false)
    expect(await session(client)).toBeNull()
  })

  it('asks for fresh proof before changing two-factor settings', async () => {
    const harness = createTestHarness()
    const client = await signedUp(harness)
    await enable(client)
    const current = await session(client)
    const context = await harness.services.auth.$context
    await context.adapter.update({
      model: 'session',
      where: [{ field: 'id', value: current?.session.id ?? '' }],
      update: { credentialVerifiedAt: new Date(Date.now() - RECENT_AUTHENTICATION_WINDOW_MS) },
    })
    for (const path of [
      '/api/auth/two-factor/disable',
      '/api/auth/two-factor/get-totp-uri',
      '/api/auth/two-factor/generate-backup-codes',
    ]) {
      const response = client.post(path, { password: PERSON.password })
      expect(errorSchema.parse(await responseJson(response)).code).toBe(
        AUTH_RECENT_AUTHENTICATION_REQUIRED,
      )
    }
  })

  it('replaces backup codes and turns off with the password', async () => {
    const harness = createTestHarness()
    const client = await signedUp(harness)
    const { backupCodes } = await enable(client)
    const replaced = z
      .object({ backupCodes: z.array(z.string()) })
      .parse(
        await responseJson(
          client.post('/api/auth/two-factor/generate-backup-codes', { password: PERSON.password }),
        ),
      )
    expect(replaced.backupCodes).not.toEqual(backupCodes)
    expect(
      await responseStatus(
        client.post('/api/auth/two-factor/disable', { password: 'not the fixture passphrase' }),
      ),
    ).toBe(400)
    expect(
      await responseStatus(
        client.post('/api/auth/two-factor/disable', { password: PERSON.password }),
      ),
    ).toBe(200)
    const plain = new TestClient(harness.app, harness.env)
    await plain.signIn(PERSON)
    expect(await twoFactorEnabled(plain)).toBe(false)
  })
})
