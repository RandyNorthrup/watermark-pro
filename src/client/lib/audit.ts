/** Workspace audit page: paged history and file export. Loaded with the audit route only. */
import { infiniteQueryOptions } from '@tanstack/react-query'

import { auditPageSchema, type AuditExportFormat, type AuditFilters } from '../../shared/audit'
import { apiRequest, fetchJson } from './api'
import { downloadBlob } from './download'

function auditPath(organizationId: string, suffix = ''): string {
  return `/api/orgs/${encodeURIComponent(organizationId)}/audit${suffix}`
}

function filterParams(filters: AuditFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.action !== undefined) params.set('action', filters.action)
  if (filters.from !== undefined) params.set('from', filters.from)
  if (filters.before !== undefined) params.set('before', filters.before)
  return params
}

/** Newest first; each "Load more" follows the server's opaque cursor. Never persisted offline. */
export function auditPagesQueryOptions(organizationId: string, filters: AuditFilters) {
  return infiniteQueryOptions({
    queryKey: ['organization', organizationId, 'audit', filters],
    queryFn: ({ pageParam }) => {
      const params = filterParams(filters)
      if (pageParam !== null) params.set('cursor', pageParam)
      const query = params.size === 0 ? '' : `?${params.toString()}`
      return fetchJson(auditPath(organizationId, query), auditPageSchema)
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  })
}

const ATTACHMENT_NAME = /^attachment; filename="([^"/\\]+)"$/

/**
 * Downloads every entry matching `filters`. The server streams the file and
 * may ask for a fresh sign-in first; `apiRequest` raises that prompt.
 */
export async function downloadAuditExport(
  organizationId: string,
  format: AuditExportFormat,
  filters: AuditFilters,
): Promise<void> {
  const response = await apiRequest(auditPath(organizationId, '/export'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...filters, format }),
  })
  const name = ATTACHMENT_NAME.exec(response.headers.get('content-disposition') ?? '')?.[1]
  if (name === undefined) throw new Error('The audit export did not name its file.')
  downloadBlob(await response.blob(), name)
}
