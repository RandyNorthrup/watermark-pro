/**
 * Codes the passkey client returns when the person closed the device prompt,
 * it timed out, or a newer passkey request replaced the pending one. None of
 * these is a failure worth an error message.
 */
const CANCELLATION_CODES = new Set([
  'AUTH_CANCELLED',
  'REGISTRATION_CANCELLED',
  'ERROR_CEREMONY_ABORTED',
  // A DOMException such as NotAllowedError: dismissed, or timed out.
  'ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY',
])

export function isPasskeyCancellation(error: object): boolean {
  return 'code' in error && typeof error.code === 'string' && CANCELLATION_CODES.has(error.code)
}
