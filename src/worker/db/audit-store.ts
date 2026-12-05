import { and, desc, eq, gte, lt, lte, or, sql, type SQL } from 'drizzle-orm'

import { AUDIT_PAGE_SIZE } from '../../shared/constants'
import type { AuditQuery, AuditRecord, AuditStore } from '../audit'
import type { Database } from './client'
import { auditLog } from './schema'

/** D1-backed audit trail. Exercised by the Workers test project. */
export function createDrizzleAuditStore(db: Database): AuditStore {
  return {
    async append(entry) {
      await db.insert(auditLog).values({
        id: crypto.randomUUID(),
        organizationId: entry.organizationId ?? null,
        actorUserId: entry.actorUserId ?? null,
        actorName: entry.actorName ?? null,
        action: entry.action,
        targetType: entry.targetType,
        targetId: entry.targetId ?? null,
        ipHash: entry.ipHash ?? null,
        userAgent: entry.userAgent ?? null,
        metadata: entry.metadata ?? null,
      })
    },
    async listForOrganization(organizationId, query) {
      const rows = await db
        .select()
        .from(auditLog)
        .where(and(eq(auditLog.organizationId, organizationId), ...pageConditions(query)))
        .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
        .limit(query.limit + 1)
      const page = rows.slice(0, query.limit).map((row) => toRecord(row))
      const last = page.at(-1)
      return {
        records: page,
        next:
          last !== undefined && rows.length > query.limit
            ? { createdAt: last.createdAt, id: last.id }
            : null,
      }
    },
    async listAll() {
      const rows = await db
        .select()
        .from(auditLog)
        .orderBy(desc(auditLog.createdAt))
        .limit(AUDIT_PAGE_SIZE)
      return rows.map((row) => toRecord(row))
    },
  }
}

/** Filter and keyset conditions; the keyset matches the (createdAt DESC, id DESC) order. */
function pageConditions(query: AuditQuery): SQL[] {
  const conditions: SQL[] = []
  if (query.action !== undefined)
    conditions.push(sql`${auditLog.action} LIKE ${`${escapeLike(query.action)}%`} ESCAPE '\\'`)
  if (query.from !== undefined) conditions.push(gte(auditLog.createdAt, query.from))
  if (query.before !== undefined) conditions.push(lt(auditLog.createdAt, query.before))
  if (query.after !== undefined) {
    const { createdAt, id } = query.after
    const sameInstant = and(eq(auditLog.createdAt, createdAt), lt(auditLog.id, id))
    // The plain upper bound lets SQLite seek the (organization_id, created_at)
    // index to the cursor; the OR alone would rescan every newer row per batch.
    conditions.push(
      lte(auditLog.createdAt, createdAt),
      or(lt(auditLog.createdAt, createdAt), sameInstant) ?? sql`0`,
    )
  }
  return conditions
}

/** Escapes LIKE wildcards; action names contain `_`, which LIKE treats as "any character". */
function escapeLike(value: string): string {
  return value.replaceAll(/[\\%_]/g, (match) => `\\${match}`)
}

function toRecord(row: typeof auditLog.$inferSelect): AuditRecord {
  return {
    id: row.id,
    createdAt: row.createdAt,
    action: row.action,
    targetType: row.targetType,
    ...(row.organizationId !== null && { organizationId: row.organizationId }),
    ...(row.actorUserId !== null && { actorUserId: row.actorUserId }),
    ...(row.actorName !== null && { actorName: row.actorName }),
    ...(row.targetId !== null && { targetId: row.targetId }),
    ...(row.ipHash !== null && { ipHash: row.ipHash }),
    ...(row.userAgent !== null && { userAgent: row.userAgent }),
    ...(row.metadata !== null && { metadata: row.metadata }),
  }
}
