/**
 * Absolute session lifetime through real Better Auth: use still renews a young
 * session by the full idle window, renewal never reaches past the fixed age
 * from sign-in, and a session at that age ends however recently it was used.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import {
  MILLISECONDS_PER_SECOND,
  SESSION_ABSOLUTE_LIFETIME_SECONDS,
  SESSION_EXPIRES_IN_SECONDS,
  SESSION_UPDATE_AGE_SECONDS,
} from '../../shared/constants'
import { TestClient } from '../test-support/client'
import { responseJson, responseStatus } from '../test-support/response'
import { createTestHarness, type TestHarness } from '../test-support/test-app'
import { absoluteSessionEnd, capSessionRenewal, isAtLifetimeEnd } from './session-lifetime'

const PERSON = {
  name: 'Lasting Session',
  email: 'lasting-session@example.test',
  password: 'a lasting session fixture passphrase',
}
const LIFETIME_MS = SESSION_ABSOLUTE_LIFETIME_SECONDS * MILLISECONDS_PER_SECOND
const IDLE_MS = SESSION_EXPIRES_IN_SECONDS * MILLISECONDS_PER_SECOND
const UPDATE_AGE_MS = SESSION_UPDATE_AGE_SECONDS * MILLISECONDS_PER_SECOND
/** Tolerance for the time that passes between a renewal and the assertion. */
const CLOCK_SLACK_MS = 60_000
const storedSchema = z.object({ updatedAt: z.date(), expiresAt: z.date() })
const sessionSchema = z.object({
  session: z.object({ id: z.string(), expiresAt: z.coerce.date(), createdAt: z.coerce.date() }),
})

async function signedIn(harness: TestHarness): Promise<TestClient> {
  const client = new TestClient(harness.app, harness.env)
  await client.signUpAndVerify(harness.mailbox, PERSON)
  return client
}

async function current(client: TestClient) {
  const body: unknown = await responseJson(client.get('/api/auth/get-session'))
  return body === null ? null : sessionSchema.parse(body)
}

/** Backdates the session to `ageMs` after sign-in with a renewal due on its next use. */
async function age(harness: TestHarness, client: TestClient, ageMs: number) {
  const before = await current(client)
  if (before === null) throw new Error('fixture has no session')
  const createdAt = new Date(Date.now() - ageMs)
  const renewalDue = Date.now() + IDLE_MS - UPDATE_AGE_MS - 1
  const expiresAt = new Date(Math.min(renewalDue, createdAt.getTime() + LIFETIME_MS))
  const context = await harness.services.auth.$context
  await context.adapter.update({
    model: 'session',
    where: [{ field: 'id', value: before.session.id }],
    update: { createdAt, expiresAt },
  })
  return { id: before.session.id, createdAt }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('absolute session lifetime', () => {
  it('outlasts the idle window, so daily use keeps the weekly renewal', () => {
    expect(SESSION_ABSOLUTE_LIFETIME_SECONDS).toBeGreaterThan(SESSION_EXPIRES_IN_SECONDS)
  })

  it('renews a young session by the full idle window', async () => {
    const harness = createTestHarness()
    const client = await signedIn(harness)
    const { id } = await age(harness, client, UPDATE_AGE_MS)
    const renewed = await current(client)
    expect(renewed?.session.id).toBe(id)
    expect(renewed?.session.expiresAt.getTime()).toBeGreaterThan(
      Date.now() + IDLE_MS - CLOCK_SLACK_MS,
    )
  })

  it('never renews past the fixed age from sign-in', async () => {
    const harness = createTestHarness()
    const client = await signedIn(harness)
    // Half a day of lifetime remains beyond the due renewal: an uncapped
    // renewal would add a full idle window, the capped one stops at the end.
    const { id, createdAt } = await age(harness, client, LIFETIME_MS - IDLE_MS + UPDATE_AGE_MS / 2)
    const renewed = await current(client)
    expect(renewed?.session.id).toBe(id)
    expect(renewed?.session.expiresAt).toEqual(absoluteSessionEnd(createdAt))
    expect(renewed?.session.expiresAt.getTime()).toBeGreaterThan(
      Date.now() + IDLE_MS - UPDATE_AGE_MS,
    )
    expect(renewed?.session.expiresAt.getTime()).toBeLessThan(Date.now() + IDLE_MS - CLOCK_SLACK_MS)
  })

  it('does not rewrite a session at its end on every request, and still ends it on time', async () => {
    const harness = createTestHarness()
    const client = await signedIn(harness)
    // Three days remain, so the stored expiry already sits at the end and
    // Better Auth would treat a renewal as due on every request from now on.
    const { id, createdAt } = await age(harness, client, LIFETIME_MS - 3 * UPDATE_AGE_MS)
    const end = absoluteSessionEnd(createdAt)
    const context = await harness.services.auth.$context
    const lastWritten = new Date(Date.now() - UPDATE_AGE_MS)
    await context.adapter.update({
      model: 'session',
      where: [{ field: 'id', value: id }],
      update: { updatedAt: lastWritten },
    })
    for (let request = 0; request < 3; request += 1) {
      const renewed = await current(client)
      expect(renewed?.session.expiresAt).toEqual(end)
      expect(await responseStatus(client.get('/api/me/recent-view'))).toBe(200)
    }
    const stored = storedSchema.parse(
      await context.adapter.findOne({ model: 'session', where: [{ field: 'id', value: id }] }),
    )
    expect(stored.updatedAt).toEqual(lastWritten)
    expect(stored.expiresAt).toEqual(end)

    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(end.getTime() - CLOCK_SLACK_MS)
    const beforeEnd = await current(client)
    expect(beforeEnd?.session.id).toBe(id)
    vi.setSystemTime(end.getTime() + 1)
    expect(await current(client)).toBeNull()
  })

  it('ends a session at the fixed age even while it is in use', async () => {
    const harness = createTestHarness()
    const client = await signedIn(harness)
    await age(harness, client, LIFETIME_MS + 1)
    expect(await current(client)).toBeNull()
    expect(await responseStatus(client.get('/api/me/recent-view'))).toBe(401)
  })
})

describe('the renewal cap', () => {
  const createdAt = new Date('2026-12-01T00:00:00.000Z')
  const context = { context: { session: { session: { createdAt } } } }

  it('recognises only a stored session that renewal can no longer extend', () => {
    const end = absoluteSessionEnd(createdAt)
    const justBefore = new Date(end.getTime() - 1)
    expect(isAtLifetimeEnd({ createdAt, expiresAt: end })).toBe(true)
    expect(isAtLifetimeEnd({ createdAt, expiresAt: justBefore })).toBe(false)
    expect(isAtLifetimeEnd(null)).toBe(false)
  })

  it('leaves updates that do not move the expiry alone', async () => {
    expect(await capSessionRenewal({}, null)).toBeUndefined()
  })

  it('refuses a renewal that does not carry its session', async () => {
    await expect(capSessionRenewal({ expiresAt: new Date() }, null)).rejects.toThrow(
      'must carry the session',
    )
  })

  it('keeps an earlier expiry and caps a later one', async () => {
    const early = new Date(createdAt.getTime() + IDLE_MS)
    const late = new Date(createdAt.getTime() + LIFETIME_MS + IDLE_MS)
    // The hook reads only the loaded session's creation time from the endpoint context.
    type HookContext = Parameters<typeof capSessionRenewal>[1]
    const hookContext = context as unknown as HookContext
    expect(await capSessionRenewal({ expiresAt: early }, hookContext)).toEqual({
      data: { expiresAt: early },
    })
    expect(await capSessionRenewal({ expiresAt: late }, hookContext)).toEqual({
      data: { expiresAt: absoluteSessionEnd(createdAt) },
    })
  })
})
