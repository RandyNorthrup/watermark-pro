/**
 * Cloudflare Worker entry.
 *
 * Serves the JSON API under `/api`. Static assets and the SPA fallback are
 * handled by Workers Static Assets before this code runs (see
 * `assets.run_worker_first` in wrangler.jsonc), so every request that reaches
 * here is an API request.
 */
import { Hono } from 'hono'
import { csrf } from 'hono/csrf'
import { HTTPException } from 'hono/http-exception'
import { routePath } from 'hono/route'
import { secureHeaders } from 'hono/secure-headers'

import type { ApiError, HealthResponse } from '../shared/api'
import { API_ERROR_CODE, HEALTH_PATH, HSTS_MAX_AGE_SECONDS, HTTP_STATUS } from '../shared/constants'
import type { AppContext } from './app-context'
import { authenticationDiagnostic } from './auth/logger'
import { isWorkspaceCreationQuotaFailure } from './auth/workspace-creation'
import { EnvValidationError } from './env'
import { apiErrors } from './errors'
import { processHealthAlert } from './health-alert'
import { limitApiRequestBody } from './middleware/body-limit'
import { requireSameOrigin } from './middleware/same-origin'
import { accountExportRoutes } from './routes/account-export'
import { accountRoutes } from './routes/accounts'
import { adminRoutes } from './routes/admin'
import { apiTokenRoutes } from './routes/api-tokens'
import { auditRoutes } from './routes/audit'
import { clientErrorRoutes } from './routes/client-errors'
import { cloudConnectionRoutes } from './routes/cloud-connections'
import { devRoutes } from './routes/dev'
import { folderRoutes } from './routes/folders'
import { guidanceRoutes } from './routes/guidance'
import { importRoutes } from './routes/imports'
import { serveLanding } from './routes/landing'
import { libraryRoutes } from './routes/library'
import { meRoutes } from './routes/me'
import { photoRoutes } from './routes/photos'
import { recentWorkRoutes } from './routes/recent-work'
import { referralRoutes } from './routes/referrals'
import { shareRoutes } from './routes/shares'
import { v1Routes } from './routes/v1'
import { workspaceAccessRoutes } from './routes/workspace-access'
import { workspaceCapacityRoutes } from './routes/workspace-capacity'
import { workspaceSignInPolicyRoutes } from './routes/workspace-sign-in-policy'
import { getServices, type Services } from './services'
import { cleanupUploads } from './upload-lifecycle'

export interface CreateAppOptions {
  /** Resolves the service container for a request env. Tests inject fakes here. */
  resolveServices?: (env: Env) => Services
}

/**
 * Builds the Hono application. Exported as a factory so tests can construct
 * isolated instances; the module's default export is the production instance.
 */
export function createApp(options: CreateAppOptions = {}): Hono<AppContext> {
  const resolveServices = options.resolveServices ?? getServices
  const app = new Hono<AppContext>()

  // Generate correlation ids at the trusted boundary. Caller-supplied values
  // can contain credentials or content and must never enter logs or diagnostics.
  // Return the generated id so support can correlate a response with its log.
  app.use(async (c, next) => {
    const requestId = crypto.randomUUID()
    c.set('requestId', requestId)
    c.header('x-request-id', requestId)
    await next()
  })

  // This wrapper unwinds after secureHeaders, which otherwise replaces custom
  // Response headers. Authorization callbacks must never supply a referrer.
  app.use(async (c, next) => {
    await next()
    if (routePath(c) === '/api/cloud/:provider/callback') c.header('Referrer-Policy', 'no-referrer')
  })

  app.use(
    secureHeaders({
      // API responses never render HTML, so the policy can be fully locked
      // down. The SPA's own policy lives in public/_headers because the asset
      // store serves those responses without invoking this Worker.
      contentSecurityPolicy: {
        defaultSrc: ["'none'"],
        scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
      },
      strictTransportSecurity: `max-age=${String(HSTS_MAX_AGE_SECONDS)}; includeSubDomains`,
      // Matches public/_headers. Hono's default is SAMEORIGIN, which drifted
      // from the static policy; frame-ancestors 'none' already forbids framing.
      xFrameOptions: 'DENY',
      // Hono's default `same-origin` stays deliberately stricter than the
      // static `same-origin-allow-popups`: only SPA pages open OAuth and
      // picker popups, and a JSON response never does.
      referrerPolicy: 'strict-origin',
      permissionsPolicy: {
        camera: [],
        microphone: [],
        geolocation: [],
      },
    }),
  )

  // Rejects state-changing cookie requests whose Origin header does not match
  // the request host. `/api/v1/*` is strictly Bearer-authenticated (cookies are
  // never read) so non-browser multipart/form-data API uploads are allowed
  // there while `requireSameOrigin` and `requireApiToken` still reject foreign
  // `Origin` and `Sec-Fetch-Site: cross-site`.
  const cookieCsrf = csrf()
  app.use(async (c, next) => {
    if (c.req.path.startsWith('/api/v1/')) {
      await next()
      return
    }
    await cookieCsrf(c, next)
  })

  app.use(async (c, next) => {
    c.set('services', resolveServices(c.env))
    await next()
  })

  app.use(requireSameOrigin)
  app.use('/api/*', async (c, next) => {
    await next()
    // Set this after external auth Responses are returned; a pre-set context
    // header can be replaced by Better Auth's response headers.
    const hasPrivatePolicy = c.res.headers.get('Cache-Control')?.includes('private') === true
    c.header('Cache-Control', hasPrivatePolicy ? 'private, no-store' : 'no-store')
  })
  app.use('/api/*', limitApiRequestBody)

  app.get(HEALTH_PATH, (c) => {
    const body: HealthResponse = {
      status: 'ok',
      environment: c.get('services').config.APP_ENV,
    }
    return c.json(body, HTTP_STATUS.ok)
  })

  app.on(['GET', 'POST'], '/api/auth/*', async (c) => {
    // Global Clear-Site-Data could erase a newer account's queued edits when
    // an older logout response arrives late. Client cleanup is account-scoped.
    return await c.get('services').auth.handler(c.req.raw)
  })

  app.route('/api', referralRoutes)
  app.route('/api', workspaceAccessRoutes)
  app.route('/api', workspaceCapacityRoutes)
  app.route('/api', workspaceSignInPolicyRoutes)
  app.route('/api', cloudConnectionRoutes)
  app.route('/api', folderRoutes)
  app.route('/api', guidanceRoutes)
  app.route('/api', recentWorkRoutes)
  app.route('/api', accountRoutes)
  app.route('/api', apiTokenRoutes)
  app.route('/api', auditRoutes)
  app.route('/api', v1Routes)
  app.route('/api', clientErrorRoutes)
  app.route('/api', libraryRoutes)
  app.route('/api', importRoutes)
  app.route('/api', meRoutes)
  app.route('/api', accountExportRoutes)
  app.route('/api', photoRoutes)
  app.route('/api', shareRoutes)
  app.route('/api', adminRoutes)
  app.route('/api', devRoutes)

  app.notFound((c) => {
    const body: ApiError = { error: API_ERROR_CODE.notFound }
    return c.json(body, HTTP_STATUS.notFound)
  })

  app.onError((error, c) => {
    // Deliberate HTTP errors raised by middleware (CSRF 403, auth 401/403,
    // validation 400) already carry the right status and body.
    if (error instanceof HTTPException) {
      return error.getResponse()
    }
    if (isWorkspaceCreationQuotaFailure(error)) return apiErrors.conflict().getResponse()
    if (error instanceof EnvValidationError) {
      console.error(error.message)
      const body: ApiError = { error: API_ERROR_CODE.invalidConfiguration }
      return c.json(body, HTTP_STATUS.internalServerError)
    }
    console.error(
      'Unhandled error while serving',
      c.get('requestId'),
      c.req.method,
      routePath(c),
      authenticationDiagnostic('Request failed', [error]),
    )
    const body: ApiError = { error: API_ERROR_CODE.internalError }
    return c.json(body, HTTP_STATUS.internalServerError)
  })

  return app
}

const app = createApp()

/**
 * Scheduled health check (M19 observability, wrangler `triggers.crons`). Confirms
 * the database is reachable with one D1 read, times it, and records the outcome
 * so the admin console can show recent uptime without any dashboard. Repeated
 * failures email the site owner (`health-alert.ts`). Never throws: a failure is
 * recorded and logged, not propagated. Exported so the Workers test can await
 * it directly (the cron wrapper only schedules it).
 */
export async function runHealthCheck(env: Env): Promise<void> {
  const services = getServices(env)
  const started = Date.now()
  let isHealthy = true
  let detail: string | null = null
  try {
    await services.observability.listHealthChecks()
  } catch (error) {
    isHealthy = false
    detail = JSON.stringify(authenticationDiagnostic('Database health check failed', [error]))
  }
  const durationMs = Date.now() - started
  try {
    await services.observability.recordHealthCheck({ ok: isHealthy, detail, durationMs })
  } catch (error) {
    console.error(
      'health check: could not record the result',
      authenticationDiagnostic('Health record failed', [error]),
    )
  }
  if (!isHealthy) {
    console.error('health check failed', detail)
  }
  await processHealthAlert(
    {
      objects: services.objects,
      users: services.users,
      email: services.email,
      appUrl: services.config.APP_URL,
    },
    isHealthy,
  )
}

async function cleanupExpiredSessions(services: Services): Promise<void> {
  try {
    await services.users.purgeExpiredSessions(new Date())
  } catch (error) {
    console.error(
      'session cleanup failed',
      authenticationDiagnostic('Expired session cleanup failed', [error]),
    )
  }
}

/**
 * The Worker serves the front door (GET /) as a prerendered, per-locale static
 * landing before the API app runs (src/worker/routes/landing.ts). Everything
 * else — the JSON API — is the Hono app. `run_worker_first` in wrangler.jsonc
 * routes `/api/*` and `/` here; all other paths are served from the asset store
 * without invoking this Worker. The cron trigger runs the health check, upload
 * lease cleanup, and expired-session purge.
 */
export default {
  async fetch(request, env, ctx) {
    const landing = await serveLanding(request, env)
    return landing ?? (await app.fetch(request, env, ctx))
  },
  scheduled(_event, env, ctx) {
    const services = getServices(env)
    ctx.waitUntil(runHealthCheck(env))
    ctx.waitUntil(cleanupUploads(services))
    ctx.waitUntil(cleanupExpiredSessions(services))
  },
} satisfies ExportedHandler<Env>
