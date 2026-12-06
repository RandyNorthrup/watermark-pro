/**
 * Share-link tokens: `<shareId>.<expiresAt>.<signature>` where the signature
 * is an HMAC-SHA-256 over the first two parts with an HKDF-SHA-256 key derived
 * from the dedicated share-token secret. The token carries its own expiry so a
 * public request can be rejected before touching the database; revocation is a
 * database check on the id. Tokens are deterministic for a share, so the link
 * can be shown again later without storing it.
 */
import { MILLISECONDS_PER_SECOND } from '../shared/constants'
import { deriveHmacKey, type SigningSecretRing } from './secrets'

const TOKEN_PARTS = 3
/** `expiresAt` of 0 means the link never expires. */
export const NEVER_EXPIRES = 0
const SIGNATURE_BYTES = 32
/** Base64 encodes three bytes as four characters; padding fills the last group. */
const BASE64_GROUP = 4
const ID_PATTERN = /^[\w-]{1,64}$/
const SHARE_HKDF_SALT = 'lumafoil-share-token'
const SHARE_HKDF_INFO = 'hmac-sha256-v1'
const textEncoder = new TextEncoder()

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCodePoint(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
}

function fromBase64Url(text: string): Uint8Array | null {
  if (!/^[\w-]+$/.test(text)) {
    return null
  }
  try {
    const padding = '='.repeat((BASE64_GROUP - (text.length % BASE64_GROUP)) % BASE64_GROUP)
    const padded = text.replaceAll('-', '+').replaceAll('_', '/') + padding
    return Uint8Array.from(atob(padded), (character) => character.codePointAt(0) ?? 0)
  } catch {
    return null
  }
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return await deriveHmacKey(secret, SHARE_HKDF_SALT, SHARE_HKDF_INFO, ['sign', 'verify'])
}

/** Pre-HKDF key derivation retained only for verifying migration-window links. */
async function legacyHmacKey(secret: string): Promise<CryptoKey> {
  return await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(`share-token:${secret}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  )
}

export interface ShareClaims {
  id: string
  /** Unix seconds, or NEVER_EXPIRES. */
  expiresAt: number
}

export async function signShareToken(secret: string, claims: ShareClaims): Promise<string> {
  if (
    !ID_PATTERN.test(claims.id) ||
    !Number.isSafeInteger(claims.expiresAt) ||
    claims.expiresAt < 0
  ) {
    throw new RangeError('invalid share claims')
  }
  const payload = `${claims.id}.${String(claims.expiresAt)}`
  const signature = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(secret),
    textEncoder.encode(payload),
  )
  return `${payload}.${toBase64Url(new Uint8Array(signature))}`
}

async function isValidSignatureForRing(
  ring: SigningSecretRing,
  signature: Uint8Array,
  payload: Uint8Array,
): Promise<boolean> {
  for (const secret of ring.verification) {
    if (await crypto.subtle.verify('HMAC', await hmacKey(secret), signature, payload)) {
      return true
    }
  }
  for (const secret of ring.legacyVerification) {
    if (await crypto.subtle.verify('HMAC', await legacyHmacKey(secret), signature, payload)) {
      return true
    }
  }
  return false
}

/**
 * Returns the claims when the signature is valid under the configured key or
 * rotation ring and the token has not expired at `now` (unix seconds); null
 * otherwise. Signature checks run in Web Crypto constant time.
 */
export async function verifyShareToken(
  secretOrRing: string | SigningSecretRing,
  token: string,
  now = Math.floor(Date.now() / MILLISECONDS_PER_SECOND),
): Promise<ShareClaims | null> {
  const parts = token.split('.')
  if (parts.length !== TOKEN_PARTS) {
    return null
  }
  const [id, expiresText, signatureText] = parts
  if (id === undefined || expiresText === undefined || signatureText === undefined) {
    return null
  }
  const expiresAt = Number(expiresText)
  if (!ID_PATTERN.test(id) || !/^\d+$/.test(expiresText) || !Number.isSafeInteger(expiresAt)) {
    return null
  }
  const signature = fromBase64Url(signatureText)
  if (signature?.byteLength !== SIGNATURE_BYTES) {
    return null
  }
  const ring: SigningSecretRing =
    typeof secretOrRing === 'string'
      ? { signing: secretOrRing, verification: [secretOrRing], legacyVerification: [] }
      : secretOrRing
  const isValid = await isValidSignatureForRing(
    ring,
    signature,
    textEncoder.encode(`${id}.${expiresText}`),
  )
  if (!isValid) {
    return null
  }
  if (expiresAt !== NEVER_EXPIRES && expiresAt <= now) {
    return null
  }
  return { id, expiresAt }
}
