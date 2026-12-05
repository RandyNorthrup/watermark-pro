/**
 * Drop-in replacement for `../lib/live-session` in tests that drive the
 * offline sync with the fake auth client:
 *   vi.mock('./live-session', () => import('../test-support/fake-live-session'))
 * The server's answer comes from the installed fake's `getSession`, so a test
 * changes the signed-in user through `fakeAuth().state` as before.
 */
import type { LiveSession } from '../lib/live-session'
import { fakeAuth } from './fake-auth-module'

export async function readLiveSession(): Promise<LiveSession> {
  const { data, error } = await fakeAuth().getSession()
  return {
    data: data === null ? null : { user: { id: data.user.id } },
    error: error === null ? null : { status: error.status },
  }
}
