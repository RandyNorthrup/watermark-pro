import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { referralLinkSchema } from '../shared/api-accounts'
import { INVITATION_HEADER } from '../shared/invitation'
import { invitationTokenHash } from './auth/invitation-admission'
import { decryptCloudValue, encryptCloudValue } from './cloud/crypto'
import { cloudProviderConfig } from './cloud/provider-config'
import { validateEnv } from './env'
import { referralToken, resolveReferralToken } from './referral'
import {
  cloudDecryptionSecrets,
  parseVersionedSecrets,
  referralTokenSecrets,
  shareTokenSecrets,
} from './secrets'
import { NEVER_EXPIRES, signShareToken, verifyShareToken } from './share-token'
import { findLink, TestClient } from './test-support/client'
import { seedInviter } from './test-support/inviter'
import { responseJson, responseStatus } from './test-support/response'
import { createTestHarness } from './test-support/test-app'

const AUTH_SECRET = 'primary-auth-secret-with-at-least-thirty-two-bytes'
const AUTH_SECRET_V2 = 'rotated-auth-secret-v2-with-at-least-thirty-two-bytes'
const SHARE_SECRET = 'dedicated-share-secret-with-at-least-thirty-two-bytes'
const SHARE_PREVIOUS = 'previous-share-secret-with-at-least-thirty-two-bytes'
const REFERRAL_SECRET = 'dedicated-referral-secret-at-least-thirty-two-bytes'
const REFERRAL_PREVIOUS = 'previous-referral-secret-at-least-thirty-two-bytes'
const CLOUD_SECRET = 'dedicated-cloud-secret-with-at-least-thirty-two-bytes'
const CLOUD_PREVIOUS = 'previous-cloud-secret-with-at-least-thirty-two-bytes'

async function legacyShareToken(secret: string, id: string, expiresAt: number): Promise<string> {
  const payload = `${id}.${String(expiresAt)}`
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(`share-token:${secret}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))
  const encoded = btoa(String.fromCodePoint(...new Uint8Array(signature)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
  return `${payload}.${encoded}`
}

async function legacyReferral(secret: string, userId: string, nonce: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`lumafoil-referral:${userId}:${nonce}`),
  )
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

describe('cryptographic key separation and rotation', () => {
  it('parses versioned Better Auth secrets and rejects malformed entries', () => {
    expect(parseVersionedSecrets(`2:${AUTH_SECRET_V2},1:${AUTH_SECRET}`)).toEqual([
      { version: 2, value: AUTH_SECRET_V2 },
      { version: 1, value: AUTH_SECRET },
    ])
    for (const invalid of [
      '',
      'missing-colon-secret-with-thirty-two-characters',
      `:${AUTH_SECRET}`,
      `-1:${AUTH_SECRET}`,
      `abc:${AUTH_SECRET}`,
      `1:too-short`,
      `1: ${AUTH_SECRET}`,
      `1:${AUTH_SECRET},1:${AUTH_SECRET_V2}`,
    ]) {
      expect(parseVersionedSecrets(invalid)).toBeNull()
    }
  })

  it('resolves isolated domain rings and deduplicates identical rotation keys', () => {
    const unmigrated = shareTokenSecrets({ BETTER_AUTH_SECRET: AUTH_SECRET })
    expect(unmigrated).toEqual({
      signing: AUTH_SECRET,
      verification: [AUTH_SECRET],
      legacyVerification: [AUTH_SECRET],
    })

    const isolated = shareTokenSecrets({
      BETTER_AUTH_SECRET: AUTH_SECRET,
      SHARE_TOKEN_SECRET: SHARE_SECRET,
    })
    expect(isolated).toEqual({
      signing: SHARE_SECRET,
      verification: [SHARE_SECRET],
      legacyVerification: [],
    })

    const rotating = shareTokenSecrets({
      BETTER_AUTH_SECRET: AUTH_SECRET,
      SHARE_TOKEN_SECRET: SHARE_SECRET,
      SHARE_TOKEN_PREVIOUS_SECRET: SHARE_PREVIOUS,
    })
    expect(rotating).toEqual({
      signing: SHARE_SECRET,
      verification: [SHARE_SECRET, SHARE_PREVIOUS],
      legacyVerification: [SHARE_PREVIOUS],
    })

    expect(
      referralTokenSecrets({
        BETTER_AUTH_SECRET: AUTH_SECRET,
        REFERRAL_TOKEN_SECRET: REFERRAL_SECRET,
        REFERRAL_TOKEN_PREVIOUS_SECRET: REFERRAL_SECRET,
      }),
    ).toEqual({
      signing: REFERRAL_SECRET,
      verification: [REFERRAL_SECRET],
      legacyVerification: [],
    })

    expect(cloudDecryptionSecrets({ encryptionSecret: CLOUD_SECRET })).toEqual([CLOUD_SECRET])
    expect(
      cloudDecryptionSecrets({
        encryptionSecret: CLOUD_SECRET,
        previousEncryptionSecret: CLOUD_SECRET,
      }),
    ).toEqual([CLOUD_SECRET])
    expect(
      cloudDecryptionSecrets({
        encryptionSecret: CLOUD_SECRET,
        previousEncryptionSecret: CLOUD_PREVIOUS,
      }),
    ).toEqual([CLOUD_SECRET, CLOUD_PREVIOUS])
  })

  it('isolates share tokens from BETTER_AUTH_SECRET once SHARE_TOKEN_SECRET is set and supports zero-downtime rotation', async () => {
    const claims = { id: 'share_rotated', expiresAt: NEVER_EXPIRES }
    const forgedWithAuth = await signShareToken(AUTH_SECRET, claims)
    const legacyFromAuth = await legacyShareToken(AUTH_SECRET, claims.id, claims.expiresAt)
    const signedPrimary = await signShareToken(SHARE_SECRET, claims)
    const signedPrevious = await signShareToken(SHARE_PREVIOUS, claims)

    // HKDF derivation differs from legacy raw HMAC even with the same secret.
    expect(forgedWithAuth).not.toBe(legacyFromAuth)

    // During migration from BETTER_AUTH_SECRET -> SHARE_TOKEN_SECRET:
    const migrationRing = shareTokenSecrets({
      BETTER_AUTH_SECRET: AUTH_SECRET_V2,
      SHARE_TOKEN_SECRET: SHARE_SECRET,
      SHARE_TOKEN_PREVIOUS_SECRET: AUTH_SECRET,
    })
    expect(await verifyShareToken(migrationRing, signedPrimary, 0)).toEqual(claims)
    expect(await verifyShareToken(migrationRing, forgedWithAuth, 0)).toEqual(claims)
    expect(await verifyShareToken(migrationRing, legacyFromAuth, 0)).toEqual(claims)

    // After removing SHARE_TOKEN_PREVIOUS_SECRET, BETTER_AUTH_SECRET has zero authority.
    const isolatedRing = shareTokenSecrets({
      BETTER_AUTH_SECRET: AUTH_SECRET,
      SHARE_TOKEN_SECRET: SHARE_SECRET,
    })
    expect(await verifyShareToken(isolatedRing, signedPrimary, 0)).toEqual(claims)
    expect(await verifyShareToken(isolatedRing, forgedWithAuth, 0)).toBeNull()
    expect(await verifyShareToken(isolatedRing, legacyFromAuth, 0)).toBeNull()
    expect(await verifyShareToken(isolatedRing, signedPrevious, 0)).toBeNull()
  })

  it('resolves existing referral links across HKDF and legacy key rotation and refuses retired keys', async () => {
    const userId = 'user-1'
    const nonce = 'nonce-1'
    const current = await referralToken(REFERRAL_SECRET, userId, nonce)
    const previous = await referralToken(REFERRAL_PREVIOUS, userId, nonce)
    const legacy = await legacyReferral(AUTH_SECRET, userId, nonce)
    expect(await referralToken(AUTH_SECRET, userId, nonce)).not.toBe(legacy)

    const rotationRing = referralTokenSecrets({
      BETTER_AUTH_SECRET: AUTH_SECRET_V2,
      REFERRAL_TOKEN_SECRET: REFERRAL_SECRET,
      REFERRAL_TOKEN_PREVIOUS_SECRET: AUTH_SECRET,
    })
    expect(
      await resolveReferralToken(rotationRing, userId, nonce, await invitationTokenHash(current)),
    ).toBe(current)
    expect(
      await resolveReferralToken(rotationRing, userId, nonce, await invitationTokenHash(legacy)),
    ).toBe(legacy)
    expect(
      await resolveReferralToken(rotationRing, userId, nonce, await invitationTokenHash(previous)),
    ).toBeNull()
  })

  it('isolates live share and referral HTTP routes and supports cloud encryption key rotation', async () => {
    const harness = createTestHarness({
      invitationOnly: true,
      secrets: {
        BETTER_AUTH_SECRET: AUTH_SECRET,
        BETTER_AUTH_SECRETS: `2:${AUTH_SECRET_V2},1:${AUTH_SECRET}`,
        SHARE_TOKEN_SECRET: SHARE_SECRET,
        REFERRAL_TOKEN_SECRET: REFERRAL_SECRET,
      },
      cloudConnections: {
        GOOGLE_OAUTH_CLIENT_ID: 'google-client',
        GOOGLE_CLOUD_CLIENT_SECRET: 'google-secret',
        CLOUD_TOKEN_SECRET: CLOUD_SECRET,
        CLOUD_TOKEN_PREVIOUS_SECRET: CLOUD_PREVIOUS,
      },
    })

    // Share route rejects tokens signed with BETTER_AUTH_SECRET when SHARE_TOKEN_SECRET is set.
    const forgedShare = await signShareToken(AUTH_SECRET, {
      id: 'share_test',
      expiresAt: NEVER_EXPIRES,
    })
    const anon = new TestClient(harness.app, harness.env)
    expect(await responseStatus(anon.get(`/api/share/${forgedShare}`))).toBe(404)

    // Referral route issues links using REFERRAL_TOKEN_SECRET and signs up under versioned auth secrets.
    await seedInviter(harness, 'fixture-operator')
    await harness.services.accounts.createInvitation({
      role: 'user',
      id: 'bootstrap-rotation',
      inviterId: 'fixture-operator',
      email: 'owner-rot@example.test',
      tokenHash: await invitationTokenHash('bootstrap-token'),
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      acceptedAt: null,
      acceptedUserId: null,
      revokedAt: null,
    })
    const owner = new TestClient(harness.app, harness.env)
    const password = 'a long password for key separation'
    const signUpResponse = owner.request('/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', [INVITATION_HEADER]: 'bootstrap-token' },
      body: JSON.stringify({ name: 'Owner', email: 'owner-rot@example.test', password }),
    })
    expect(await responseStatus(signUpResponse)).toBe(200)
    await owner.get(findLink(harness.mailbox, 'owner-rot@example.test', '/api/auth/verify-email'))
    await owner.signIn({ email: 'owner-rot@example.test', password })
    const created = referralLinkSchema.parse(
      await responseJson(owner.post('/api/me/referral-link', {})),
    )
    expect(created.url).not.toBeNull()
    const createdToken = new URL(created.url ?? '').searchParams.get('invitation')
    const me = z
      .object({ user: z.object({ id: z.string() }) })
      .parse(await responseJson(owner.get('/api/auth/get-session')))
    const stored = await harness.services.accounts.findReferralLink(me.user.id)
    expect(stored).not.toBeNull()
    expect(createdToken).toBe(await referralToken(REFERRAL_SECRET, me.user.id, stored?.nonce ?? ''))
    expect(createdToken).not.toBe(await referralToken(AUTH_SECRET, me.user.id, stored?.nonce ?? ''))

    // Existing referral link signed under a retired key returns url: null AND is refused on signup admission.
    const retiredToken = await referralToken(REFERRAL_PREVIOUS, me.user.id, 'retired-nonce')
    const retiredHash = await invitationTokenHash(retiredToken)
    await harness.services.accounts.saveReferralLink(
      {
        id: `referral-${me.user.id}`,
        userId: me.user.id,
        nonce: 'retired-nonce',
        tokenHash: retiredHash,
        createdAt: new Date(),
        revokedAt: null,
      },
      true,
    )
    const retired = referralLinkSchema.parse(
      await responseJson(owner.post('/api/me/referral-link', {})),
    )
    expect(retired.url).toBeNull()
    expect(
      await harness.services.accounts.pendingInvitation(retiredHash, 'retired-guest@example.test'),
    ).toBeNull()
    const blockedSignup = anon.request('/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', [INVITATION_HEADER]: retiredToken },
      body: JSON.stringify({
        name: 'Blocked Guest',
        email: 'retired-guest@example.test',
        password: 'a long password for blocked signup',
      }),
    })
    expect(await responseStatus(blockedSignup)).toBe(403)

    // Cloud config exposes both active and previous encryption secrets for zero-downtime decryption.
    const provider = cloudProviderConfig(validateEnv(harness.env), 'google')
    if (provider === null) {
      throw new Error('expected configured google cloud provider')
    }
    expect(provider.encryptionSecret).toBe(CLOUD_SECRET)
    expect(provider.previousEncryptionSecret).toBe(CLOUD_PREVIOUS)
    const oldCipher = await encryptCloudValue(
      CLOUD_PREVIOUS,
      'user-cloud',
      'google',
      'refresh',
      'old-refresh-token',
    )
    expect(
      await decryptCloudValue(
        cloudDecryptionSecrets(provider),
        'user-cloud',
        'google',
        'refresh',
        oldCipher,
      ),
    ).toBe('old-refresh-token')
  })
})
