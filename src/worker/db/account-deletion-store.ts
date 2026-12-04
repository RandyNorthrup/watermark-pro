import { sql, type SQL } from 'drizzle-orm'

import type { AccountDeletionPlan, AccountDeletionStore } from '../account-deletion-store'
import { UPLOAD_POLICY } from '../upload-store'
import type { Database } from './client'
import { auditInsert, rawBatch } from './raw-statements'

const OWNER_ROLE = 'owner'

/** Every stored key of a staged row must sit under its own workspace's prefix. */
function foreignKey(column: SQL, organizationId: string): SQL {
  return sql`instr(${column}, 'org/' || ${organizationId} || '/') <> 1`
}

function inList(ids: readonly string[]): SQL {
  return sql.join(
    ids.map((id) => sql`${id}`),
    sql`, `,
  )
}

/** The plan still describes the database exactly; checked once, inside the batch. */
function planStillHolds(plan: AccountDeletionPlan): SQL {
  const { userId, banReason, personalWorkspaceId: personal } = plan
  const removable = plan.removableWorkspaceIds
  const personalScope =
    personal === null
      ? sql`NOT EXISTS (SELECT 1 FROM private_workspace WHERE user_id = ${userId})`
      : sql`
        EXISTS (SELECT 1 FROM private_workspace WHERE user_id = ${userId} AND organization_id = ${personal})
        AND NOT EXISTS (SELECT 1 FROM member WHERE organization_id = ${personal} AND user_id <> ${userId})
        AND NOT EXISTS (SELECT 1 FROM photo WHERE organization_id = ${personal}
          AND (${foreignKey(sql`key`, personal)} OR ${foreignKey(sql`thumbnail_key`, personal)}))
        AND NOT EXISTS (SELECT 1 FROM asset WHERE organization_id = ${personal} AND ${foreignKey(sql`key`, personal)})
      `
  const unplanned =
    removable.length === 0 ? sql`1` : sql`m.organization_id NOT IN (${inList(removable)})`
  const removableScope =
    removable.length === 0
      ? sql`1`
      : sql`
        (SELECT COUNT(*) FROM organization WHERE id IN (${inList(removable)})) = ${removable.length}
        AND NOT EXISTS (SELECT 1 FROM organization o WHERE o.id IN (${inList(removable)}) AND (
          (SELECT COUNT(*) FROM member x WHERE x.organization_id = o.id) <> 1
          OR NOT EXISTS (SELECT 1 FROM member x WHERE x.organization_id = o.id AND x.user_id = ${userId} AND x.role = ${OWNER_ROLE})
          OR EXISTS (SELECT 1 FROM private_workspace w WHERE w.organization_id = o.id)
          OR EXISTS (SELECT 1 FROM photo WHERE organization_id = o.id)
          OR EXISTS (SELECT 1 FROM asset WHERE organization_id = o.id)
          OR EXISTS (SELECT 1 FROM watermark WHERE organization_id = o.id)
          OR EXISTS (SELECT 1 FROM upload_reservation WHERE organization_id = o.id AND status IN ('pending', 'cleanup'))))
      `
  return sql`
    EXISTS (SELECT 1 FROM user WHERE id = ${userId} AND banned = 1 AND ban_reason IS ${banReason})
    AND ${personalScope}
    AND ${removableScope}
    AND NOT EXISTS (SELECT 1 FROM member m WHERE m.user_id = ${userId} AND m.role = ${OWNER_ROLE}
      AND m.organization_id IS NOT ${personal}
      AND NOT EXISTS (SELECT 1 FROM member o WHERE o.organization_id = m.organization_id AND o.user_id <> ${userId} AND o.role = ${OWNER_ROLE})
      AND (${unplanned} OR (SELECT COUNT(*) FROM member x WHERE x.organization_id = m.organization_id) <> 1))
  `
}

/** Personal content leaves the database only together with its queued storage cleanup. */
function personalStatements(organizationId: string, userId: string, staged: SQL): SQL[] {
  const now = Date.now()
  const id = sql`lower(hex(randomblob(${UPLOAD_POLICY.sqlIdBytes})))`
  return [
    sql`
      INSERT INTO upload_reservation (id, organization_id, upload_id, kind, user_id, fingerprint, keys, bytes, status, expires_at)
        SELECT ${id}, ${organizationId}, id, 'photo', ${userId}, 'deletion', json_array(key, thumbnail_key), size + thumbnail_size, 'cleanup', ${now}
          FROM photo WHERE organization_id = ${organizationId} AND ${staged}
        UNION ALL
        SELECT ${id}, ${organizationId}, id, 'logo', ${userId}, 'deletion', json_array(key), size, 'cleanup', ${now}
          FROM asset WHERE organization_id = ${organizationId} AND ${staged}
    `,
    sql`UPDATE upload_reservation SET status = 'deleted' WHERE organization_id = ${organizationId} AND status = 'committed' AND ${staged}`,
    // Only uploads whose lease has run out: an upload still inside its lease may
    // be writing to storage, and its reservation is the record of those keys.
    // It keeps the lease; the upload cannot commit (the uploader is no longer a
    // member), and the cleanup job queues it once the lease expires.
    sql`UPDATE upload_reservation SET status = 'cleanup' WHERE organization_id = ${organizationId} AND status = 'pending' AND expires_at <= ${now} AND ${staged}`,
    sql`UPDATE share SET revoked_at = ${now} WHERE organization_id = ${organizationId} AND revoked_at IS NULL AND ${staged}`,
    // Presets before logos (a preset's logo cannot be deleted) and photos and
    // presets before folders (their folder references do not cascade).
    sql`DELETE FROM watermark WHERE organization_id = ${organizationId} AND ${staged}`,
    sql`DELETE FROM photo WHERE organization_id = ${organizationId} AND ${staged}`,
    sql`DELETE FROM asset WHERE organization_id = ${organizationId} AND ${staged}`,
    sql`DELETE FROM workspace_folder WHERE organization_id = ${organizationId} AND ${staged}`,
    // An empty workspace goes now; one with queued files stays until cleanup releases the last one.
    sql`
      DELETE FROM organization WHERE id = ${organizationId} AND ${staged}
        AND NOT EXISTS (SELECT 1 FROM upload_reservation WHERE organization_id = ${organizationId} AND status IN ('pending', 'cleanup'))
    `,
  ]
}

/** D1 account deletion: the policy queries and the single staging batch. */
export function createDrizzleAccountDeletionStore(db: Database): AccountDeletionStore {
  return {
    async scope(userId) {
      const [mapping] = await db.all<{ organizationId: string; guests: number }>(sql`
        SELECT organization_id AS organizationId,
          (SELECT COUNT(*) FROM member WHERE organization_id = w.organization_id AND user_id <> ${userId}) AS guests
        FROM private_workspace w WHERE user_id = ${userId}
      `)
      const personal = mapping?.organizationId ?? null
      const soleOwnedWorkspaces = await db.all<{ organizationId: string; members: number }>(sql`
        SELECT m.organization_id AS organizationId,
          (SELECT COUNT(*) FROM member x WHERE x.organization_id = m.organization_id) AS members
        FROM member m WHERE m.user_id = ${userId} AND m.role = ${OWNER_ROLE}
          AND m.organization_id IS NOT ${personal}
          AND NOT EXISTS (SELECT 1 FROM member o WHERE o.organization_id = m.organization_id AND o.user_id <> ${userId} AND o.role = ${OWNER_ROLE})
        ORDER BY m.organization_id
      `)
      return {
        personalWorkspaceId: personal,
        personalWorkspaceGuests: mapping?.guests ?? 0,
        soleOwnedWorkspaces,
      }
    },
    async stage(plan) {
      const stageId = crypto.randomUUID()
      // Every later statement runs only if this first one wrote its audit row,
      // so the plan is checked once, before any statement changes what it reads.
      const staged = sql`EXISTS (SELECT 1 FROM audit_log WHERE id = ${stageId})`
      const personal = plan.personalWorkspaceId
      const result = await rawBatch(db, [
        auditInsert(
          {
            ...(personal !== null && { organizationId: personal }),
            action: 'account.deletion_staged',
            targetType: 'user',
            targetId: plan.userId,
            metadata: { removedWorkspaces: plan.removableWorkspaceIds.length },
          },
          planStillHolds(plan),
          stageId,
        ),
        ...plan.removableWorkspaceIds.map((organizationId) =>
          auditInsert(
            {
              organizationId,
              actorUserId: plan.userId,
              action: 'organization.deleted',
              targetType: 'organization',
              targetId: organizationId,
            },
            staged,
          ),
        ),
        ...(personal === null ? [] : personalStatements(personal, plan.userId, staged)),
        ...(plan.removableWorkspaceIds.length === 0
          ? []
          : [
              sql`DELETE FROM organization WHERE id IN (${inList(plan.removableWorkspaceIds)}) AND ${staged}`,
            ]),
      ])
      return result[0]?.meta.changes === 1
    },
  }
}
