import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ACCOUNT_ID_HEADER } from '../../shared/account-identity'
import { readLiveSession } from './live-session'
import { setOfflineUser } from './offline-context'

const SHOWN = 'user-shown'
const OTHER = 'user-other'

function sessionFor(userId: string) {
  return { user: { id: userId, name: 'Ada' }, session: { id: 'session-1', userId } }
}

/** Answers every request with `body` and records what was sent. */
function serverAnswering(body: unknown, status = 200) {
  const requests: { url: string; init: RequestInit | undefined }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      requests.push({ url, init })
      return Promise.resolve(Response.json(body, { status }))
    }),
  )
  return requests
}

beforeEach(() => {
  setOfflineUser(SHOWN)
})

afterEach(() => {
  vi.unstubAllGlobals()
  setOfflineUser(null)
})

describe('readLiveSession', () => {
  it('asks for the session as the shown account and reports its user', async () => {
    const requests = serverAnswering(sessionFor(SHOWN))
    await expect(readLiveSession()).resolves.toEqual({ data: { user: { id: SHOWN } }, error: null })
    expect(requests).toHaveLength(1)
    expect(requests[0]?.url).toBe('/api/auth/get-session')
    expect(new Headers(requests[0]?.init?.headers).get(ACCOUNT_ID_HEADER)).toBe(SHOWN)
  })

  it('sends no account header when no account is shown', async () => {
    setOfflineUser(null)
    const requests = serverAnswering(sessionFor(OTHER))
    await expect(readLiveSession()).resolves.toEqual({ data: { user: { id: OTHER } }, error: null })
    expect(new Headers(requests[0]?.init?.headers).has(ACCOUNT_ID_HEADER)).toBe(false)
  })

  it('reports a signed-out browser and a refused request without throwing', async () => {
    serverAnswering(null)
    await expect(readLiveSession()).resolves.toEqual({ data: null, error: null })
    serverAnswering({ error: 'unauthenticated' }, 401)
    await expect(readLiveSession()).resolves.toEqual({ data: null, error: { status: 401 } })
  })

  it('refuses a session for another account than the one shown', async () => {
    serverAnswering(sessionFor(OTHER))
    await expect(readLiveSession()).rejects.toMatchObject({ key: 'errors.accountChanged' })
  })

  it('refuses a malformed answer', async () => {
    serverAnswering({ user: { id: SHOWN }, session: { id: 'session-1', userId: OTHER } })
    await expect(readLiveSession()).rejects.toThrow('The session response is invalid.')
    serverAnswering({ unexpected: true })
    await expect(readLiveSession()).rejects.toThrow('The session response is invalid.')
  })

  it('refuses an answer that arrives after the shown account changed', async () => {
    const answer = Promise.withResolvers<Response>()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => answer.promise),
    )
    const pending = readLiveSession()
    setOfflineUser(OTHER)
    answer.resolve(Response.json(sessionFor(SHOWN)))
    await expect(pending).rejects.toMatchObject({ key: 'errors.accountChanged' })
  })
})
