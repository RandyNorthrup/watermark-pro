/**
 * Passkeys through real Better Auth: only a signed-in account with fresh
 * credential proof can register or remove one, the server asks every
 * authenticator to verify the person, and a forged assertion opens nothing.
 * The full registration and sign-in ceremony runs in e2e/passkeys.spec.ts
 * against Chromium's virtual authenticator.
 */
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import {
  APP_NAME,
  AUTH_RECENT_AUTHENTICATION_REQUIRED,
  RECENT_AUTHENTICATION_WINDOW_MS,
} from '../../shared/constants'
import { TestClient } from '../test-support/client'
import { responseJson, responseStatus } from '../test-support/response'
import { createTestHarness, TEST_APP_URL, type TestHarness } from '../test-support/test-app'

const PERSON = {
  name: 'Pat Passkey',
  email: 'passkey@example.test',
  password: 'a passkey fixture passphrase',
}
const credentialParameterSchema = z.object({ alg: z.number() })
const registrationOptionsSchema = z.object({
  challenge: z.string().min(16),
  rp: z.object({ id: z.string(), name: z.string() }),
  authenticatorSelection: z.object({ userVerification: z.string(), residentKey: z.string() }),
  attestation: z.string(),
  pubKeyCredParams: z.array(credentialParameterSchema),
})
const authenticationOptionsSchema = z.object({
  challenge: z.string().min(16),
  userVerification: z.string(),
})
const errorSchema = z.object({ code: z.string() })
const sessionSchema = z.object({ session: z.object({ id: z.string() }) })

async function signedUp(harness: TestHarness): Promise<TestClient> {
  const client = new TestClient(harness.app, harness.env)
  await client.signUpAndVerify(harness.mailbox, PERSON)
  return client
}

async function expireProof(harness: TestHarness, client: TestClient): Promise<void> {
  const current = sessionSchema.parse(await responseJson(client.get('/api/auth/get-session')))
  const context = await harness.services.auth.$context
  await context.adapter.update({
    model: 'session',
    where: [{ field: 'id', value: current.session.id }],
    update: { credentialVerifiedAt: new Date(Date.now() - RECENT_AUTHENTICATION_WINDOW_MS) },
  })
}

describe('passkeys', () => {
  it('asks the authenticator to verify the person and to keep the passkey on the device', async () => {
    const harness = createTestHarness()
    const client = await signedUp(harness)
    const options = registrationOptionsSchema.parse(
      await responseJson(client.get('/api/auth/passkey/generate-register-options')),
    )
    expect(options.rp).toEqual({ id: new URL(TEST_APP_URL).hostname, name: APP_NAME })
    expect(options.authenticatorSelection).toMatchObject({
      userVerification: 'required',
      residentKey: 'required',
    })
    // No attestation: the server never learns the authenticator's make.
    expect(options.attestation).toBe('none')
    // EdDSA, ES256, RS256: the list SECURITY.md's cryptography inventory states.
    expect(options.pubKeyCredParams.map((parameter) => parameter.alg)).toEqual([-8, -7, -257])
  })

  it('refuses registration without a session or without a recent sign-in', async () => {
    const harness = createTestHarness()
    const anonymous = new TestClient(harness.app, harness.env)
    expect(await responseStatus(anonymous.get('/api/auth/passkey/generate-register-options'))).toBe(
      401,
    )
    const client = await signedUp(harness)
    await expireProof(harness, client)
    for (const response of [
      client.get('/api/auth/passkey/generate-register-options'),
      client.post('/api/auth/passkey/delete-passkey', { id: 'any' }),
    ]) {
      expect(errorSchema.parse(await responseJson(response)).code).toBe(
        AUTH_RECENT_AUTHENTICATION_REQUIRED,
      )
    }
    // Listing stays available on an older session; it changes nothing.
    expect(await responseJson(client.get('/api/auth/passkey/list-user-passkeys'))).toEqual([])
  })

  it('offers sign-in options to anyone but opens nothing for a forged assertion', async () => {
    const harness = createTestHarness()
    await signedUp(harness)
    const visitor = new TestClient(harness.app, harness.env)
    const options = authenticationOptionsSchema.parse(
      await responseJson(visitor.get('/api/auth/passkey/generate-authenticate-options')),
    )
    expect(options.userVerification).toBe('required')
    const forged = await visitor.post('/api/auth/passkey/verify-authentication', {
      response: {
        id: 'bm90LWEtY3JlZGVudGlhbA',
        rawId: 'bm90LWEtY3JlZGVudGlhbA',
        type: 'public-key',
        response: {
          clientDataJSON: 'e30',
          authenticatorData: 'AA',
          signature: 'AA',
        },
        clientExtensionResults: {},
      },
    })
    expect(forged.ok).toBe(false)
    expect(await responseJson(visitor.get('/api/auth/get-session'))).toBeNull()
  })
})
