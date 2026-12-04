/**
 * Workspace audit history: paging, filters and export, shared by the Worker
 * and the audit page. The row shape itself (`auditEntrySchema`) stays in the
 * lean `api-core` leaf because the admin console and boot path use it too.
 */
import { z } from 'zod'

import { auditEntrySchema } from './api-core'
import { MAX_CURSOR_LENGTH } from './constants'

export const AUDIT_EXPORT_FORMATS = ['csv', 'json'] as const
export type AuditExportFormat = (typeof AUDIT_EXPORT_FORMATS)[number]

export const AUDIT_POLICY = {
  /**
   * Rows read from D1 per export batch. The export streams batch by batch, so
   * Worker memory stays bounded by this, not by the length of the history.
   */
  exportBatchSize: 500,
  exportRequestBytes: 1024,
  actionFilterMaxLength: 64,
  /** Named after the target type, like `workspace_access.added`. */
  exportAction: 'audit_log.exported',
  exportTargetType: 'audit_log',
  exportFilePrefix: 'lumafoil-audit-log',
  mediaTypes: {
    csv: 'text/csv; charset=utf-8',
    json: 'application/json; charset=utf-8',
  },
  /** CSV column order; the JSON entries use the same field names. */
  csvColumns: [
    'createdAt',
    'id',
    'action',
    'actorUserId',
    'actorName',
    'targetType',
    'targetId',
    'metadata',
  ],
} as const

/** Action names are dotted lowercase identifiers (`photo.uploaded`, `workspace_access.added`). */
const AUDIT_ACTION_PREFIX = /^[a-z0-9_.-]+$/

function filterShape() {
  return {
    /** Keep entries whose action starts with this text. */
    action: z
      .string()
      .trim()
      .toLowerCase()
      .min(1)
      .max(AUDIT_POLICY.actionFilterMaxLength)
      .regex(AUDIT_ACTION_PREFIX)
      .optional(),
    /** Inclusive lower bound on the entry time. */
    from: z.iso.datetime().optional(),
    /** Exclusive upper bound on the entry time. */
    before: z.iso.datetime().optional(),
  }
}

function isOrderedRange(value: {
  from?: string | undefined
  before?: string | undefined
}): boolean {
  return (
    value.from === undefined ||
    value.before === undefined ||
    Date.parse(value.from) < Date.parse(value.before)
  )
}

const RANGE_ERROR = { path: ['before'], message: 'must be later than from' }

/** Filters the page and the export share. */
export const auditFilterSchema = z.lazy(() =>
  z.object(filterShape()).refine(isOrderedRange, RANGE_ERROR),
)
export type AuditFilters = z.infer<typeof auditFilterSchema>

/** Query string of the workspace audit list; the cursor is opaque to the client. */
export const auditListQuerySchema = z.lazy(() =>
  z
    .object({ ...filterShape(), cursor: z.string().min(1).max(MAX_CURSOR_LENGTH).optional() })
    .refine(isOrderedRange, RANGE_ERROR),
)

/** Body of an export request: the same filters plus the file format. */
export const auditExportRequestSchema = z.lazy(() =>
  z
    .object({ ...filterShape(), format: z.enum(AUDIT_EXPORT_FORMATS) })
    .strict()
    .refine(isOrderedRange, RANGE_ERROR),
)

/** One page of the workspace audit list, newest first; `nextCursor` is null on the last page. */
export const auditPageSchema = z.lazy(() =>
  z.object({
    entries: z.array(auditEntrySchema),
    nextCursor: z.string().min(1).max(MAX_CURSOR_LENGTH).nullable(),
  }),
)
export type AuditPage = z.infer<typeof auditPageSchema>

/** The JSON export document. Entries are newest first, like the page. */
export const auditExportDocumentSchema = z.lazy(() =>
  z.object({
    organizationId: z.string(),
    exportedAt: z.iso.datetime(),
    filters: auditFilterSchema,
    entries: z.array(auditEntrySchema),
  }),
)

/** `YYYY-MM-DD`, the date part of an ISO timestamp. */
const ISO_DATE_LENGTH = 10

/** `lumafoil-audit-log-2026-12-04.csv`: dated by the export time in UTC. */
export function auditExportFileName(format: AuditExportFormat, exportedAt: Date): string {
  const date = exportedAt.toISOString().slice(0, ISO_DATE_LENGTH)
  return `${AUDIT_POLICY.exportFilePrefix}-${date}.${format}`
}
