/**
 * The production breached-password check: real Better Auth with the Have I
 * Been Pwned range API stubbed. Only the first five characters of the SHA-1
 * leave the Worker, a breached password is refused with our message, a clean
 * one is accepted, an unreachable service fails closed, and with the check off
 * nothing is sent at all.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'

import { HTTP_STATUS } from '../../shared/constants'
import { TestClient } from '../test-support/client'
import { createTestHarness } from '../test-support/test-app'
import { BREACHED_PASSWORD_MESSAGE } from './options'

const RANGE_API = 'https://api.pwnedpasswords.com/range/'
const PREFIX_LENGTH = 5
const BREACHED = 'correct horse battery'
const CLEAN = 'a fresh, unbreached passphrase 2026'

async function sha1(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
}

const BREACHED_HASH = await sha1(BREACHED)

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  return input instanceof URL ? input.href : input.url
}

/** The range API answers with suffixes; the breached password's suffix appears once. */
function stubRangeApi(options: { isReachable: boolean }) {
  const breachedSuffix = BREACHED_HASH.slice(PREFIX_LENGTH)
  const realFetch = globalThis.fetch
  const range = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = urlOf(input)
    if (!url.startsWith(RANGE_API)) return await realFetch(input, init)
    if (!options.isReachable) return new Response('unavailable', { status: 503 })
    const prefix = url.slice(RANGE_API.length)
    const body =
      prefix === BREACHED_HASH.slice(0, PREFIX_LENGTH)
        ? `0000000000000000000000000000000000A:0\r\n${breachedSuffix}:42\r\n`
        : '0000000000000000000000000000000000A:0\r\n'
    return new Response(body, { status: 200 })
  })
  vi.stubGlobal('fetch', range)
  return range
}

function rangeCalls(range: ReturnType<typeof stubRangeApi>): string[] {
  return range.mock.calls.map(([input]) => urlOf(input)).filter((url) => url.startsWith(RANGE_API))
}

async function signUp(isEnabled: boolean, password: string) {
  const harness = createTestHarness({ checkBreachedPasswords: isEnabled })
  const client = new TestClient(harness.app, harness.env)
  return await client.post('/api/auth/sign-up/email', {
    name: 'Ada Example',
    email: `ada-${crypto.randomUUID()}@example.test`,
    password,
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('breached-password check', () => {
  it('refuses a breached password, sending only the five-character hash prefix', async () => {
    const range = stubRangeApi({ isReachable: true })
    const response = await signUp(true, BREACHED)
    expect(response.status).toBe(HTTP_STATUS.badRequest)
    expect(await response.text()).toContain(BREACHED_PASSWORD_MESSAGE)
    const calls = rangeCalls(range)
    expect(calls).toEqual([`${RANGE_API}${BREACHED_HASH.slice(0, PREFIX_LENGTH)}`])
    expect(calls.join(' ')).not.toContain(BREACHED_HASH.slice(PREFIX_LENGTH))
  })

  it('accepts a password that is not in the corpus', async () => {
    stubRangeApi({ isReachable: true })
    const response = await signUp(true, CLEAN)
    expect(response.ok).toBe(true)
  })

  it('fails closed when the service cannot be reached', async () => {
    stubRangeApi({ isReachable: false })
    const response = await signUp(true, CLEAN)
    expect(response.ok).toBe(false)
  })

  it('sends nothing when the check is off (development and tests)', async () => {
    const range = stubRangeApi({ isReachable: true })
    const response = await signUp(false, BREACHED)
    expect(response.ok).toBe(true)
    expect(rangeCalls(range)).toEqual([])
  })
})
