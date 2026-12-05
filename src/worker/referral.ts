import { deriveHmacKey, type SigningSecretRing } from './secrets'
import { contentDigest } from './sync'

const HEX_RADIX = 16
const REFERRAL_HKDF_SALT = 'lumafoil-referral-token'
const REFERRAL_HKDF_INFO = 'hmac-sha256-v1'
const textEncoder = new TextEncoder()

function hexDigest(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)]
    .map((byte) => byte.toString(HEX_RADIX).padStart(2, '0'))
    .join('')
}

function referralMessage(userId: string, nonce: string): Uint8Array {
  return textEncoder.encode(`lumafoil-referral:${userId}:${nonce}`)
}

async function legacyReferralToken(secret: string, userId: string, nonce: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return hexDigest(await crypto.subtle.sign('HMAC', key, referralMessage(userId, nonce)))
}

/**
 * Stable per-owner link token derived from a dedicated referral secret via
 * HKDF-SHA-256 and a rotatable nonce.
 */
export async function referralToken(
  secret: string,
  userId: string,
  nonce: string,
): Promise<string> {
  const key = await deriveHmacKey(secret, REFERRAL_HKDF_SALT, REFERRAL_HKDF_INFO, ['sign'])
  return hexDigest(await crypto.subtle.sign('HMAC', key, referralMessage(userId, nonce)))
}

async function tokenDigest(token: string): Promise<string> {
  return await contentDigest(new Uint8Array(textEncoder.encode(token)).buffer)
}

/**
 * Re-derives an existing referral link's token against the active rotation ring
 * (and migration-window legacy secrets) by matching the stored `tokenHash`.
 * Returns `null` when the link was signed under a retired key so callers never
 * hand back or admit a token whose key is no longer trusted.
 */
export async function resolveReferralToken(
  ring: SigningSecretRing,
  userId: string,
  nonce: string,
  expectedTokenHash: string,
): Promise<string | null> {
  for (const secret of ring.verification) {
    const candidate = await referralToken(secret, userId, nonce)
    if ((await tokenDigest(candidate)) === expectedTokenHash) {
      return candidate
    }
  }
  for (const secret of ring.legacyVerification) {
    const candidate = await legacyReferralToken(secret, userId, nonce)
    if ((await tokenDigest(candidate)) === expectedTokenHash) {
      return candidate
    }
  }
  return null
}

/** One email-bound reservation per reusable invitation prevents duplicate quota claims. */
export async function referralAdmissionHash(tokenHash: string, email: string): Promise<string> {
  const bytes = textEncoder.encode(`referral:${tokenHash}:${email.toLowerCase()}`)
  return await contentDigest(new Uint8Array(bytes).buffer)
}
