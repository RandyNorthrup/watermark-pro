/**
 * Pure workspace API access eligibility, DTO serialization, and audit metadata
 * helpers shared by `/api/orgs/:orgId/api-tokens` and `/api/v1/*`.
 */
import {
  activeApiPlan,
  type ApiEligiblePlan,
  type ApiTokenDto,
  apiTokenDtoSchema,
  type ApiTokenScope,
} from '../shared/api-tokens'
import type { OrganizationRole } from '../shared/permissions'
import type { WorkspacePlanRecord } from '../shared/plans'
import type { ApiTokenRecord } from './api-token-store'

const SITE_OWNER_ROLE = 'owner'
const WORKSPACE_TOKEN_MANAGER_ROLES: ReadonlySet<OrganizationRole> = new Set(['owner', 'admin'])

export interface ApiTokenSession {
  readonly tokenId: string
  readonly tokenName: string
  readonly keyPrefix: string
  readonly organizationId: string
  readonly organizationName: string
  readonly userId: string
  readonly userName: string
  readonly siteRole: string | null
  readonly memberRole: OrganizationRole
  readonly plan: ApiEligiblePlan
  readonly scopes: readonly ApiTokenScope[]
}

/**
 * Owner-only release switch: API access stays closed to outside users until
 * `API_ACCESS_ENABLED` is explicitly turned on, while the site owner can
 * hand-test API access and `@lumafoil/mcp` on their own workspace first.
 */
export function isApiAccessEnabledFor(
  isGloballyEnabled: boolean,
  siteRole: string | null | undefined,
): boolean {
  return isGloballyEnabled || siteRole === SITE_OWNER_ROLE
}

/**
 * Resolves the effective API tier for a workspace:
 * - Active, non-suspended Pro or Team plans get their paid tier.
 * - During pre-launch owner testing, a site owner's private/legacy workspace
 *   gets `'team'` capabilities so both Pro and Team endpoints can be verified.
 * - Free, expired, or suspended workspaces return `null` (blocked with 403).
 */
export function resolveEffectiveApiPlan(
  plan: WorkspacePlanRecord | null,
  siteRole: string | null | undefined,
  now = Date.now(),
): ApiEligiblePlan | null {
  if (plan === null) {
    return null
  }
  const paid = activeApiPlan(plan, now)
  if (paid !== null) {
    return paid
  }
  return siteRole === SITE_OWNER_ROLE && plan.basePlan !== 'free' ? 'team' : null
}

/** True when a workspace role can list and revoke any member's API tokens. */
export function canManageAllWorkspaceTokens(role: OrganizationRole): boolean {
  return WORKSPACE_TOKEN_MANAGER_ROLES.has(role)
}

/** True when an account has an active (non-expired) ban. */
export function isUserActivelyBanned(
  isBanned: boolean,
  banExpires: Date | null,
  now = Date.now(),
): boolean {
  return isBanned && (banExpires === null || banExpires.getTime() > now)
}

/** Converts a stored API token row into its safe member-facing DTO (never includes secret hash). */
export function apiTokenToDto(record: ApiTokenRecord, now = Date.now()): ApiTokenDto {
  let status: ApiTokenDto['status'] = 'active'
  if (record.revokedAt !== null) {
    status = 'revoked'
  } else if (record.expiresAt.getTime() <= now) {
    status = 'expired'
  }
  return apiTokenDtoSchema.parse({
    id: record.id,
    organizationId: record.organizationId,
    createdByUserId: record.createdByUserId,
    createdByName: record.createdByName,
    name: record.name,
    keyPrefix: record.keyPrefix,
    scopes: [...record.scopes],
    expiresAt: record.expiresAt.toISOString(),
    lastUsedAt: record.lastUsedAt?.toISOString() ?? null,
    revokedAt: record.revokedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    status,
  })
}

/** Tags audit entries produced via `/api/v1/*` with token provenance (never the secret). */
export function apiTokenAuditMetadata(
  token: Pick<ApiTokenSession, 'tokenId' | 'keyPrefix'>,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    ...extra,
    via: 'api_token',
    tokenId: token.tokenId,
    keyPrefix: token.keyPrefix,
  }
}

/** Resolves the ordered HKDF verification secret ring for API token digests. */
export function apiTokenVerificationSecrets(config: {
  readonly BETTER_AUTH_SECRET: string
  readonly API_TOKEN_SECRET?: string | undefined
  readonly API_TOKEN_PREVIOUS_SECRET?: string | undefined
}): { readonly signing: string; readonly verification: readonly string[] } {
  const signing = config.API_TOKEN_SECRET ?? config.BETTER_AUTH_SECRET
  const previous = config.API_TOKEN_PREVIOUS_SECRET
  return {
    signing,
    verification: previous === undefined || previous === signing ? [signing] : [signing, previous],
  }
}
