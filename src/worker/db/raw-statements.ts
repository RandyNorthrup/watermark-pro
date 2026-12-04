/** Conditional SQL statements committed together in one D1 batch (one transaction). */
import { sql, type SQL } from 'drizzle-orm'
import { SQLiteSyncDialect } from 'drizzle-orm/sqlite-core'

import type { AuditEntry } from '../audit'
import type { Database } from './client'

const dialect = new SQLiteSyncDialect()

/** Runs every statement in one D1 batch; D1 commits all of them or none. */
export async function rawBatch(db: Database, statements: SQL[]) {
  const prepared = statements.map((statement) => {
    const query = dialect.sqlToQuery(statement)
    return db.$client.prepare(query.sql).bind(...query.params)
  })
  return await db.$client.batch(prepared)
}

/** An audit row written only when `condition` holds, so it commits or rolls back with its batch. */
export function auditInsert(
  entry: AuditEntry,
  condition: SQL,
  id: string = crypto.randomUUID(),
): SQL {
  return sql`
    INSERT INTO audit_log (id, organization_id, actor_user_id, actor_name, action, target_type, target_id, metadata, created_at)
        SELECT ${id}, ${entry.organizationId ?? null}, ${entry.actorUserId ?? null}, ${entry.actorName ?? null}, ${entry.action}, ${entry.targetType}, ${entry.targetId ?? null}, ${entry.metadata === undefined ? null : JSON.stringify(entry.metadata)}, ${Date.now()}
        WHERE ${condition}
  `
}
