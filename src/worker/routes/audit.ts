import { Hono, type Context } from 'hono'

import { accountIdSchema } from '../../shared/account-identity'
import {
  AUDIT_POLICY,
  auditExportFileName,
  auditExportRequestSchema,
  auditListQuerySchema,
  auditPageSchema,
  type AuditFilters,
} from '../../shared/audit'
import { AUDIT_PAGE_SIZE, HTTP_STATUS } from '../../shared/constants'
import type { AppContext } from '../app-context'
import { decodeAuditCursor, encodeAuditCursor, type AuditQuery } from '../audit'
import { auditExportStream } from '../audit-export'
import { auditToDto } from '../dto'
import { apiErrors } from '../errors'
import { requirePermission } from '../middleware/permission'
import { requireSession } from '../middleware/session'
import { readJsonBody } from '../request-body'

function workspaceId(c: Context<AppContext>): string {
  const parsed = accountIdSchema.safeParse(c.req.param('orgId'))
  if (!parsed.success) throw apiErrors.validation('Invalid workspace ID')
  return parsed.data
}

/** Validated filters as store bounds; an absent filter adds no condition. */
function filterBounds(filters: AuditFilters): Omit<AuditQuery, 'limit' | 'after'> {
  return {
    action: filters.action,
    from: filters.from === undefined ? undefined : new Date(filters.from),
    before: filters.before === undefined ? undefined : new Date(filters.before),
  }
}

/**
 * A workspace's audit trail; reading and exporting both require `audit:read`
 * (owners and legacy admins). Exporting is a POST: it appends its own
 * `audit_log.exported` row, and it hands over the whole history in one request,
 * so it also requires recent credential proof (see recent-authentication.ts).
 */
export const auditRoutes = new Hono<AppContext>()
  .get('/orgs/:orgId/audit', requireSession, requirePermission({ audit: ['read'] }), async (c) => {
    const organizationId = workspaceId(c)
    const parsed = auditListQuerySchema.safeParse(c.req.query())
    if (!parsed.success) throw apiErrors.validation(parsed.error.issues)
    const { cursor, ...filters } = parsed.data
    const after = cursor === undefined ? undefined : decodeAuditCursor(cursor)
    if (after === null) throw apiErrors.validation({ cursor: 'invalid' })
    const page = await c.get('services').audit.listForOrganization(organizationId, {
      ...filterBounds(filters),
      after,
      limit: AUDIT_PAGE_SIZE,
    })
    return c.json(
      auditPageSchema.parse({
        entries: page.records.map((record) => auditToDto(record)),
        nextCursor: page.next === null ? null : encodeAuditCursor(page.next),
      }),
      HTTP_STATUS.ok,
    )
  })
  .post(
    '/orgs/:orgId/audit/export',
    requireSession,
    requirePermission({ audit: ['read'] }),
    async (c) => {
      const organizationId = workspaceId(c)
      const parsed = auditExportRequestSchema.safeParse(
        await readJsonBody(c.req.raw, AUDIT_POLICY.exportRequestBytes),
      )
      if (!parsed.success) throw apiErrors.validation(parsed.error.issues)
      const { format, ...filters } = parsed.data
      const { audit } = c.get('services')
      const session = c.get('session')
      const exportedAt = new Date()
      // Recorded before the first byte: an export that cannot be audited does not start.
      await audit.append({
        organizationId,
        actorUserId: session.user.id,
        actorName: session.user.name,
        action: AUDIT_POLICY.exportAction,
        targetType: AUDIT_POLICY.exportTargetType,
        targetId: organizationId,
        metadata: { format, ...filters },
      })
      const requestId = c.get('requestId')
      const bounds = filterBounds(filters)
      const body = auditExportStream({
        format,
        organizationId,
        exportedAt,
        filters,
        load: async (after) => {
          try {
            return await audit.listForOrganization(organizationId, {
              ...bounds,
              after,
              limit: AUDIT_POLICY.exportBatchSize,
            })
          } catch (error) {
            // The headers are already sent; the error aborts the body. Log no row data.
            console.error('Audit export failed', requestId)
            throw error
          }
        },
      })
      return new Response(body, {
        status: HTTP_STATUS.ok,
        headers: {
          'content-type': AUDIT_POLICY.mediaTypes[format],
          'content-disposition': `attachment; filename="${auditExportFileName(format, exportedAt)}"`,
        },
      })
    },
  )
