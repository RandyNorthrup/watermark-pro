/**
 * Runs inside workerd with real D1 and R2: proves the observability store's
 * Drizzle queries, the scheduled health-check handler and its alert email
 * against the actual runtime (the Node route tests use in-memory doubles).
 */
import { env } from 'cloudflare:workers'

import { describe, expect, it, vi } from 'vitest'

import { HEALTH_ALERT_FAILURE_THRESHOLD, HEALTH_ALERT_STATE_KEY } from '../shared/constants'
import { createApp, runHealthCheck } from './index'
import { getServices } from './services'
import { TestClient } from './test-support/client'

describe('observability store on D1', () => {
  it('records and lists client errors', async () => {
    const { observability } = getServices(env)
    await observability.recordClientError({
      message: 'first',
      source: null,
      route: '/a',
      userAgent: null,
      requestId: null,
      userId: null,
    })
    await observability.recordClientError({
      message: 'second',
      source: 'at x (a.js:1:2)',
      route: '/b',
      userAgent: 'ua',
      requestId: 'req-9',
      userId: null,
    })
    const rows = await observability.listClientErrors()
    expect(rows.map((row) => row.message)).toEqual(expect.arrayContaining(['first', 'second']))
    const second = rows.find((row) => row.message === 'second')
    expect(second).toMatchObject({ source: 'at x (a.js:1:2)', route: '/b', requestId: 'req-9' })
  })

  it('records and lists health checks', async () => {
    const { observability } = getServices(env)
    await observability.recordHealthCheck({ ok: false, detail: 'db unreachable', durationMs: 7 })
    const rows = await observability.listHealthChecks()
    const failure = rows.find((row) => row.detail === 'db unreachable')
    expect(failure).toMatchObject({ ok: false, durationMs: 7 })
  })

  it('the health check records a successful result against the real database', async () => {
    const priorRows = await getServices(env).observability.listHealthChecks()
    await runHealthCheck(env)
    const rows = await getServices(env).observability.listHealthChecks()
    expect(rows.length).toBeGreaterThan(priorRows.length)
    expect(rows[0]).toMatchObject({ ok: true, detail: null })
  })
})

function failDatabaseCall(): never {
  throw new Error('D1 unreachable (test double)')
}

/** The real D1 binding with every member replaced by a failure, as when the database cannot be reached. */
function unreachableDatabase(): D1Database {
  return new Proxy(env.DB, { get: () => failDatabaseCall })
}

describe('health alert email over real D1 and R2', () => {
  it('remembers the verified owner in R2, emails once when D1 fails, and once on recovery', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {
      // Expected failure diagnostics stay out of the test output.
    })
    vi.spyOn(console, 'info').mockImplementation(() => {
      // The console sender logs each message; the mailbox is the assertion.
    })
    const services = getServices(env)
    const mailbox = services.devMailbox
    if (mailbox === undefined) throw new Error('Expected the console email provider')
    const ownerEmail = 'health-owner@example.test'
    await new TestClient(createApp(), env).signUpAndVerify(mailbox, {
      name: 'Health owner',
      email: ownerEmail,
      password: 'health owner passphrase',
    })
    expect(await services.users.promoteToSiteOwner(ownerEmail)).toBe(true)
    expect(await services.users.findSiteOwnerEmail()).toBe(ownerEmail)
    await env.BUCKET.delete(HEALTH_ALERT_STATE_KEY)

    await runHealthCheck(env)
    const remembered = await env.BUCKET.get(HEALTH_ALERT_STATE_KEY)
    expect(await remembered?.json()).toMatchObject({ recipient: ownerEmail, alerting: false })

    // Same R2 bucket, unreachable database: a separate env object gets its own
    // service container and console mailbox.
    const outage = { ...env, DB: unreachableDatabase() }
    const outageMailbox = getServices(outage).devMailbox
    for (let run = 0; run < HEALTH_ALERT_FAILURE_THRESHOLD + 2; run += 1) {
      await runHealthCheck(outage)
    }
    expect(outageMailbox?.messages()).toMatchObject([
      { to: ownerEmail, subject: 'Lumafoil health check failing' },
    ])

    const before = mailbox.messages().length
    await runHealthCheck(env)
    await runHealthCheck(env)
    expect(mailbox.messages().slice(0, mailbox.messages().length - before)).toMatchObject([
      { to: ownerEmail, subject: 'Lumafoil health check passing again' },
    ])
  })
})
