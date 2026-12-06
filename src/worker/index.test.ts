import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiErrorSchema, healthResponseSchema } from '../shared/api'
import {
  API_ERROR_CODE,
  HEALTH_ALERT_FAILURE_THRESHOLD,
  HEALTH_PATH,
  HTTP_STATUS,
} from '../shared/constants'
import handler, { createApp, runHealthCheck } from './index'
import * as serviceContainer from './services'
import { createTestEnv, createTestHarness, TEST_APP_URL } from './test-support/test-app'

afterEach(() => {
  vi.restoreAllMocks()
})

/** A no-op execution context for calling the default handler's fetch directly. */
const testExecutionContext = {
  waitUntil() {
    // nothing to await in these tests
  },
  passThroughOnException() {
    // never pass through in these tests
  },
} as unknown as ExecutionContext

function silenceConsoleError() {
  return vi.spyOn(console, 'error').mockImplementation(() => {
    // Keep expected error logs out of the test output.
  })
}

function createScheduledInvocation() {
  const pending: Promise<unknown>[] = []
  const ctx = {
    waitUntil(promise: Promise<unknown>) {
      pending.push(promise)
    },
    passThroughOnException() {
      // no-op in tests
    },
    props: {},
  } as unknown as ExecutionContext
  const controller = {
    scheduledTime: Date.now(),
    cron: '*/5 * * * *',
    noRetry() {
      // no-op in tests
    },
  } as unknown as ScheduledController
  return { pending, ctx, controller }
}

describe('GET /api/health', () => {
  it('returns ok with the validated environment', async () => {
    const { app, env } = createTestHarness()
    const response = await app.request(HEALTH_PATH, {}, env)

    expect(response.status).toBe(HTTP_STATUS.ok)
    expect(healthResponseSchema.parse(await response.json())).toEqual({
      status: 'ok',
      environment: 'test',
    })
  })

  it('generates a trusted request id even when the caller supplies private data', async () => {
    const { app, env } = createTestHarness()

    const passedThrough = await app.request(
      HEALTH_PATH,
      { headers: { 'x-request-id': '/api/cloud/google/callback?code=CODE_CANARY' } },
      env,
    )
    expect(passedThrough.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/)
    expect(passedThrough.headers.get('x-request-id')).not.toContain('CANARY')

    const generated = await app.request(HEALTH_PATH, {}, env)
    expect(generated.headers.get('x-request-id')).toMatch(/[0-9a-f-]{36}/)
    expect(generated.headers.get('x-request-id')).not.toBe(
      passedThrough.headers.get('x-request-id'),
    )
  })

  it('sets hardened security headers on every response', async () => {
    const { app, env } = createTestHarness()
    const response = await app.request(HEALTH_PATH, {}, env)

    expect(response.headers.get('content-security-policy')).toContain("default-src 'none'")
    expect(response.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
    expect(response.headers.get('strict-transport-security')).toMatch(
      /^max-age=\d+; includeSubDomains$/,
    )
    expect(response.headers.get('referrer-policy')).toBe('strict-origin')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('x-frame-options')).toBe('DENY')
    expect(response.headers.get('cross-origin-opener-policy')).toBe('same-origin')
    expect(response.headers.get('permissions-policy')).toContain('camera=()')
  })
})

describe('default worker handler', () => {
  it('serves the prerendered landing for GET / ahead of the API app', async () => {
    const env = createTestEnv({
      // A fake ASSETS binding standing in for the prerendered landing store.
      ASSETS: {
        fetch: () =>
          Promise.resolve(
            new Response('<!doctype html><html lang="es"></html>', {
              status: HTTP_STATUS.ok,
              headers: { 'content-type': 'text/html' },
            }),
          ),
      } as unknown as Env['ASSETS'],
    })
    const response = await handler.fetch(new Request(`${TEST_APP_URL}/`), env, testExecutionContext)
    expect(response.status).toBe(HTTP_STATUS.ok)
    expect(response.headers.get('content-type')).toContain('text/html')
    expect(await response.text()).toContain('lang="es"')
  })

  it('passes non-root requests through to the API app', async () => {
    const response = await handler.fetch(
      new Request(`${TEST_APP_URL}${HEALTH_PATH}`),
      createTestEnv(),
      testExecutionContext,
    )
    expect(response.status).toBe(HTTP_STATUS.ok)
    expect(healthResponseSchema.parse(await response.json())).toEqual({
      status: 'ok',
      environment: 'test',
    })
  })

  it('awaits both the health record and durable abandoned-upload cleanup on the cron trigger', async () => {
    const harness = createTestHarness()
    harness.plans.seed({
      organizationId: 'cron-workspace',
      kind: 'shared',
      basePlan: 'free',
      baseMemberLimit: 1,
      retainedMemberLimit: 1,
      paidPlan: null,
      paidThrough: null,
      paidAccessSuspended: false,
      revision: 0,
    })
    vi.spyOn(serviceContainer, 'getServices').mockReturnValue(harness.services)
    const key = 'org/cron-workspace/abandoned-upload'
    await harness.objects.put(key, new Uint8Array([1]).buffer, 'image/png')
    expect(
      await harness.services.uploads.reserve({
        id: 'cron-lease',
        organizationId: 'cron-workspace',
        uploadId: 'cron-upload',
        kind: 'logo',
        userId: 'cron-user',
        fingerprint: 'cron-fingerprint',
        keys: [key],
        bytes: 1,
        expiresAt: new Date(0),
      }),
    ).toBe('reserved')
    const { pending, ctx, controller } = createScheduledInvocation()
    const purgeSpy = vi.spyOn(harness.services.users, 'purgeExpiredSessions')
    handler.scheduled(controller, harness.env, ctx)
    expect(pending).toHaveLength(3)
    await Promise.all(pending)
    expect(purgeSpy).toHaveBeenCalledOnce()
    expect(await harness.services.observability.listHealthChecks()).toMatchObject([
      { ok: true, detail: null },
    ])
    expect(harness.objects.keys()).toEqual([])
    expect(await harness.services.uploads.cleanupCandidates('cron-workspace')).toEqual([])
    expect(await harness.services.uploads.usage('cron-workspace')).toEqual({ count: 0, bytes: 0 })
  })

  it('logs expired-session cleanup failures safely without leaking underlying errors', async () => {
    const harness = createTestHarness()
    vi.spyOn(serviceContainer, 'getServices').mockReturnValue(harness.services)
    const logger = silenceConsoleError()
    vi.spyOn(harness.services.users, 'purgeExpiredSessions').mockRejectedValueOnce(
      new Error('PRIVATE_SESSION_CANARY'),
    )
    const { pending, ctx, controller } = createScheduledInvocation()
    handler.scheduled(controller, harness.env, ctx)
    await Promise.all(pending)
    expect(logger).toHaveBeenCalledWith(
      'session cleanup failed',
      expect.objectContaining({ message: 'Expired session cleanup failed' }),
    )
    expect(JSON.stringify(logger.mock.calls)).not.toContain('PRIVATE_SESSION_CANARY')
  })

  it('records a failed health probe and reports a failed health write without leaking the underlying error', async () => {
    const harness = createTestHarness()
    vi.spyOn(serviceContainer, 'getServices').mockReturnValue(harness.services)
    const logger = silenceConsoleError()
    vi.spyOn(harness.services.observability, 'listHealthChecks').mockRejectedValueOnce(
      new Error('PRIVATE_DATABASE_CANARY'),
    )
    await runHealthCheck(harness.env)
    const rows = await harness.services.observability.listHealthChecks()
    expect(rows).toMatchObject([{ ok: false }])
    expect(rows[0]?.detail).toContain('Database health check failed')
    expect(rows[0]?.detail).not.toContain('PRIVATE_DATABASE_CANARY')
    vi.spyOn(harness.services.observability, 'recordHealthCheck').mockRejectedValueOnce(
      new Error('PRIVATE_WRITE_CANARY'),
    )
    await runHealthCheck(harness.env)
    expect(logger).toHaveBeenCalledWith(
      'health check: could not record the result',
      expect.objectContaining({ message: 'Health record failed' }),
    )
    expect(JSON.stringify(logger.mock.calls)).not.toContain('PRIVATE_WRITE_CANARY')
  })

  it('emails the site owner through the configured sender after repeated failed probes', async () => {
    const harness = createTestHarness()
    vi.spyOn(serviceContainer, 'getServices').mockReturnValue(harness.services)
    silenceConsoleError()
    vi.spyOn(console, 'info').mockImplementation(() => {
      // The console sender logs each message; the mailbox is the assertion.
    })
    vi.spyOn(harness.services.users, 'findSiteOwnerEmail').mockResolvedValue('owner@cron.test')
    await runHealthCheck(harness.env)
    vi.spyOn(harness.services.observability, 'listHealthChecks').mockRejectedValue(
      new Error('PRIVATE_DATABASE_CANARY'),
    )
    for (let run = 0; run < HEALTH_ALERT_FAILURE_THRESHOLD; run += 1) {
      await runHealthCheck(harness.env)
    }
    expect(harness.mailbox.messages()).toMatchObject([
      { to: 'owner@cron.test', subject: 'Lumafoil health check failing' },
    ])
    expect(JSON.stringify(harness.mailbox.messages())).not.toContain('PRIVATE_DATABASE_CANARY')
  })
})

describe('error handling', () => {
  it('returns a JSON 404 for unknown API routes', async () => {
    const { app, env } = createTestHarness()
    const response = await app.request('/api/does-not-exist', {}, env)

    expect(response.status).toBe(HTTP_STATUS.notFound)
    expect(apiErrorSchema.parse(await response.json())).toEqual({ error: API_ERROR_CODE.notFound })
  })

  it('fails closed with a 500 when the environment is invalid', async () => {
    const consoleError = silenceConsoleError()
    const invalidEnv = createTestEnv({ APP_ENV: 'not-a-real-environment' })

    const response = await createApp().request(HEALTH_PATH, {}, invalidEnv)

    expect(response.status).toBe(HTTP_STATUS.internalServerError)
    expect(apiErrorSchema.parse(await response.json())).toEqual({
      error: API_ERROR_CODE.invalidConfiguration,
    })
    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('APP_ENV'))
    consoleError.mockRestore()
  })

  it('rejects cross-origin form posts (CSRF baseline)', async () => {
    const { app, env } = createTestHarness()
    const response = await app.request(
      HEALTH_PATH,
      {
        method: 'POST',
        headers: {
          origin: 'https://evil.example',
          'content-type': 'application/x-www-form-urlencoded',
        },
      },
      env,
    )

    expect(response.status).toBe(HTTP_STATUS.forbidden)
  })

  it('rejects state-changing JSON requests from another origin or with no origin at all', async () => {
    const { app, env } = createTestHarness()
    const statusWith = async (headers: Record<string, string>) => {
      const response = await app.request(
        HEALTH_PATH,
        { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: '{}' },
        env,
      )
      return response.status
    }
    expect(await statusWith({ origin: 'https://evil.example' })).toBe(HTTP_STATUS.forbidden)
    expect(await statusWith({})).toBe(HTTP_STATUS.forbidden)
    // The app's own origin passes the guard; the health route then answers as usual.
    expect(await statusWith({ origin: TEST_APP_URL })).not.toBe(HTTP_STATUS.forbidden)
  })

  it('converts unexpected exceptions into a JSON 500 without leaking details', async () => {
    const consoleError = silenceConsoleError()
    const { services, env } = createTestHarness()
    const app = createApp({ resolveServices: () => services })
    app.get('/api/boom', () => {
      throw new Error('secret internal detail')
    })

    const response = await app.request('/api/boom', {}, env)

    expect(response.status).toBe(HTTP_STATUS.internalServerError)
    expect(apiErrorSchema.parse(await response.clone().json())).toEqual({
      error: API_ERROR_CODE.internalError,
    })
    expect(await response.text()).not.toContain('secret internal detail')
    expect(consoleError).toHaveBeenCalled()
    consoleError.mockRestore()
  })
})
