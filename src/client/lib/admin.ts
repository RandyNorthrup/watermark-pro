/**
 * Platform administration data: Better Auth's admin plugin for users, and
 * the Worker's admin routes for organizations and the global audit trail.
 */
import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'

import {
  adminClientErrorListSchema,
  adminHealthListSchema,
  adminOrganizationListSchema,
  auditListResponseSchema,
} from '../../shared/api'
import { siteRoleSchema, type AssignableSiteRole } from '../../shared/site-roles'
import { ApiRequestError, fetchJson } from './api'
import { loadAuthClient } from './load-auth-client'

export const ADMIN_USER_PAGE_SIZE = 50

export const adminUserSchema = z.lazy(() =>
  z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    emailVerified: z.boolean(),
    role: siteRoleSchema,
    banned: z.boolean().nullish(),
    banReason: z.string().nullish(),
    createdAt: z.coerce.date(),
  }),
)

export type AdminUser = z.infer<typeof adminUserSchema>

const userListSchema = z.object({ users: z.array(adminUserSchema), total: z.number() })

export const ADMIN_QUERY_KEY = ['admin'] as const

interface AdminResult<T> {
  data: T | null
  error: {
    message?: string | undefined
    status?: number | undefined
    code?: string | undefined
  } | null
}

/** Better Auth client calls return `{ data, error }`; turn `error` into the app's request error. */
function unwrap<T>(path: string, result: AdminResult<T>): T | null {
  if (result.error !== null) {
    throw new ApiRequestError(
      path,
      result.error.status ?? 0,
      result.error.message,
      result.error.code ?? null,
    )
  }
  return result.data
}

export function adminUsersQueryOptions(search: string) {
  return queryOptions({
    queryKey: [...ADMIN_QUERY_KEY, 'users', search],
    queryFn: async () => {
      const authClient = await loadAuthClient()
      const data = unwrap(
        '/api/auth/admin/list-users',
        await authClient.admin.listUsers({
          query: {
            limit: ADMIN_USER_PAGE_SIZE,
            sortBy: 'createdAt',
            sortDirection: 'desc',
            ...(search !== '' && {
              searchValue: search,
              searchField: 'email',
              searchOperator: 'contains',
            }),
          },
        }),
      )
      return userListSchema.parse(data)
    },
  })
}

export const adminOrganizationsQueryOptions = queryOptions({
  queryKey: [...ADMIN_QUERY_KEY, 'organizations'],
  queryFn: async () => {
    const response = await fetchJson('/api/admin/organizations', adminOrganizationListSchema)
    return response.organizations
  },
})

export const adminAuditQueryOptions = queryOptions({
  queryKey: [...ADMIN_QUERY_KEY, 'audit'],
  queryFn: async () => {
    const response = await fetchJson('/api/admin/audit', auditListResponseSchema)
    return response.entries
  },
})

export const adminClientErrorsQueryOptions = queryOptions({
  queryKey: [...ADMIN_QUERY_KEY, 'client-errors'],
  queryFn: async () => {
    const response = await fetchJson('/api/admin/client-errors', adminClientErrorListSchema)
    return response.errors
  },
})

export const adminHealthQueryOptions = queryOptions({
  queryKey: [...ADMIN_QUERY_KEY, 'health'],
  queryFn: async () => {
    const response = await fetchJson('/api/admin/health', adminHealthListSchema)
    return response.checks
  },
})

export async function banUser(userId: string, reason: string): Promise<void> {
  const authClient = await loadAuthClient()
  unwrap('/api/auth/admin/ban-user', await authClient.admin.banUser({ userId, banReason: reason }))
}

export async function unbanUser(userId: string): Promise<void> {
  const authClient = await loadAuthClient()
  unwrap('/api/auth/admin/unban-user', await authClient.admin.unbanUser({ userId }))
}

/** Site ownership is never an assignable role. The server also protects the owner target. */
export async function setUserRole(userId: string, role: AssignableSiteRole): Promise<void> {
  const authClient = await loadAuthClient()
  unwrap('/api/auth/admin/set-role', await authClient.admin.setRole({ userId, role }))
}

export async function revokeUserSessions(userId: string): Promise<void> {
  const authClient = await loadAuthClient()
  unwrap(
    '/api/auth/admin/revoke-user-sessions',
    await authClient.admin.revokeUserSessions({ userId }),
  )
}
