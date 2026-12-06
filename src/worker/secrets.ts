/**
 * Cryptographic key parsing and domain separation (ASVS V11.1.1 / V11.1.2).
 *
 * Each application capability (sessions/2FA/OAuth encryption, share links,
 * referral links, and cloud storage token encryption) has its own secret
 * namespace and supports zero-downtime key rotation via a primary + previous
 * key ring. Deployments that have not yet provisioned dedicated share or
 * referral secrets fall back to `BETTER_AUTH_SECRET` until migrated; once a
 * dedicated primary secret is configured and its previous secret is removed,
 * `BETTER_AUTH_SECRET` has zero authority over that domain.
 */
import { AUTH_SECRET_MIN_LENGTH } from '../shared/constants'

/** A single versioned secret entry in Better Auth's `secrets` rotation ring. */
export interface VersionedSecret {
  readonly version: number
  readonly value: string
}

/**
 * Primary signing key plus ordered verification keys for HMAC-backed tokens.
 *
 * `legacyVerification` holds only keys permitted to verify pre-HKDF raw HMAC
 * tokens during the migration window from the shared auth secret to a
 * dedicated domain secret.
 */
export interface SigningSecretRing {
  readonly signing: string
  readonly verification: readonly string[]
  readonly legacyVerification: readonly string[]
}

interface ShareSecretEnv {
  readonly BETTER_AUTH_SECRET: string
  readonly SHARE_TOKEN_SECRET?: string | undefined
  readonly SHARE_TOKEN_PREVIOUS_SECRET?: string | undefined
}

interface ReferralSecretEnv {
  readonly BETTER_AUTH_SECRET: string
  readonly REFERRAL_TOKEN_SECRET?: string | undefined
  readonly REFERRAL_TOKEN_PREVIOUS_SECRET?: string | undefined
}

interface CloudSecretConfig {
  readonly encryptionSecret: string
  readonly previousEncryptionSecret?: string | undefined
}

const VERSION_PATTERN = /^\d+$/
const HMAC_KEY_BITS = 256
const textEncoder = new TextEncoder()

/**
 * Derives a domain-separated 256-bit HMAC-SHA-256 key via HKDF-SHA-256 so raw
 * secret material is never fed directly into token signing or shared across
 * purposes.
 */
export async function deriveHmacKey(
  secret: string,
  salt: string,
  info: string,
  usages: readonly ('sign' | 'verify')[],
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', textEncoder.encode(secret), 'HKDF', false, [
    'deriveKey',
  ])
  return await crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: textEncoder.encode(salt),
      info: textEncoder.encode(info),
    },
    material,
    { name: 'HMAC', hash: 'SHA-256', length: HMAC_KEY_BITS },
    false,
    [...usages],
  )
}

/**
 * Parses Better Auth's `version:secret,version:secret` rotation string.
 *
 * The first entry is the active key for new encryption and cookie signing;
 * remaining entries decrypt payloads produced under earlier versions. Returns
 * `null` when any entry is malformed, duplicates a version number, or has a
 * secret shorter than `AUTH_SECRET_MIN_LENGTH`.
 */
export function parseVersionedSecrets(raw: string): readonly VersionedSecret[] | null {
  const entries = raw.split(',')
  const parsed: VersionedSecret[] = []
  const seenVersions = new Set<number>()
  for (const entry of entries) {
    const separator = entry.indexOf(':')
    if (separator <= 0) {
      return null
    }
    const versionText = entry.slice(0, separator)
    if (!VERSION_PATTERN.test(versionText)) {
      return null
    }
    const version = Number(versionText)
    const value = entry.slice(separator + 1)
    if (
      !Number.isSafeInteger(version) ||
      seenVersions.has(version) ||
      value.trim() !== value ||
      value.length < AUTH_SECRET_MIN_LENGTH
    ) {
      return null
    }
    seenVersions.add(version)
    parsed.push({ version, value })
  }
  return parsed.length > 0 ? parsed : null
}

function resolveDomainSecretRing(
  primary: string | undefined,
  previous: string | undefined,
  fallback: string,
): SigningSecretRing {
  if (primary === undefined) {
    return {
      signing: fallback,
      verification: [fallback],
      legacyVerification: [fallback],
    }
  }
  if (previous === undefined || previous === primary) {
    return {
      signing: primary,
      verification: [primary],
      legacyVerification: [],
    }
  }
  return {
    signing: primary,
    verification: [primary, previous],
    legacyVerification: [previous],
  }
}

/** Resolves the share-link signing and verification ring from Worker config. */
export function shareTokenSecrets(env: ShareSecretEnv): SigningSecretRing {
  return resolveDomainSecretRing(
    env.SHARE_TOKEN_SECRET,
    env.SHARE_TOKEN_PREVIOUS_SECRET,
    env.BETTER_AUTH_SECRET,
  )
}

/** Resolves the referral-link signing and verification ring from Worker config. */
export function referralTokenSecrets(env: ReferralSecretEnv): SigningSecretRing {
  return resolveDomainSecretRing(
    env.REFERRAL_TOKEN_SECRET,
    env.REFERRAL_TOKEN_PREVIOUS_SECRET,
    env.BETTER_AUTH_SECRET,
  )
}

/** Returns ordered AEAD decryption keys for cloud-storage credentials (primary first). */
export function cloudDecryptionSecrets(config: CloudSecretConfig): readonly string[] {
  return config.previousEncryptionSecret === undefined ||
    config.previousEncryptionSecret === config.encryptionSecret
    ? [config.encryptionSecret]
    : [config.encryptionSecret, config.previousEncryptionSecret]
}
