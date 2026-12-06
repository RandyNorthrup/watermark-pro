import { createMiddleware } from 'hono/factory'

import type { AppContext } from '../app-context'
import { apiErrors } from '../errors'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])
const PUBLIC_API_V1_PREFIX = '/api/v1/'

/**
 * Cross-site request forgery guard for the cookie-authenticated SPA API.
 * Every state-changing SPA request must carry an `Origin` header equal to the
 * configured app origin.
 *
 * `/api/v1/*` is strictly Bearer-authenticated (cookies are ignored), so
 * non-browser CLI/MCP clients without an `Origin` header are permitted there
 * while any browser cross-origin or `Sec-Fetch-Site: cross-site` request is
 * still refused with 403.
 */
export const requireSameOrigin = createMiddleware<AppContext>(async (c, next) => {
  if (SAFE_METHODS.has(c.req.method)) {
    await next()
    return
  }
  const origin = c.req.header('origin')
  const expected = new URL(c.get('services').config.APP_URL).origin
  if (c.req.path.startsWith(PUBLIC_API_V1_PREFIX)) {
    if (
      (origin !== undefined && origin !== expected) ||
      c.req.header('sec-fetch-site') === 'cross-site'
    ) {
      throw apiErrors.forbidden()
    }
    await next()
    return
  }
  if (origin !== expected) {
    throw apiErrors.forbidden()
  }
  await next()
})
