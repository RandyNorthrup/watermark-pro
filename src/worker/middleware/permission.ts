import type { Context } from 'hono'
import { createMiddleware } from 'hono/factory'

import type { PermissionRequest } from '../../shared/permissions'
import type { AppContext } from '../app-context'
import { apiErrors } from '../errors'

/** Resolves an organization permission against Better Auth without leaking membership state. */
export async function hasOrganizationPermission(
  c: Context<AppContext>,
  organizationId: string,
  permissions: PermissionRequest,
): Promise<boolean> {
  const { auth } = c.get('services')
  try {
    const result = await auth.api.hasPermission({
      headers: c.req.raw.headers,
      body: { organizationId, permissions: toRecord(permissions) },
    })
    return result.success
  } catch {
    // Better Auth throws for non-members and expired sessions; both are denied here.
    return false
  }
}

/**
 * Enforces an organization permission for the organization named by the
 * `orgId` route parameter. Must run after `requireSession`. Membership and
 * role are resolved by Better Auth from the database on every call; a user
 * who is not a member of the organization gets the same 403 as one with an
 * insufficient role, so the response does not reveal organization existence.
 */
export function requirePermission(permissions: PermissionRequest) {
  return createMiddleware<AppContext>(async (c, next) => {
    const organizationId = c.req.param('orgId')
    if (organizationId === undefined || organizationId === '') {
      throw apiErrors.notFound()
    }
    if (!(await hasOrganizationPermission(c, organizationId, permissions))) {
      throw apiErrors.forbidden()
    }
    await next()
  })
}

function toRecord(permissions: PermissionRequest): Record<string, string[]> {
  const record: Record<string, string[]> = {}
  for (const [resource, actions] of Object.entries(permissions)) {
    record[resource] = [...actions]
  }
  return record
}
