import { AUDIT_PAGE_SIZE } from '../../shared/constants'
import type { AuditEntry, AuditPosition, AuditQuery, AuditRecord, AuditStore } from '../audit'

/** Same order as D1: createdAt DESC, then id DESC (binary string order). */
function newestFirst(left: AuditPosition, right: AuditPosition): number {
  const byTime = right.createdAt.getTime() - left.createdAt.getTime()
  if (byTime !== 0) return byTime
  if (left.id === right.id) return 0
  return left.id < right.id ? 1 : -1
}

function isMatch(record: AuditRecord, query: AuditQuery): boolean {
  return (
    (query.action === undefined || record.action.startsWith(query.action)) &&
    (query.from === undefined || record.createdAt >= query.from) &&
    (query.before === undefined || record.createdAt < query.before) &&
    (query.after === undefined || newestFirst(query.after, record) < 0)
  )
}

/** In-memory audit store for Node unit tests, which have no D1 binding. */
export function createMemoryAuditStore(): AuditStore & { records: AuditRecord[] } {
  const records: AuditRecord[] = []
  return {
    records,
    append(entry: AuditEntry) {
      records.push({ ...entry, id: crypto.randomUUID(), createdAt: new Date() })
      return Promise.resolve()
    },
    listForOrganization(organizationId: string, query: AuditQuery) {
      const rows = records
        .filter((record) => record.organizationId === organizationId && isMatch(record, query))
        .toSorted(newestFirst)
      const page = rows.slice(0, query.limit)
      const last = page.at(-1)
      return Promise.resolve({
        records: page,
        next:
          last !== undefined && rows.length > query.limit
            ? { createdAt: last.createdAt, id: last.id }
            : null,
      })
    },
    listAll() {
      return Promise.resolve(records.toReversed().slice(0, AUDIT_PAGE_SIZE))
    },
  }
}
