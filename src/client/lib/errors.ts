import { HTTP_STATUS } from '../../shared/constants'
import { ApiRequestError } from './api'
import { errorKeyForCode } from './error-keys'
import { translateMessage, UserFacingError } from './user-facing-error'

/**
 * Human-readable message for a failure, in the interface language when the
 * failure is one the app words itself; never leaks stack traces or request
 * paths. Other errors keep their own message.
 */
export function describeError(error: unknown): string {
  if (error instanceof UserFacingError) return translateMessage(error.key, error.params)
  if (error instanceof ApiRequestError) return describeRequestError(error)
  if (error instanceof Error && error.message.length > 0) return error.message
  return translateMessage('errors.generic')
}

function describeRequestError(error: ApiRequestError): string {
  const key = errorKeyForCode(error.code)
  if (key !== null) return translateMessage(key)
  if (error.status === 0) return translateMessage('errors.api.network')
  if (error.status === HTTP_STATUS.tooManyRequests)
    return translateMessage('errors.api.rateLimited')
  if (error.serverMessage !== null) return error.serverMessage
  return error.status < HTTP_STATUS.badRequest
    ? translateMessage('errors.api.unexpectedResponse')
    : translateMessage('errors.api.httpStatus', { status: error.status })
}

interface AuthErrorLike {
  message?: string | undefined
  code?: string | undefined
  status?: number | undefined
}

/**
 * Better Auth client results carry `error` objects rather than throwing. A
 * known code is worded in the interface language; an unknown one keeps the
 * server's message, then `fallback`, then the generic message.
 */
export function describeAuthError(error: AuthErrorLike, fallback?: string): string
export function describeAuthError(error: AuthErrorLike | null, fallback?: string): string | null
export function describeAuthError(error: AuthErrorLike | null, fallback?: string): string | null {
  if (error === null) return null
  const key = errorKeyForCode(error.code)
  if (key !== null) return translateMessage(key)
  if (error.status === HTTP_STATUS.tooManyRequests)
    return translateMessage('errors.api.rateLimited')
  return error.message ?? fallback ?? translateMessage('errors.generic')
}
