/**
 * Drizzle D1 implementation of `ApiTokenStore`.
 *
 * Token creation checks active workspace capacity and appends the audit row in
 * one D1 batch so concurrent requests at `maxActiveTokens - 1` cannot exceed
 * the workspace limit. `findAuthContextByKeyId` resolves the token together
 * with live account, membership, and plan rows in a single indexed query.
 */
import { and, desc, eq, isNull, lte, or, sql, type SQL } from 'drizzle-orm'
import { SQLiteSyncDialect } from 'drizzle-orm/sqlite-core'
import { z } from 'zod'

import { apiTokenScopeSchema } from '../../shared/api-tokens'
import { isOrganizationRole } from '../../shared/permissions'
import { workspacePlanRecordSchema } from '../../shared/plans'
import type { ApiTokenRecord, ApiTokenStore } from '../api-token-store'
import type { Database } from './client'
import { apiToken, member, organization, user, workspacePlan } from './schema'

const storedScopesSchema = z.array(apiTokenScopeSchema)

function parseStoredScopes(raw: string) {
  const decoded: unknown = JSON.parse(raw)
  return storedScopesSchema.parse(decoded)
}

function toRecord(row: {
  id: string
  organizationId: string
  createdByUserId: string
  createdByName: string | null
  name: string
  keyId: string
  keyPrefix: string
  secretHash: string
  scopes: string
  expiresAt: Date
  lastUsedAt: Date | null
  revokedAt: Date | null
  revokedByUserId: string | null
  createdAt: Date
}): ApiTokenRecord {
  return {
    id: row.id,
    organizationId: row.organizationId,
    createdByUserId: row.createdByUserId,
    createdByName: row.createdByName ?? 'Unknown',
    name: row.name,
    keyId: row.keyId,
    keyPrefix: row.keyPrefix,
    secretHash: row.secretHash,
    scopes: parseStoredScopes(row.scopes),
    expiresAt: row.expiresAt,
    lastUsedAt: row.lastUsedAt,
    revokedAt: row.revokedAt,
    revokedByUserId: row.revokedByUserId,
    createdAt: row.createdAt,
  }
}

const tokenSelection = {
  id: apiToken.id,
  organizationId: apiToken.organizationId,
  createdByUserId: apiToken.createdByUserId,
  createdByName: user.name,
  name: apiToken.name,
  keyId: apiToken.keyId,
  keyPrefix: apiToken.keyPrefix,
  secretHash: apiToken.secretHash,
  scopes: apiToken.scopes,
  expiresAt: apiToken.expiresAt,
  lastUsedAt: apiToken.lastUsedAt,
  revokedAt: apiToken.revokedAt,
  revokedByUserId: apiToken.revokedByUserId,
  createdAt: apiToken.createdAt,
}

export function createDrizzleApiTokenStore(db: Database): ApiTokenStore {
  const dialect = new SQLiteSyncDialect()
  const prepare = (query: SQL) => {
    const compiled = dialect.sqlToQuery(query)
    return db.$client.prepare(compiled.sql).bind(...compiled.params)
  }

  return {
    async listForOrganization(organizationId, createdByUserId) {
      const condition =
        createdByUserId === undefined
          ? eq(apiToken.organizationId, organizationId)
          : and(
              eq(apiToken.organizationId, organizationId),
              eq(apiToken.createdByUserId, createdByUserId),
            )
      const rows = await db
        .select(tokenSelection)
        .from(apiToken)
        .leftJoin(user, eq(user.id, apiToken.createdByUserId))
        .where(condition)
        .orderBy(desc(apiToken.createdAt))
      return rows.map((row) => toRecord(row))
    },

    async findAuthContextByKeyId(keyId) {
      const [row] = await db
        .select({
          token: tokenSelection,
          organizationName: organization.name,
          userId: user.id,
          userName: user.name,
          siteRole: user.role,
          banned: user.banned,
          banExpires: user.banExpires,
          memberRole: member.role,
          plan: workspacePlan,
        })
        .from(apiToken)
        .innerJoin(organization, eq(organization.id, apiToken.organizationId))
        .innerJoin(user, eq(user.id, apiToken.createdByUserId))
        .leftJoin(
          member,
          and(
            eq(member.organizationId, apiToken.organizationId),
            eq(member.userId, apiToken.createdByUserId),
          ),
        )
        .leftJoin(workspacePlan, eq(workspacePlan.organizationId, apiToken.organizationId))
        .where(eq(apiToken.keyId, keyId))
        .limit(1)
      if (row === undefined) {
        return null
      }
      const parsedPlan = row.plan === null ? null : workspacePlanRecordSchema.safeParse(row.plan)
      return {
        token: toRecord(row.token),
        organizationName: row.organizationName,
        user: {
          id: row.userId,
          name: row.userName,
          siteRole: row.siteRole,
          banned: row.banned ?? false,
          banExpires: row.banExpires,
        },
        memberRole:
          row.memberRole !== null && isOrganizationRole(row.memberRole) ? row.memberRole : null,
        plan: parsedPlan?.success === true ? parsedPlan.data : null,
      }
    },

    async create(record, maxActiveTokens, auditEntry) {
      const nowMs = record.createdAt.getTime()
      const expiresMs = record.expiresAt.getTime()
      const scopesJson = JSON.stringify(record.scopes)
      const [inserted] = await db.$client.batch([
        prepare(sql`
          INSERT INTO ${apiToken} (
            id, organization_id, created_by_user_id, name, key_id, key_prefix,
            secret_hash, scopes, expires_at, created_at
          )
          SELECT
            ${record.id}, ${record.organizationId}, ${record.createdByUserId},
            ${record.name}, ${record.keyId}, ${record.keyPrefix},
            ${record.secretHash}, ${scopesJson}, ${expiresMs}, ${nowMs}
          WHERE (
            SELECT COUNT(*) FROM ${apiToken}
            WHERE ${apiToken.organizationId} = ${record.organizationId}
              AND ${apiToken.revokedAt} IS NULL
              AND ${apiToken.expiresAt} > ${nowMs}
          ) < ${maxActiveTokens}
          RETURNING id
        `),
        prepare(sql`
          INSERT INTO audit_log (
            id, organization_id, actor_user_id, actor_name,
            action, target_type, target_id, metadata, created_at
          )
          SELECT
            ${crypto.randomUUID()}, ${auditEntry.organizationId ?? record.organizationId},
            ${auditEntry.actorUserId ?? record.createdByUserId},
            ${auditEntry.actorName ?? null},
            ${auditEntry.action}, ${auditEntry.targetType},
            ${auditEntry.targetId ?? record.id},
            ${auditEntry.metadata === undefined ? null : JSON.stringify(auditEntry.metadata)},
            ${nowMs}
          WHERE changes() > 0
        `),
      ])
      return (inserted?.results.length ?? 0) > 0 ? 'created' : 'quota-exceeded'
    },

    async revoke(organizationId, tokenId, actor) {
      const [existing] = await db
        .select({
          id: apiToken.id,
          createdByUserId: apiToken.createdByUserId,
          name: apiToken.name,
          keyPrefix: apiToken.keyPrefix,
          revokedAt: apiToken.revokedAt,
        })
        .from(apiToken)
        .where(and(eq(apiToken.id, tokenId), eq(apiToken.organizationId, organizationId)))
        .limit(1)
      if (existing === undefined) {
        return 'not-found'
      }
      if (!actor.canManageAll && existing.createdByUserId !== actor.userId) {
        return 'forbidden'
      }
      if (existing.revokedAt !== null) {
        return 'revoked'
      }
      const nowMs = Date.now()
      await db.$client.batch([
        prepare(sql`
          UPDATE ${apiToken}
          SET revoked_at = ${nowMs}, revoked_by_user_id = ${actor.userId}
          WHERE ${apiToken.id} = ${tokenId}
            AND ${apiToken.organizationId} = ${organizationId}
            AND ${apiToken.revokedAt} IS NULL
        `),
        prepare(sql`
          INSERT INTO audit_log (
            id, organization_id, actor_user_id, actor_name,
            action, target_type, target_id, metadata, created_at
          )
          SELECT
            ${crypto.randomUUID()}, ${organizationId}, ${actor.userId}, ${actor.actorName},
            'api_token.revoked', 'api_token', ${tokenId},
            ${JSON.stringify({ name: existing.name, keyPrefix: existing.keyPrefix })},
            ${nowMs}
          WHERE changes() > 0
        `),
      ])
      return 'revoked'
    },

    async touchLastUsed(tokenId, now, throttleMs) {
      const threshold = new Date(now.getTime() - throttleMs)
      const staleFilter = or(isNull(apiToken.lastUsedAt), lte(apiToken.lastUsedAt, threshold))
      await db
        .update(apiToken)
        .set({ lastUsedAt: now })
        .where(and(eq(apiToken.id, tokenId), staleFilter))
    },
  }
}
