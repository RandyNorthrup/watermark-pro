import { isOrganizationRole } from '../../shared/permissions'
import type { WorkspacePlanRecord } from '../../shared/plans'
import type {
  ApiTokenAuthContext,
  ApiTokenRecord,
  ApiTokenStore,
  NewApiTokenRecord,
} from '../api-token-store'
import type { AuditStore } from '../audit'
import type { PlanStore } from '../plan-store'

export interface ApiTokenMemoryTables {
  organization: { id: string; name: string }[]
  user: {
    id: string
    name: string
    role?: string | null
    banned?: boolean | null
    banExpires?: Date | null
  }[]
  member: { organizationId: string; userId: string; role: string }[]
}

interface StoredToken {
  readonly id: string
  readonly organizationId: string
  readonly createdByUserId: string
  readonly name: string
  readonly keyId: string
  readonly keyPrefix: string
  readonly secretHash: string
  readonly scopes: NewApiTokenRecord['scopes']
  readonly expiresAt: Date
  lastUsedAt: Date | null
  revokedAt: Date | null
  revokedByUserId: string | null
  readonly createdAt: Date
}

function isTokenActive(record: StoredToken, nowMs: number): boolean {
  return record.revokedAt === null && record.expiresAt.getTime() > nowMs
}

/** In-memory `ApiTokenStore` for Node worker tests backed by the real Better Auth memory adapter. */
export function createMemoryApiTokenStore(
  tables: ApiTokenMemoryTables,
  audit: AuditStore,
  plans: PlanStore,
): ApiTokenStore {
  const tokens = new Map<string, StoredToken>()

  function toRecord(stored: StoredToken): ApiTokenRecord {
    const creator = tables.user.find((row) => row.id === stored.createdByUserId)
    return {
      id: stored.id,
      organizationId: stored.organizationId,
      createdByUserId: stored.createdByUserId,
      createdByName: creator?.name ?? 'Unknown',
      name: stored.name,
      keyId: stored.keyId,
      keyPrefix: stored.keyPrefix,
      secretHash: stored.secretHash,
      scopes: [...stored.scopes],
      expiresAt: stored.expiresAt,
      lastUsedAt: stored.lastUsedAt,
      revokedAt: stored.revokedAt,
      revokedByUserId: stored.revokedByUserId,
      createdAt: stored.createdAt,
    }
  }

  return {
    listForOrganization(organizationId, createdByUserId) {
      const matched = tokens
        .values()
        .filter(
          (entry) =>
            entry.organizationId === organizationId &&
            (createdByUserId === undefined || entry.createdByUserId === createdByUserId),
        )
        .toArray()
        .toSorted((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
      return Promise.resolve(matched.map((entry) => toRecord(entry)))
    },

    async findAuthContextByKeyId(keyId) {
      const stored = tokens.values().find((entry) => entry.keyId === keyId)
      if (stored === undefined) return null
      const org = tables.organization.find((row) => row.id === stored.organizationId)
      const userRow = tables.user.find((row) => row.id === stored.createdByUserId)
      if (org === undefined || userRow === undefined) return null
      const memberRow = tables.member.find(
        (row) =>
          row.organizationId === stored.organizationId && row.userId === stored.createdByUserId,
      )
      let plan: WorkspacePlanRecord | null = null
      try {
        plan = await plans.get(stored.organizationId)
      } catch {
        // Missing plan row fails closed as null at the authorization boundary.
      }
      const context: ApiTokenAuthContext = {
        token: toRecord(stored),
        organizationName: org.name,
        user: {
          id: userRow.id,
          name: userRow.name,
          siteRole: userRow.role ?? null,
          banned: userRow.banned === true,
          banExpires: userRow.banExpires ?? null,
        },
        memberRole:
          memberRow !== undefined && isOrganizationRole(memberRow.role) ? memberRow.role : null,
        plan,
      }
      return context
    },

    async create(record, maxActiveTokens, auditEntry) {
      const nowMs = record.createdAt.getTime()
      const activeCount = tokens
        .values()
        .filter(
          (entry) => entry.organizationId === record.organizationId && isTokenActive(entry, nowMs),
        )
        .toArray().length
      if (activeCount >= maxActiveTokens) {
        return 'quota-exceeded'
      }
      tokens.set(record.id, {
        ...record,
        scopes: [...record.scopes],
        lastUsedAt: null,
        revokedAt: null,
        revokedByUserId: null,
      })
      await audit.append(auditEntry)
      return 'created'
    },

    async revoke(organizationId, tokenId, actor) {
      const stored = tokens.get(tokenId)
      if (stored?.organizationId !== organizationId) {
        return 'not-found'
      }
      if (!actor.canManageAll && stored.createdByUserId !== actor.userId) {
        return 'forbidden'
      }
      if (stored.revokedAt === null) {
        stored.revokedAt = new Date()
        stored.revokedByUserId = actor.userId
        await audit.append({
          organizationId,
          actorUserId: actor.userId,
          actorName: actor.actorName,
          action: 'api_token.revoked',
          targetType: 'api_token',
          targetId: stored.id,
          metadata: { name: stored.name, keyPrefix: stored.keyPrefix },
        })
      }
      return 'revoked'
    },

    touchLastUsed(tokenId, now, throttleMs) {
      const stored = tokens.get(tokenId)
      if (
        stored !== undefined &&
        (stored.lastUsedAt === null || now.getTime() - stored.lastUsedAt.getTime() >= throttleMs)
      ) {
        stored.lastUsedAt = now
      }
      return Promise.resolve()
    },
  }
}
