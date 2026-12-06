/**
 * Shared contracts, scopes, quotas, and schemas for Pro/Team API tokens and
 * `/api/v1/*` access. Compiled for both the browser SPA and the Worker.
 */
import { z } from 'zod'

import { accountIdSchema } from './account-identity'
import { storageUsageSchema } from './api'
import { ORGANIZATION_ROLES, type OrganizationRole } from './permissions'
import { workspaceCapacitySchema, type WorkspacePlanRecord } from './plans'

/** Every least-privilege scope an API token may hold. */
export const API_TOKEN_SCOPES = [
  'workspace:read',
  'presets:read',
  'presets:write',
  'presets:lock',
  'logos:read',
  'logos:write',
  'folders:read',
  'folders:write',
  'photos:read',
  'photos:write',
  'photos:delete',
  'shares:read',
  'shares:write',
  'audit:read',
] as const

export type ApiTokenScope = (typeof API_TOKEN_SCOPES)[number]

/** Environment-distinct token prefixes so secret scanners detect leaked tokens. */
export const API_TOKEN_PREFIX = {
  live: 'lf_live_',
  test: 'lf_test_',
} as const

/** Authoritative bounds, expiry windows, and rate-limit parameters for API token access. */
export const API_TOKEN_POLICY = {
  nameMinLength: 1,
  nameMaxLength: 60,
  keyIdBytes: 9,
  keyIdLength: 12,
  keyPrefixVisibleChars: 6,
  secretBytes: 32,
  secretEncodedLength: 43,
  expiryDaysWeek: 7,
  expiryDaysMonth: 30,
  expiryDaysQuarter: 90,
  expiryDaysYear: 365,
  maxActiveTokens: {
    pro: 5,
    team: 25,
  },
  rateLimits: {
    windowSeconds: 60,
    pro: { read: 180, write: 60 },
    team: { read: 360, write: 120 },
  },
  lastUsedThrottleMs: 900_000,
  millisecondsPerDay: 86_400_000,
  requestBytes: 16_384,
} as const

/** Selectable token expiration windows in days; non-expiring tokens are disallowed. */
export const API_TOKEN_EXPIRY_DAYS = [
  API_TOKEN_POLICY.expiryDaysWeek,
  API_TOKEN_POLICY.expiryDaysMonth,
  API_TOKEN_POLICY.expiryDaysQuarter,
  API_TOKEN_POLICY.expiryDaysYear,
] as const

export type ApiTokenExpiryDays = (typeof API_TOKEN_EXPIRY_DAYS)[number]
export type ApiEligiblePlan = 'pro' | 'team'

const ROLE_RANK: Readonly<Record<OrganizationRole, number>> = {
  viewer: 0,
  editor: 1,
  admin: 2,
  owner: 3,
}

interface ScopeRequirement {
  readonly minRole: OrganizationRole
  readonly teamOnly: boolean
}

/** Authoritative role and plan prerequisites per scope (4-way live intersection). */
export const API_TOKEN_SCOPE_REQUIREMENTS: Readonly<Record<ApiTokenScope, ScopeRequirement>> = {
  'workspace:read': { minRole: 'viewer', teamOnly: false },
  'presets:read': { minRole: 'viewer', teamOnly: false },
  'presets:write': { minRole: 'editor', teamOnly: false },
  'presets:lock': { minRole: 'admin', teamOnly: true },
  'logos:read': { minRole: 'viewer', teamOnly: false },
  'logos:write': { minRole: 'editor', teamOnly: false },
  'folders:read': { minRole: 'viewer', teamOnly: false },
  'folders:write': { minRole: 'editor', teamOnly: false },
  'photos:read': { minRole: 'viewer', teamOnly: false },
  'photos:write': { minRole: 'editor', teamOnly: false },
  'photos:delete': { minRole: 'editor', teamOnly: false },
  'shares:read': { minRole: 'editor', teamOnly: false },
  'shares:write': { minRole: 'editor', teamOnly: false },
  'audit:read': { minRole: 'admin', teamOnly: true },
}

/** True when a workspace member's live role satisfies the scope's minimum role. */
export function canRoleUseScope(role: OrganizationRole, scope: ApiTokenScope): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[API_TOKEN_SCOPE_REQUIREMENTS[scope].minRole]
}

/** True when the workspace's active paid tier includes the scope. */
export function canPlanUseScope(plan: ApiEligiblePlan, scope: ApiTokenScope): boolean {
  return !API_TOKEN_SCOPE_REQUIREMENTS[scope].teamOnly || plan === 'team'
}

/** Returns all scopes permitted for the intersection of a live role and active plan. */
export function allowedScopesFor(
  role: OrganizationRole,
  plan: ApiEligiblePlan,
): readonly ApiTokenScope[] {
  return API_TOKEN_SCOPES.filter(
    (scope) => canRoleUseScope(role, scope) && canPlanUseScope(plan, scope),
  )
}

/**
 * Resolves the workspace's active, non-suspended paid tier for API access.
 * Returns `null` for Free, expired, or suspended plans.
 */
export function activeApiPlan(
  record: WorkspacePlanRecord,
  now = Date.now(),
): ApiEligiblePlan | null {
  return record.paidPlan !== null &&
    !record.paidAccessSuspended &&
    record.paidThrough !== null &&
    record.paidThrough.getTime() > now
    ? record.paidPlan
    : null
}

/** Maximum simultaneously active (non-revoked, non-expired) tokens for a plan tier. */
export function maxActiveApiTokens(plan: ApiEligiblePlan): number {
  return API_TOKEN_POLICY.maxActiveTokens[plan]
}

/** Per-token rate-limit policy for a plan tier and HTTP operation class. */
export function apiTokenRateLimit(
  plan: ApiEligiblePlan,
  isMutation: boolean,
): { readonly windowSeconds: number; readonly max: number } {
  const limits = API_TOKEN_POLICY.rateLimits[plan]
  return {
    windowSeconds: API_TOKEN_POLICY.rateLimits.windowSeconds,
    max: isMutation ? limits.write : limits.read,
  }
}

export const apiTokenScopeSchema = z.enum(API_TOKEN_SCOPES)
export const apiTokenStatusSchema = z.enum(['active', 'expired', 'revoked'])
export const apiEligiblePlanSchema = z.enum(['pro', 'team'])
export const apiTokenExpiryDaysSchema = z.union([
  z.literal(API_TOKEN_POLICY.expiryDaysWeek),
  z.literal(API_TOKEN_POLICY.expiryDaysMonth),
  z.literal(API_TOKEN_POLICY.expiryDaysQuarter),
  z.literal(API_TOKEN_POLICY.expiryDaysYear),
])

export const apiTokenCreateRequestSchema = z.lazy(() =>
  z
    .object({
      name: z
        .string()
        .trim()
        .min(API_TOKEN_POLICY.nameMinLength)
        .max(API_TOKEN_POLICY.nameMaxLength),
      scopes: z
        .array(apiTokenScopeSchema)
        .min(1)
        .max(API_TOKEN_SCOPES.length)
        .transform((values) => [...new Set(values)]),
      expiresInDays: apiTokenExpiryDaysSchema.default(API_TOKEN_POLICY.expiryDaysQuarter),
    })
    .strict(),
)

export type ApiTokenCreateRequest = z.infer<typeof apiTokenCreateRequestSchema>

export const apiTokenDtoSchema = z.lazy(() =>
  z
    .object({
      id: z.string().min(1),
      organizationId: z.string().min(1),
      createdByUserId: z.string().min(1),
      createdByName: z.string().min(1),
      name: z.string().min(1).max(API_TOKEN_POLICY.nameMaxLength),
      keyPrefix: z.string().min(1),
      scopes: z.array(apiTokenScopeSchema),
      expiresAt: z.iso.datetime(),
      lastUsedAt: z.iso.datetime().nullable(),
      revokedAt: z.iso.datetime().nullable(),
      createdAt: z.iso.datetime(),
      status: apiTokenStatusSchema,
    })
    .strict(),
)

export type ApiTokenDto = z.infer<typeof apiTokenDtoSchema>

export const apiTokenCreatedResponseSchema = z.lazy(() =>
  z
    .object({
      token: apiTokenDtoSchema,
      /** Returned once at creation time and never stored or retrievable again. */
      secret: z.string().min(1),
    })
    .strict(),
)

export type ApiTokenCreatedResponse = z.infer<typeof apiTokenCreatedResponseSchema>

export const apiTokenListResponseSchema = z.lazy(() =>
  z
    .object({
      tokens: z.array(apiTokenDtoSchema),
      eligiblePlan: apiEligiblePlanSchema.nullable(),
      isEnabled: z.boolean(),
      maxActiveTokens: z.number().int().nonnegative(),
      allowedScopes: z.array(apiTokenScopeSchema),
    })
    .strict(),
)

export type ApiTokenListResponse = z.infer<typeof apiTokenListResponseSchema>

export const v1WorkspaceResponseSchema = z.lazy(() =>
  z
    .object({
      organizationId: z.string().min(1),
      name: z.string().min(1),
      plan: apiEligiblePlanSchema,
      role: z.enum(ORGANIZATION_ROLES),
      scopes: z.array(apiTokenScopeSchema),
      capacity: workspaceCapacitySchema,
      usage: storageUsageSchema,
    })
    .strict(),
)

export type V1WorkspaceResponse = z.infer<typeof v1WorkspaceResponseSchema>

/** Validates an API token identifier path parameter. */
export const apiTokenIdSchema = accountIdSchema
