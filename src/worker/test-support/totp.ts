/**
 * Authenticator-app stand-in for tests: computes the RFC 6238 code an
 * authenticator would show for an `otpauth://` link, with the defaults Better
 * Auth's two-factor plugin uses (SHA-1, six digits, 30-second steps).
 * Independent of Better Auth's own helper, so a test proves interoperability
 * with real authenticator apps rather than agreement with itself.
 */
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const BITS_PER_BASE32_CHARACTER = 5
const BITS_PER_BYTE = 8
const BYTE_MASK = 0xff
const STEP_SECONDS = 30
const MILLISECONDS_PER_SECOND = 1000
const DIGITS = 6
const COUNTER_BYTES = 8
const OFFSET_MASK = 0x0f
// RFC 4226 §5.3: drop the sign bit of the four bytes at the dynamic offset.
const THIRTY_ONE_BITS = 0x7f_ff_ff_ff

export function totpSecretFrom(uri: string): Uint8Array<ArrayBuffer> {
  const secret = new URL(uri).searchParams.get('secret')
  if (secret === null) throw new Error('The authenticator link has no secret.')
  return totpSecretFromKey(secret)
}

/** The key as an authenticator shows it for typing by hand; spaces are ignored. */
export function totpSecretFromKey(key: string): Uint8Array<ArrayBuffer> {
  const secret = key.replaceAll(/\s/g, '')
  const bytes: number[] = []
  let buffer = 0
  let bits = 0
  for (const character of secret.replace(/=+$/, '').toUpperCase()) {
    const value = BASE32_ALPHABET.indexOf(character)
    if (value === -1) throw new Error(`Not base32: ${character}`)
    buffer = (buffer << BITS_PER_BASE32_CHARACTER) | value
    bits += BITS_PER_BASE32_CHARACTER
    if (bits < BITS_PER_BYTE) continue
    bits -= BITS_PER_BYTE
    bytes.push((buffer >> bits) & BYTE_MASK)
  }
  return new Uint8Array(bytes)
}

export async function totpCode(
  secret: Uint8Array<ArrayBuffer>,
  at: number = Date.now(),
): Promise<string> {
  const counter = Math.floor(at / MILLISECONDS_PER_SECOND / STEP_SECONDS)
  const message = new DataView(new ArrayBuffer(COUNTER_BYTES))
  message.setBigUint64(0, BigInt(counter))
  const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-1' }, false, [
    'sign',
  ])
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, message.buffer))
  const offset = (digest.at(-1) ?? 0) & OFFSET_MASK
  const view = new DataView(digest.buffer)
  const binary = view.getUint32(offset) & THIRTY_ONE_BITS
  return String(binary % 10 ** DIGITS).padStart(DIGITS, '0')
}
