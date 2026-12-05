/**
 * The server's current session for the background sync check, read with a
 * plain request instead of the Better Auth client. Loading that client only
 * for this check cost every signed-in page 12–25 ms of script evaluation on a
 * CI runner, in the idle window after the page painted (production-readiness
 * §1a). The request carries the same account boundary as the client's
 * `get-session` hooks (`auth-account.ts`): the rendered account's id header,
 * a fence against account changes while it runs, and the same identity check
 * on the answer.
 */
import { ACCOUNT_ID_HEADER } from '../../shared/account-identity'
import { assertSessionIdentity } from './auth-account'
import { captureOfflineGeneration, currentOfflineUser } from './offline-context'

const SESSION_PATH = '/api/auth/get-session'

/** The signed-in user the server reports, or why it could not report one. */
export interface LiveSession {
  /** `null` when the server has no session for this browser. */
  data: { user: { id: string } } | null
  /** The HTTP status of a refused request, or `null` when it succeeded. */
  error: { status: number } | null
}

function sessionUser(data: unknown): LiveSession['data'] {
  if (typeof data !== 'object' || data === null || !('user' in data)) return null
  const { user } = data
  return typeof user === 'object' && user !== null && 'id' in user && typeof user.id === 'string'
    ? { user: { id: user.id } }
    : null
}

/**
 * Asks the server who is signed in. A refusal resolves with its status, like
 * Better Auth's `getSession`; an account change while the request runs, or a
 * session for another account than the one shown, rejects.
 */
export async function readLiveSession(): Promise<LiveSession> {
  const generation = captureOfflineGeneration()
  const expectedUserId = currentOfflineUser()
  const headers = new Headers({ accept: 'application/json' })
  if (expectedUserId !== null) headers.set(ACCOUNT_ID_HEADER, expectedUserId)
  const response = await fetch(SESSION_PATH, { headers })
  generation.assertCurrent()
  if (!response.ok) return { data: null, error: { status: response.status } }
  const data: unknown = await response.json()
  generation.assertCurrent()
  assertSessionIdentity(data, expectedUserId)
  return { data: sessionUser(data), error: null }
}
