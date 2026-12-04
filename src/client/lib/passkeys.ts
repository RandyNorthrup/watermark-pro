/** The passkey client's code when a newer passkey request aborted this one. */
const PASSKEY_SUPERSEDED_CODE = 'ERROR_CEREMONY_ABORTED'

/**
 * Codes the passkey client returns when the person closed the device prompt,
 * it timed out, or a newer passkey request replaced the pending one. None of
 * these is a failure worth an error message.
 */
const CANCELLATION_CODES = new Set([
  'AUTH_CANCELLED',
  'REGISTRATION_CANCELLED',
  PASSKEY_SUPERSEDED_CODE,
  // A DOMException such as NotAllowedError: dismissed, or timed out.
  'ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY',
])

export function isPasskeyCancellation(error: object): boolean {
  return 'code' in error && typeof error.code === 'string' && CANCELLATION_CODES.has(error.code)
}

/** True when a newer passkey request started its device prompt and aborted this one. */
export function isPasskeySuperseded(error: object): boolean {
  return 'code' in error && error.code === PASSKEY_SUPERSEDED_CODE
}
