import { describe, expect, it } from 'vitest'

import { API_TOKEN_POLICY, API_TOKEN_PREFIX } from '../shared/api-tokens'
import {
  generateApiToken,
  hashApiTokenSecret,
  isApiTokenSecretValid,
  parseApiToken,
} from './api-token-crypto'

const PRIMARY_SECRET = 'primary-api-token-signing-secret-32-chars-minimum'
const PREVIOUS_SECRET = 'previous-api-token-signing-secret-32-chars-minimum'
const UNRELATED_SECRET = 'unrelated-api-token-signing-secret-32-chars-minimum'

describe('API token generation and parsing', () => {
  it('generates environment-scoped tokens with exact keyId, prefix, and secret lengths', () => {
    const live = generateApiToken('production')
    expect(live.plaintext.startsWith(API_TOKEN_PREFIX.live)).toBe(true)
    expect(live.keyId).toHaveLength(API_TOKEN_POLICY.keyIdLength)
    expect(live.secret).toHaveLength(API_TOKEN_POLICY.secretEncodedLength)
    expect(live.keyPrefix).toBe(
      `${API_TOKEN_PREFIX.live}${live.keyId.slice(0, API_TOKEN_POLICY.keyPrefixVisibleChars)}...`,
    )
    expect(parseApiToken(live.plaintext, 'production')).toEqual({
      keyId: live.keyId,
      secret: live.secret,
    })

    const nonProd = generateApiToken('non-production')
    expect(nonProd.plaintext.startsWith(API_TOKEN_PREFIX.test)).toBe(true)
    expect(parseApiToken(nonProd.plaintext, 'non-production')).toEqual({
      keyId: nonProd.keyId,
      secret: nonProd.secret,
    })
  })

  it('refuses cross-environment and malformed tokens', () => {
    const live = generateApiToken('production')
    const nonProd = generateApiToken('non-production')
    expect(parseApiToken(live.plaintext, 'non-production')).toBeNull()
    expect(parseApiToken(nonProd.plaintext, 'production')).toBeNull()
    expect(parseApiToken('', 'production')).toBeNull()
    expect(parseApiToken(`${live.plaintext}x`, 'production')).toBeNull()
    expect(parseApiToken(live.plaintext.slice(0, -1), 'production')).toBeNull()
    expect(
      parseApiToken(`${API_TOKEN_PREFIX.live}${live.keyId}-${live.secret}`, 'production'),
    ).toBeNull()
    expect(
      parseApiToken(
        `${API_TOKEN_PREFIX.live}${live.keyId}_${live.secret.slice(0, -1)}!`,
        'production',
      ),
    ).toBeNull()
  })
})

describe('API token HKDF-SHA-256 hashing and rotation', () => {
  it('verifies matching secrets, rejects wrong secrets or keyIds, and supports key rotation', async () => {
    const token = generateApiToken('production')
    const hash = await hashApiTokenSecret(token.secret, token.keyId, PREVIOUS_SECRET)

    expect(await isApiTokenSecretValid(token.secret, token.keyId, hash, [PREVIOUS_SECRET])).toBe(
      true,
    )
    expect(
      await isApiTokenSecretValid(token.secret, token.keyId, hash, [
        PRIMARY_SECRET,
        PREVIOUS_SECRET,
      ]),
    ).toBe(true)
    // After rotation retires PREVIOUS_SECRET, old digests are no longer accepted.
    expect(await isApiTokenSecretValid(token.secret, token.keyId, hash, [PRIMARY_SECRET])).toBe(
      false,
    )
    // Wrong secret, wrong keyId, or tampered hash always fail.
    const other = generateApiToken('production')
    expect(await isApiTokenSecretValid(other.secret, token.keyId, hash, [PREVIOUS_SECRET])).toBe(
      false,
    )
    expect(await isApiTokenSecretValid(token.secret, other.keyId, hash, [PREVIOUS_SECRET])).toBe(
      false,
    )
    expect(
      await isApiTokenSecretValid(token.secret, token.keyId, 'not!valid', [PREVIOUS_SECRET]),
    ).toBe(false)
    expect(await isApiTokenSecretValid(token.secret, token.keyId, hash, [UNRELATED_SECRET])).toBe(
      false,
    )
  })
})
