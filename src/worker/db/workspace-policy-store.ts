import { and, eq, sql, type SQL } from 'drizzle-orm'
import { SQLiteSyncDialect } from 'drizzle-orm/sqlite-core'

import { WORKSPACE_SIGN_IN_POLICY } from '../../shared/workspace-sign-in-policy'
import type { PolicyActor, WorkspacePolicyStore } from '../workspace-policy-store'
import type { Database } from './client'
import { member, session, user, workspacePolicy } from './schema'

/** The actor's own live session, established with a passkey or a second factor. */
const strongSession = (actor: PolicyActor, now: number) => sql`
  EXISTS (
    SELECT 1 FROM ${session} WHERE ${session.id} = ${actor.sessionId}
      AND ${session.userId} = ${actor.userId}
      AND ${session.strongSignInAt} IS NOT NULL
      AND ${session.expiresAt} > ${now}
  )
`

const policyManager = (organizationId: string, userId: string) => sql`
  EXISTS (
    SELECT 1 FROM ${member} WHERE ${member.organizationId} = ${organizationId}
      AND ${member.userId} = ${userId}
      AND ${member.role} IN (${sql.join(
        WORKSPACE_SIGN_IN_POLICY.managerRoles.map((role) => sql`${role}`),
        sql`, `,
      )})
  )
  AND EXISTS (
    SELECT 1 FROM ${user} WHERE ${user.id} = ${userId} AND ${user.emailVerified} = 1
      AND coalesce(${user.banned}, 0) = 0
  )
`

/** The role, session, value and audit row are checked and written in one D1 batch. */
export function createDrizzleWorkspacePolicyStore(db: Database): WorkspacePolicyStore {
  const dialect = new SQLiteSyncDialect()
  const prepare = (query: SQL) => {
    const compiled = dialect.sqlToQuery(query)
    return db.$client.prepare(compiled.sql).bind(...compiled.params)
  }
  return {
    async read(organizationId, userId) {
      const [row] = await db
        .select({
          role: member.role,
          requiresStrongSignIn: sql`coalesce(${workspacePolicy.requiresStrongSignIn}, 0)`.mapWith(
            Boolean,
          ),
        })
        .from(member)
        .leftJoin(workspacePolicy, eq(workspacePolicy.organizationId, member.organizationId))
        .where(and(eq(member.organizationId, organizationId), eq(member.userId, userId)))
      return row ?? null
    },
    async requiresStrongSignIn(organizationId, userId) {
      const rows = await db
        .select({ organizationId: workspacePolicy.organizationId })
        .from(workspacePolicy)
        .innerJoin(
          member,
          and(eq(member.organizationId, workspacePolicy.organizationId), eq(member.userId, userId)),
        )
        .where(
          and(
            eq(workspacePolicy.organizationId, organizationId),
            eq(workspacePolicy.requiresStrongSignIn, true),
          ),
        )
        .limit(1)
      return rows.length > 0
    },
    async setStrongSignIn(organizationId, actor, requiresStrongSignIn) {
      const now = Date.now()
      const value = requiresStrongSignIn ? 1 : 0
      const actorMeetsIt = requiresStrongSignIn ? strongSession(actor, now) : sql`1`
      const [written] = await db.$client.batch([
        prepare(sql`
          INSERT INTO ${workspacePolicy} (organization_id, requires_strong_sign_in, updated_at)
            SELECT ${organizationId}, ${value}, ${now}
            WHERE ${policyManager(organizationId, actor.userId)}
              AND ${actorMeetsIt}
              AND coalesce(
                (SELECT requires_strong_sign_in FROM ${workspacePolicy} WHERE organization_id = ${organizationId}),
                0
              ) <> ${value}
          ON CONFLICT (organization_id) DO UPDATE SET
            requires_strong_sign_in = excluded.requires_strong_sign_in,
            updated_at = excluded.updated_at
          RETURNING organization_id
        `),
        prepare(sql`
          INSERT INTO audit_log (id, organization_id, actor_user_id, actor_name, action, target_type, target_id, metadata, created_at)
            SELECT ${crypto.randomUUID()}, ${organizationId}, ${actor.userId},
              (SELECT name FROM ${user} WHERE id = ${actor.userId}),
              ${WORKSPACE_SIGN_IN_POLICY.auditAction}, ${WORKSPACE_SIGN_IN_POLICY.auditTargetType},
              ${organizationId}, ${JSON.stringify({ requiresStrongSignIn })}, ${now}
            WHERE changes() > 0
        `),
      ])
      return (written?.results.length ?? 0) > 0
    },
  }
}
