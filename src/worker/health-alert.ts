/**
 * Threshold alert email for the scheduled health check (docs/operations/slos.md).
 *
 * The health check exists to notice that D1 cannot be read, so the alert keeps
 * its own state in R2 (`HEALTH_ALERT_STATE_KEY`) and remembers the owner's
 * address from the last healthy run: neither may depend on the database whose
 * failure it reports. Email goes through the same sender as auth email.
 *
 * Anti-spam rule: the state is saved before any email is sent, and nothing is
 * sent when it cannot be saved. One alert per failing streak, at most one per
 * `HEALTH_ALERT_MIN_INTERVAL_MS`, and one recovery notice per alert.
 */
import { z } from 'zod'

import {
  HEALTH_ALERT_CONSOLE_PATH,
  HEALTH_ALERT_FAILURE_THRESHOLD,
  HEALTH_ALERT_MIN_INTERVAL_MS,
  HEALTH_ALERT_STATE_KEY,
} from '../shared/constants'
import { authenticationDiagnostic } from './auth/logger'
import { healthAlertEmail, healthRecoveredEmail } from './auth/templates'
import type { EmailMessage, EmailSender } from './email/sender'
import type { ObjectStore, UserStore } from './stores'

const timestampSchema = z.number().int().nonnegative()

const healthAlertStateSchema = z.strictObject({
  consecutiveFailures: z.number().int().nonnegative(),
  /** Start of the current failing streak; null while healthy. */
  failingSince: timestampSchema.nullable(),
  /** True from an alert until the recovery notice for it. */
  alerting: z.boolean(),
  /** When the last alert was sent; survives recovery so flapping stays rate limited. */
  lastAlertAt: timestampSchema.nullable(),
  /** The verified owner address seen on the last healthy run. */
  recipient: z.email().nullable(),
})

/** Durable alert state, one JSON object in R2. */
export type HealthAlertState = z.infer<typeof healthAlertStateSchema>

const INITIAL_STATE: HealthAlertState = {
  consecutiveFailures: 0,
  failingSince: null,
  alerting: false,
  lastAlertAt: null,
  recipient: null,
}

/** What one health-check run observed. `ownerEmail` is null when it was not (or could not be) read. */
interface HealthObservation {
  isHealthy: boolean
  now: number
  ownerEmail: string | null
}

/** Which email, if any, this run owes the owner. */
type HealthAlertNotice =
  | { kind: 'alert'; failures: number; since: number }
  | { kind: 'recovered'; failures: number }
  | null

/**
 * Pure transition: the next state and the notice it calls for. Kept separate
 * from storage and email so every threshold and deduplication rule is
 * testable without I/O.
 */
export function nextHealthAlertState(
  previous: HealthAlertState,
  observation: HealthObservation,
): { state: HealthAlertState; notice: HealthAlertNotice } {
  const recipient = observation.ownerEmail ?? previous.recipient
  if (observation.isHealthy) {
    const state: HealthAlertState = {
      ...INITIAL_STATE,
      lastAlertAt: previous.lastAlertAt,
      recipient,
    }
    const notice: HealthAlertNotice = previous.alerting
      ? { kind: 'recovered', failures: previous.consecutiveFailures }
      : null
    return { state, notice }
  }
  const failures = previous.consecutiveFailures + 1
  const since = previous.failingSince ?? observation.now
  const isIntervalElapsed =
    previous.lastAlertAt === null ||
    observation.now - previous.lastAlertAt >= HEALTH_ALERT_MIN_INTERVAL_MS
  const isDue =
    !previous.alerting &&
    failures >= HEALTH_ALERT_FAILURE_THRESHOLD &&
    recipient !== null &&
    isIntervalElapsed
  const state: HealthAlertState = {
    consecutiveFailures: failures,
    failingSince: since,
    alerting: previous.alerting || isDue,
    lastAlertAt: isDue ? observation.now : previous.lastAlertAt,
    recipient,
  }
  return { state, notice: isDue ? { kind: 'alert', failures, since } : null }
}

function isSameState(left: HealthAlertState, right: HealthAlertState): boolean {
  return (
    left.consecutiveFailures === right.consecutiveFailures &&
    left.failingSince === right.failingSince &&
    left.alerting === right.alerting &&
    left.lastAlertAt === right.lastAlertAt &&
    left.recipient === right.recipient
  )
}

/** The stored state, and whether the stored object needs replacing even if the state is unchanged. */
async function readState(
  objects: ObjectStore,
): Promise<{ stored: HealthAlertState; isMalformed: boolean }> {
  const object = await objects.get(HEALTH_ALERT_STATE_KEY)
  if (object === null) return { stored: INITIAL_STATE, isMalformed: false }
  const text = await new Response(object.body).text()
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    json = undefined
  }
  const parsed = healthAlertStateSchema.safeParse(json)
  if (parsed.success) return { stored: parsed.data, isMalformed: false }
  // A corrupt state object must not silence alerting for good: say so, start
  // counting again, and replace the object on this run.
  console.error('health alert: stored state is malformed; starting a new count')
  return { stored: INITIAL_STATE, isMalformed: true }
}

async function writeState(objects: ObjectStore, state: HealthAlertState): Promise<void> {
  const bytes = await Response.json(state).arrayBuffer()
  await objects.put(HEALTH_ALERT_STATE_KEY, bytes, 'application/json')
}

function noticeEmail(
  notice: NonNullable<HealthAlertNotice>,
  recipient: string,
  appUrl: string,
): EmailMessage {
  const consoleUrl = new URL(HEALTH_ALERT_CONSOLE_PATH, appUrl).href
  return notice.kind === 'alert'
    ? healthAlertEmail(recipient, notice.failures, new Date(notice.since), consoleUrl)
    : healthRecoveredEmail(recipient, notice.failures, consoleUrl)
}

/** What the alert needs from the service container. */
export interface HealthAlertDependencies {
  objects: ObjectStore
  users: UserStore
  email: EmailSender
  appUrl: string
}

/**
 * Updates the alert state for one health-check result and sends the email it
 * calls for. Never throws: every failure is logged with a sanitized
 * diagnostic, and a state that cannot be read or saved sends nothing.
 */
export async function processHealthAlert(
  deps: HealthAlertDependencies,
  isHealthy: boolean,
  now: number = Date.now(),
): Promise<void> {
  let read: Awaited<ReturnType<typeof readState>>
  try {
    read = await readState(deps.objects)
  } catch (error) {
    console.error(
      'health alert: could not read state',
      authenticationDiagnostic('Health alert state read failed', [error]),
    )
    return
  }
  let ownerEmail: string | null = null
  if (isHealthy) {
    try {
      ownerEmail = await deps.users.findSiteOwnerEmail()
    } catch (error) {
      console.error(
        'health alert: could not read the owner address',
        authenticationDiagnostic('Health alert owner lookup failed', [error]),
      )
    }
  }
  const { state, notice } = nextHealthAlertState(read.stored, { isHealthy, now, ownerEmail })
  if (read.isMalformed || !isSameState(read.stored, state)) {
    try {
      await writeState(deps.objects, state)
    } catch (error) {
      console.error(
        'health alert: could not save state; no email sent',
        authenticationDiagnostic('Health alert state write failed', [error]),
      )
      return
    }
  }
  if (notice === null || state.recipient === null) return
  try {
    await deps.email.send(noticeEmail(notice, state.recipient, deps.appUrl))
  } catch (error) {
    console.error(
      'health alert: could not send email',
      authenticationDiagnostic('Health alert email failed', [error]),
    )
  }
}
