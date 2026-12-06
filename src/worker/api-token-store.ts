/**
 * Storage contract for workspace API tokens (`api_token` table in D1).
 *
 * `findAuthContextByKeyId` resolves the token together with the creator's live
 * account status, live workspace membership role, and live workspace plan so
 * every `/api/v1/*` request enforces the 4-way live authorization intersection
 * in one read.
 */
import type { ApiTokenScope } from '../shared/api-tokens'
import type { OrganizationRole } from '../shared/permissions'
import type { WorkspacePlanRecord } from '../shared/plans'
import type { AuditEntry } from './audit'

export interface ApiTokenRecord {
  readonly id: string
  readonly organizationId: string
  readonly createdByUserId: string
  readonly createdByName: string
  readonly name: string
  readonly keyId: string
  readonly keyPrefix: string
  readonly secretHash: string
  readonly scopes: readonly ApiTokenScope[]
  readonly expiresAt: Date
  readonly lastUsedAt: Date | null
  readonly revokedAt: Date | null
  readonly revokedByUserId: string | null
  readonly createdAt: Date
}

export interface ApiTokenAuthContext {
  readonly token: ApiTokenRecord
  readonly organizationName: string
  readonly user: {
    readonly id: string
    readonly name: string
    readonly siteRole: string | null
    readonly banned: boolean
    readonly banExpires: Date | null
  }
  readonly memberRole: OrganizationRole | null
  readonly plan: WorkspacePlanRecord | null
}

export interface NewApiTokenRecord {
  readonly id: string
  readonly organizationId: string
  readonly createdByUserId: string
  readonly name: string
  readonly keyId: string
  readonly keyPrefix: string
  readonly secretHash: string
  readonly scopes: readonly ApiTokenScope[]
  readonly expiresAt: Date
  readonly createdAt: Date
}

export type CreateApiTokenOutcome = 'created' | 'quota-exceeded'
export type RevokeApiTokenOutcome = 'revoked' | 'not-found' | 'forbidden'

export interface ApiTokenStore {
  /** Lists workspace tokens; when `createdByUserId` is set, returns only that member's tokens. */
  listForOrganization(
    organizationId: string,
    createdByUserId?: string,
  ): Promise<readonly ApiTokenRecord[]>
  /** Looks up a token and its live user, membership, and plan authority by `keyId`. */
  findAuthContextByKeyId(keyId: string): Promise<ApiTokenAuthContext | null>
  /** Creates a token and records an audit event when below `maxActiveTokens`. */
  create(
    record: NewApiTokenRecord,
    maxActiveTokens: number,
    auditEntry: AuditEntry,
  ): Promise<CreateApiTokenOutcome>
  /** Revokes an active token when the caller owns it or has workspace-wide token authority. */
  revoke(
    organizationId: string,
    tokenId: string,
    actor: {
      readonly userId: string
      readonly actorName: string
      readonly canManageAll: boolean
    },
  ): Promise<RevokeApiTokenOutcome>
  /** Updates `last_used_at` when older than the throttle window (best-effort, non-blocking). */
  touchLastUsed(tokenId: string, now: Date, throttleMs: number): Promise<void>
}
