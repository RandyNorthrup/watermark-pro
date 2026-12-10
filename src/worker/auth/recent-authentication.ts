/** Credential proof belongs to a server-created session, never a browser timestamp. */
import { APIError, getOAuthState, getSessionFromCtx } from 'better-auth/api'
import { z } from 'zod'

import {
  AUTH_RECENT_AUTHENTICATION_REQUIRED,
  RECENT_AUTHENTICATION_WINDOW_MS,
} from '../../shared/constants'

const proofSchema = z.object({ credentialVerifiedAt: z.date() })
const signInStateSchema = z.object({ credentialSignIn: z.literal(true) })
const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/** Rejects missing, malformed, future, or expired proof without treating session age as proof. */
export function hasRecentCredentialProof(session: unknown, now = Date.now()): boolean {
  const proof = proofSchema.safeParse(session)
  if (!proof.success) return false
  const age = now - proof.data.credentialVerifiedAt.getTime()
  return age >= 0 && age < RECENT_AUTHENTICATION_WINDOW_MS
}

const SENSITIVE_API_PREFIXES = [
  '/api/me/invitations',
  '/api/me/referral-link',
  '/api/me/workspace-invitations',
  '/api/me/billing',
  '/api/me/export',
  '/api/admin',
]
/** Access grants, API tokens, share links and the workspace sign-in policy change who can reach the workspace. */
const SENSITIVE_WORKSPACE_PATH =
  /^\/api\/orgs\/[^/]+\/(?:access|api-tokens|shares|sign-in-policy)(?:\/|$)/
const SENSITIVE_CLOUD_PATH = /^\/api\/me\/cloud\/[^/]+\/(?:connect|token|disconnect)$/
/** Bulk deletion is a POST because it carries a list of ids, but it destroys data like DELETE. */
const SENSITIVE_WORKSPACE_BULK_DELETION_PATH = /^\/api\/orgs\/[^/]+\/photos\/delete$/
/**
 * Exporting the audit history hands over every row in one request; a stolen
 * long-lived session should not be enough for that, though it can still page
 * through the same rows on screen.
 */
const SENSITIVE_WORKSPACE_EXPORT_PATH = /^\/api\/orgs\/[^/]+\/audit\/export$/

/** Ordinary reads, saving, rendering, and personal-workspace bootstrap retain their session. */
export function requiresRecentAuthentication(method: string, path: string): boolean {
  return (
    !READ_METHODS.has(method) &&
    (SENSITIVE_API_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`)) ||
      SENSITIVE_WORKSPACE_PATH.test(path) ||
      SENSITIVE_CLOUD_PATH.test(path) ||
      (method === 'POST' &&
        (SENSITIVE_WORKSPACE_BULK_DELETION_PATH.test(path) ||
          SENSITIVE_WORKSPACE_EXPORT_PATH.test(path))) ||
      (method === 'DELETE' && path.startsWith('/api/orgs/')))
  )
}

/**
 * Only successful password/identity sign-in creates proof; verification and
 * renewal cannot. With two-factor on, the session is created when the second
 * factor is checked, after the password, so that completes the sign-in proof.
 * A passkey requires the device to verify the person, so it is proof alone.
 */
const SIGN_IN_COMPLETION_PATHS = new Set([
  '/sign-in/email',
  '/sign-in/social',
  '/two-factor/verify-totp',
  '/two-factor/verify-backup-code',
  '/passkey/verify-authentication',
])

export async function credentialProofForNewSession(path: string | undefined): Promise<Date | null> {
  if (path !== undefined && SIGN_IN_COMPLETION_PATHS.has(path)) return new Date(Date.now())
  if (path?.startsWith('/callback/') === true) {
    const state = await getOAuthState()
    if (signInStateSchema.safeParse(state?.serverContext).success && state?.link === undefined)
      return new Date(Date.now())
  }
  return null
}

/**
 * Sign-in completions that used a strong authenticator: an authenticator-app
 * or backup code after the password, or a passkey (which verifies the person
 * on the device). A workspace that requires strong sign-in (PLAN.md §4 Q28)
 * admits only sessions created here.
 */
const STRONG_SIGN_IN_PATHS = new Set([
  '/two-factor/verify-totp',
  '/two-factor/verify-backup-code',
  '/passkey/verify-authentication',
])
const strongSignInSchema = z.object({ strongSignInAt: z.date() })

/**
 * The strong sign-in marker for a session being created. A strong completion
 * sets it. Any other sign-in, including password alone and Google or
 * Microsoft (whose own second step the app cannot see), leaves it unset even
 * if an earlier session in the browser had it. Better Auth also creates
 * sessions outside sign-in, by copying the session it replaces (turning on
 * two-step sign-in, for example); those keep the copied marker, and sessions
 * created from nothing (email verification, a password change) start without.
 */
export function strongSignInForNewSession(path: string | undefined, copied: unknown): Date | null {
  if (path !== undefined && STRONG_SIGN_IN_PATHS.has(path)) return new Date(Date.now())
  if (path === undefined || SIGN_IN_COMPLETION_PATHS.has(path) || path.startsWith('/callback/'))
    return null
  return copied instanceof Date ? copied : null
}

/** True for a session established with a passkey or a second factor. */
export function hasStrongSignIn(session: unknown): boolean {
  return strongSignInSchema.safeParse(session).success
}

const SENSITIVE_ACCOUNT_PATHS = new Set([
  '/link-social',
  '/unlink-account',
  '/change-email',
  '/change-password',
  '/set-password',
  '/delete-user',
  '/two-factor/enable',
  '/two-factor/disable',
  '/two-factor/get-totp-uri',
  '/two-factor/generate-backup-codes',
  '/passkey/generate-register-options',
  '/passkey/verify-registration',
  '/passkey/delete-passkey',
])
const ORGANIZATION_READ_PATHS = new Set([
  '/organization/list',
  '/organization/get-organization',
  '/organization/get-full-organization',
  '/organization/list-members',
  '/organization/list-invitations',
  '/organization/get-active-member-role',
  '/organization/get-active-member',
  '/organization/has-permission',
  '/organization/get-invitation',
  '/organization/set-active',
])
const ADMIN_READ_PATHS = new Set(['/admin/get-user', '/admin/list-users', '/admin/has-permission'])

/** Auth-plugin mutations cannot bypass the custom API's recent-credential boundary. */
export async function enforceRecentAuthentication(
  ctx: Parameters<typeof getSessionFromCtx>[0],
): Promise<void> {
  const path = ctx.path.replace(/\/$/, '')
  const method: unknown = ctx.method
  const isRead = typeof method === 'string' && READ_METHODS.has(method)
  const requiresProof =
    SENSITIVE_ACCOUNT_PATHS.has(path) ||
    (!isRead &&
      ((path.startsWith('/organization/') && !ORGANIZATION_READ_PATHS.has(path)) ||
        (path.startsWith('/admin/') && !ADMIN_READ_PATHS.has(path))))
  if (!requiresProof) return
  const session = await getSessionFromCtx(ctx)
  // The endpoint retains its normal anonymous/role denial; proof never grants a role.
  if (session === null) return
  if (!hasRecentCredentialProof(session.session))
    throw new APIError('FORBIDDEN', {
      code: AUTH_RECENT_AUTHENTICATION_REQUIRED,
      message: 'Sign in again before making this sensitive change.',
    })
}
