import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  HEALTH_ALERT_FAILURE_THRESHOLD,
  HEALTH_ALERT_MIN_INTERVAL_MS,
  HEALTH_ALERT_STATE_KEY,
} from '../shared/constants'
import { createConsoleEmailSender } from './email/console'
import {
  type HealthAlertDependencies,
  type HealthAlertState,
  nextHealthAlertState,
  processHealthAlert,
} from './health-alert'
import { createMemoryObjectStore } from './test-support/memory-stores'

const OWNER = 'owner@alerts.example.test'
const APP_URL = 'https://lumafoil.example.test'
const FIVE_MINUTES_MS = 300_000
const START = Date.UTC(2026, 11, 4, 8, 0, 0)

const HEALTHY: HealthAlertState = {
  consecutiveFailures: 0,
  failingSince: null,
  alerting: false,
  lastAlertAt: null,
  recipient: OWNER,
}

afterEach(() => {
  vi.restoreAllMocks()
})

function quietConsole() {
  vi.spyOn(console, 'info').mockImplementation(() => {
    // The console sender logs each message; the mailbox is the assertion.
  })
  return vi.spyOn(console, 'error').mockImplementation(() => {
    // Expected diagnostics stay out of the test output.
  })
}

function harness(ownerEmail: string | null = OWNER) {
  const objects = createMemoryObjectStore()
  const mailbox = createConsoleEmailSender()
  const users = {
    promoteToSiteOwner: () => Promise.resolve(false),
    findSiteOwnerEmail: vi.fn(() => Promise.resolve(ownerEmail)),
    purgeExpiredSessions: () => Promise.resolve(0),
  }
  const deps: HealthAlertDependencies = { objects, users, email: mailbox, appUrl: APP_URL }
  /** Runs the check `count` times, five minutes apart, starting at `from`. */
  async function run(isHealthy: boolean, count: number, from: number): Promise<number> {
    let now = from
    for (let index = 0; index < count; index += 1) {
      await processHealthAlert(deps, isHealthy, now)
      now += FIVE_MINUTES_MS
    }
    return now
  }
  return { objects, mailbox, users, deps, run }
}

describe('nextHealthAlertState', () => {
  it('stays quiet below the threshold and alerts exactly once when it is reached', () => {
    let state = HEALTHY
    const notices = []
    for (let run = 1; run <= HEALTH_ALERT_FAILURE_THRESHOLD + 2; run += 1) {
      const next = nextHealthAlertState(state, {
        isHealthy: false,
        now: START + run * FIVE_MINUTES_MS,
        ownerEmail: null,
      })
      state = next.state
      notices.push(next.notice)
    }
    expect(notices.filter((notice) => notice !== null)).toEqual([
      {
        kind: 'alert',
        failures: HEALTH_ALERT_FAILURE_THRESHOLD,
        since: START + FIVE_MINUTES_MS,
      },
    ])
    expect(notices[HEALTH_ALERT_FAILURE_THRESHOLD - 2]).toBeNull()
    expect(state).toMatchObject({
      consecutiveFailures: HEALTH_ALERT_FAILURE_THRESHOLD + 2,
      alerting: true,
      recipient: OWNER,
    })
  })

  it('sends a recovery notice only after an alert, and keeps the last alert time', () => {
    const alerted: HealthAlertState = {
      consecutiveFailures: 4,
      failingSince: START,
      alerting: true,
      lastAlertAt: START,
      recipient: OWNER,
    }
    const recovered = nextHealthAlertState(alerted, {
      isHealthy: true,
      now: START + FIVE_MINUTES_MS,
      ownerEmail: OWNER,
    })
    expect(recovered.notice).toEqual({ kind: 'recovered', failures: 4 })
    expect(recovered.state).toEqual({ ...HEALTHY, lastAlertAt: START })
    const quiet = nextHealthAlertState(
      { ...alerted, alerting: false },
      {
        isHealthy: true,
        now: START + FIVE_MINUTES_MS,
        ownerEmail: null,
      },
    )
    expect(quiet.notice).toBeNull()
    expect(quiet.state.recipient).toBe(OWNER)
  })

  it('holds a new alert inside the minimum interval, then sends it if the outage continues', () => {
    const justRecovered: HealthAlertState = { ...HEALTHY, lastAlertAt: START }
    let state = justRecovered
    let now = START + FIVE_MINUTES_MS
    for (let run = 0; run < HEALTH_ALERT_FAILURE_THRESHOLD + 1; run += 1) {
      const next = nextHealthAlertState(state, { isHealthy: false, now, ownerEmail: null })
      expect(next.notice).toBeNull()
      state = next.state
      now += FIVE_MINUTES_MS
    }
    const later = nextHealthAlertState(state, {
      isHealthy: false,
      now: START + HEALTH_ALERT_MIN_INTERVAL_MS,
      ownerEmail: null,
    })
    expect(later.notice).toMatchObject({ kind: 'alert', since: START + FIVE_MINUTES_MS })
    expect(later.state.lastAlertAt).toBe(START + HEALTH_ALERT_MIN_INTERVAL_MS)
  })

  it('cannot alert before a healthy run has recorded the owner address', () => {
    let state: HealthAlertState = { ...HEALTHY, recipient: null }
    for (let run = 0; run < HEALTH_ALERT_FAILURE_THRESHOLD * 2; run += 1) {
      const next = nextHealthAlertState(state, {
        isHealthy: false,
        now: START + run * FIVE_MINUTES_MS,
        ownerEmail: null,
      })
      expect(next.notice).toBeNull()
      state = next.state
    }
    expect(state.alerting).toBe(false)
  })
})

describe('processHealthAlert with the console email sender', () => {
  it('emails the owner once per outage and once on recovery, never in between', async () => {
    quietConsole()
    const { mailbox, run, objects } = harness()
    let now = await run(true, 1, START)
    expect(mailbox.messages()).toEqual([])
    expect(objects.keys()).toEqual([HEALTH_ALERT_STATE_KEY])
    now = await run(false, HEALTH_ALERT_FAILURE_THRESHOLD - 1, now)
    expect(mailbox.messages()).toEqual([])
    now = await run(false, 10, now)
    expect(mailbox.messages()).toHaveLength(1)
    const [alert] = mailbox.messages()
    expect(alert).toMatchObject({ to: OWNER, subject: 'Lumafoil health check failing' })
    expect(alert?.text).toContain(`failed ${String(HEALTH_ALERT_FAILURE_THRESHOLD)} times in a row`)
    expect(alert?.text).toContain(new Date(START + FIVE_MINUTES_MS).toISOString())
    expect(alert?.text).toContain(`${APP_URL}/app/admin?section=health`)
    now = await run(true, 3, now)
    expect(mailbox.messages()).toHaveLength(2)
    expect(mailbox.messages()[0]).toMatchObject({
      to: OWNER,
      subject: 'Lumafoil health check passing again',
    })
    expect(mailbox.messages()[0]?.text).toContain(
      `after ${String(HEALTH_ALERT_FAILURE_THRESHOLD + 9)} consecutive failures`,
    )
    await run(false, HEALTH_ALERT_FAILURE_THRESHOLD * 2, now)
    expect(mailbox.messages()).toHaveLength(2)
  })

  it('writes nothing while nothing changes, so a healthy site costs one read per run', async () => {
    quietConsole()
    const { objects, run } = harness(null)
    await run(true, 3, START)
    expect(objects.keys()).toEqual([])
  })

  it('sends nothing when the state cannot be saved, so a broken bucket cannot cause repeats', async () => {
    const errors = quietConsole()
    const { objects, mailbox, run } = harness()
    const now = await run(true, 1, START)
    vi.spyOn(objects, 'put').mockRejectedValue(new Error('PRIVATE_BUCKET_CANARY'))
    await run(false, HEALTH_ALERT_FAILURE_THRESHOLD * 3, now)
    expect(mailbox.messages()).toEqual([])
    expect(errors).toHaveBeenCalledWith(
      'health alert: could not save state; no email sent',
      expect.objectContaining({ message: 'Health alert state write failed' }),
    )
    expect(JSON.stringify(errors.mock.calls)).not.toContain('PRIVATE_BUCKET_CANARY')
  })

  it('does nothing when the state cannot be read', async () => {
    const errors = quietConsole()
    const { objects, mailbox, deps } = harness()
    vi.spyOn(objects, 'get').mockRejectedValue(new Error('PRIVATE_READ_CANARY'))
    const put = vi.spyOn(objects, 'put')
    await processHealthAlert(deps, false, START)
    expect(put).not.toHaveBeenCalled()
    expect(mailbox.messages()).toEqual([])
    expect(errors).toHaveBeenCalledWith(
      'health alert: could not read state',
      expect.objectContaining({ message: 'Health alert state read failed' }),
    )
  })

  it('replaces a malformed state even when the run changes nothing else', async () => {
    const errors = quietConsole()
    const { objects, run } = harness(null)
    await objects.put(
      HEALTH_ALERT_STATE_KEY,
      await new Response('{"truncated":').arrayBuffer(),
      'application/json',
    )
    await run(true, 2, START)
    const stored = await objects.get(HEALTH_ALERT_STATE_KEY)
    const text = stored === null ? '' : await new Response(stored.body).text()
    expect(JSON.parse(text)).toMatchObject({ consecutiveFailures: 0, recipient: null })
    expect(errors).toHaveBeenCalledTimes(1)
  })

  it('reports a malformed state and starts a new count rather than going silent', async () => {
    const errors = quietConsole()
    const { objects, mailbox, run } = harness(null)
    for (const corrupt of ['not json', JSON.stringify({ consecutiveFailures: -1 })]) {
      await objects.put(
        HEALTH_ALERT_STATE_KEY,
        await new Response(corrupt).arrayBuffer(),
        'application/json',
      )
      await run(false, 1, START)
      const stored = await objects.get(HEALTH_ALERT_STATE_KEY)
      const text = stored === null ? '' : await new Response(stored.body).text()
      expect(JSON.parse(text)).toMatchObject({ consecutiveFailures: 1, failingSince: START })
    }
    expect(errors).toHaveBeenCalledWith(
      'health alert: stored state is malformed; starting a new count',
    )
    expect(mailbox.messages()).toEqual([])
  })

  it('keeps the remembered address when the owner lookup fails on a healthy run', async () => {
    const errors = quietConsole()
    const { users, mailbox, run } = harness()
    let now = await run(true, 1, START)
    users.findSiteOwnerEmail.mockRejectedValueOnce(new Error('PRIVATE_OWNER_CANARY'))
    now = await run(true, 1, now)
    expect(errors).toHaveBeenCalledWith(
      'health alert: could not read the owner address',
      expect.objectContaining({ message: 'Health alert owner lookup failed' }),
    )
    await run(false, HEALTH_ALERT_FAILURE_THRESHOLD, now)
    expect(mailbox.messages()).toHaveLength(1)
    expect(mailbox.messages()[0]?.to).toBe(OWNER)
  })

  it('logs a failed send without throwing', async () => {
    const errors = quietConsole()
    const { mailbox, run } = harness()
    const now = await run(true, 1, START)
    vi.spyOn(mailbox, 'send').mockRejectedValue(new Error('PRIVATE_SEND_CANARY'))
    await expect(run(false, HEALTH_ALERT_FAILURE_THRESHOLD, now)).resolves.toBeTypeOf('number')
    expect(errors).toHaveBeenCalledWith(
      'health alert: could not send email',
      expect.objectContaining({ message: 'Health alert email failed' }),
    )
    expect(JSON.stringify(errors.mock.calls)).not.toContain('PRIVATE_SEND_CANARY')
  })

  it('sends no recovery notice for a stored alert that has no address', async () => {
    quietConsole()
    const { objects, mailbox, run } = harness(null)
    const orphan: HealthAlertState = {
      consecutiveFailures: 5,
      failingSince: START,
      alerting: true,
      lastAlertAt: START,
      recipient: null,
    }
    await objects.put(
      HEALTH_ALERT_STATE_KEY,
      await Response.json(orphan).arrayBuffer(),
      'application/json',
    )
    await run(true, 1, START + FIVE_MINUTES_MS)
    expect(mailbox.messages()).toEqual([])
  })
})
