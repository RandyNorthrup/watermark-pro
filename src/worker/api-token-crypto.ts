/**
 * Cryptographic generation, parsing, HKDF-SHA-256 secret hashing, and
 * constant-time verification for Pro/Team workspace API tokens.
 *
 * Plaintext secrets are formatted as `lf_live_<12-char keyId>_<43-char secret>`
 * in production and `lf_test_<12-char keyId>_<43-char secret>` in non-production
 * environments so secret scanners detect accidental leaks and environments
 * cannot cross-authenticate.
 */
import { API_TOKEN_POLICY, API_TOKEN_PREFIX } from '../shared/api-tokens'

const HKDF_SALT = 'lumafoil-api-token-v1'
const HKDF_INFO = 'api-token-secret-hash-v1'
const HMAC_KEY_BITS = 256
const BASE64URL_PATTERN = /^[\w-]+$/
const BASE64_CHUNK_BITS = 4
const textEncoder = new TextEncoder()

export type ApiTokenEnvironment = 'production' | 'non-production'

export interface GeneratedApiToken {
  readonly keyId: string
  readonly keyPrefix: string
  readonly secret: string
  readonly plaintext: string
}

export interface ParsedApiToken {
  readonly keyId: string
  readonly secret: string
}

function prefixFor(environment: ApiTokenEnvironment): string {
  return environment === 'production' ? API_TOKEN_PREFIX.live : API_TOKEN_PREFIX.test
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCodePoint(byte)
  }
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

function decodeBase64Url(value: string): Uint8Array | null {
  if (value.length === 0 || !BASE64URL_PATTERN.test(value)) {
    return null
  }
  const normalized = value.replaceAll('-', '+').replaceAll('_', '/')
  const remainder = normalized.length % BASE64_CHUNK_BITS
  if (remainder === 1) {
    return null
  }
  const padded =
    remainder === 0 ? normalized : `${normalized}${'='.repeat(BASE64_CHUNK_BITS - remainder)}`
  try {
    const binary = atob(padded)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.codePointAt(index) ?? 0
    }
    return bytes
  } catch {
    return null
  }
}

async function deriveTokenHashKey(signingSecret: string): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(signingSecret),
    'HKDF',
    false,
    ['deriveKey'],
  )
  return await crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: textEncoder.encode(HKDF_SALT),
      info: textEncoder.encode(HKDF_INFO),
    },
    material,
    { name: 'HMAC', hash: 'SHA-256', length: HMAC_KEY_BITS },
    false,
    ['sign'],
  )
}

function areBytesConstantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.byteLength !== right.byteLength) {
    return false
  }
  const subtle = crypto.subtle as SubtleCrypto & {
    timingSafeEqual?: (a: BufferSource, b: BufferSource) => boolean
  }
  if (typeof subtle.timingSafeEqual === 'function') {
    return subtle.timingSafeEqual(left, right)
  }
  let diff = 0
  for (let index = 0; index < left.byteLength; index += 1) {
    diff |= (left[index] ?? 0) ^ (right[index] ?? 0)
  }
  return diff === 0
}

/** Generates a cryptographically random workspace API token for the active environment. */
export function generateApiToken(environment: ApiTokenEnvironment): GeneratedApiToken {
  const keyIdBytes = new Uint8Array(API_TOKEN_POLICY.keyIdBytes)
  const secretBytes = new Uint8Array(API_TOKEN_POLICY.secretBytes)
  crypto.getRandomValues(keyIdBytes)
  crypto.getRandomValues(secretBytes)
  const keyId = encodeBase64Url(keyIdBytes)
  const secret = encodeBase64Url(secretBytes)
  const prefix = prefixFor(environment)
  return {
    keyId,
    keyPrefix: `${prefix}${keyId.slice(0, API_TOKEN_POLICY.keyPrefixVisibleChars)}...`,
    secret,
    plaintext: `${prefix}${keyId}_${secret}`,
  }
}

/**
 * Parses a raw Bearer token value, enforcing exact prefix, key ID, and secret
 * geometry for the current deployment environment.
 */
export function parseApiToken(
  raw: string,
  environment: ApiTokenEnvironment,
): ParsedApiToken | null {
  const prefix = prefixFor(environment)
  if (!raw.startsWith(prefix)) {
    return null
  }
  const remainder = raw.slice(prefix.length)
  const separatorIndex = API_TOKEN_POLICY.keyIdLength
  if (
    remainder.length !== separatorIndex + 1 + API_TOKEN_POLICY.secretEncodedLength ||
    remainder[separatorIndex] !== '_'
  ) {
    return null
  }
  const keyId = remainder.slice(0, separatorIndex)
  const secret = remainder.slice(separatorIndex + 1)
  return BASE64URL_PATTERN.test(keyId) && BASE64URL_PATTERN.test(secret) ? { keyId, secret } : null
}

/** Computes the domain-separated HKDF-SHA-256 HMAC digest persisted in D1. */
export async function hashApiTokenSecret(
  secret: string,
  keyId: string,
  signingSecret: string,
): Promise<string> {
  const key = await deriveTokenHashKey(signingSecret)
  const signature = await crypto.subtle.sign('HMAC', key, textEncoder.encode(`${keyId}:${secret}`))
  return encodeBase64Url(new Uint8Array(signature))
}

/**
 * Verifies a presented token secret against the stored digest using an ordered
 * verification secret ring (primary secret first, optional previous secret for
 * zero-downtime rotation).
 */
export async function isApiTokenSecretValid(
  secret: string,
  keyId: string,
  expectedHash: string,
  verificationSecrets: readonly string[],
): Promise<boolean> {
  const expectedBytes = decodeBase64Url(expectedHash)
  if (expectedBytes === null) {
    return false
  }
  for (const candidateSecret of verificationSecrets) {
    const computed = await hashApiTokenSecret(secret, keyId, candidateSecret)
    const computedBytes = decodeBase64Url(computed)
    if (computedBytes !== null && areBytesConstantTimeEqual(computedBytes, expectedBytes)) {
      return true
    }
  }
  return false
}
