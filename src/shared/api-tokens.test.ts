import { describe, expect, it } from 'vitest'

import {
  activeApiPlan,
  allowedScopesFor,
  API_TOKEN_EXPIRY_DAYS,
  API_TOKEN_POLICY,
  API_TOKEN_SCOPES,
  apiTokenCreateRequestSchema,
  apiTokenRateLimit,
  canPlanUseScope,
  canRoleUseScope,
  maxActiveApiTokens,
} from './api-tokens'
import type { WorkspacePlanRecord } from './plans'

const NOW = Date.UTC(2026, 11, 5, 12, 0, 0)
const ONE_SECOND_MS = 1000

function planRecord(overrides: Partial<WorkspacePlanRecord> = {}): WorkspacePlanRecord {
  return {
    organizationId: 'org-1',
    kind: 'personal',
    basePlan: 'free',
    baseMemberLimit: 1,
    retainedMemberLimit: 1,
    paidPlan: null,
    paidThrough: null,
    paidAccessSuspended: false,
    revision: 0,
    ...overrides,
  }
}

describe('API token scope and role eligibility', () => {
  it('restricts viewers to read-only non-audit scopes', () => {
    expect(allowedScopesFor('viewer', 'pro')).toEqual([
      'workspace:read',
      'presets:read',
      'logos:read',
      'folders:read',
      'photos:read',
    ])
    expect(allowedScopesFor('viewer', 'team')).toEqual([
      'workspace:read',
      'presets:read',
      'logos:read',
      'folders:read',
      'photos:read',
    ])
    expect(canRoleUseScope('viewer', 'presets:write')).toBe(false)
    expect(canRoleUseScope('viewer', 'shares:read')).toBe(false)
    expect(canRoleUseScope('viewer', 'audit:read')).toBe(false)
  })

  it('grants editors content and share scopes without lock or audit authority', () => {
    expect(canRoleUseScope('editor', 'presets:write')).toBe(true)
    expect(canRoleUseScope('editor', 'photos:write')).toBe(true)
    expect(canRoleUseScope('editor', 'photos:delete')).toBe(true)
    expect(canRoleUseScope('editor', 'shares:write')).toBe(true)
    expect(canRoleUseScope('editor', 'presets:lock')).toBe(false)
    expect(canRoleUseScope('editor', 'audit:read')).toBe(false)
  })

  it('reserves presets:lock and audit:read for Team owners and admins', () => {
    expect(canPlanUseScope('pro', 'presets:lock')).toBe(false)
    expect(canPlanUseScope('pro', 'audit:read')).toBe(false)
    expect(canPlanUseScope('team', 'presets:lock')).toBe(true)
    expect(canPlanUseScope('team', 'audit:read')).toBe(true)
    expect(allowedScopesFor('owner', 'team')).toEqual([...API_TOKEN_SCOPES])
    expect(allowedScopesFor('admin', 'team')).toEqual([...API_TOKEN_SCOPES])
    expect(allowedScopesFor('owner', 'pro')).not.toContain('audit:read')
    expect(allowedScopesFor('owner', 'pro')).not.toContain('presets:lock')
  })
})

describe('API token plan eligibility and quotas', () => {
  it('allows only active, non-suspended Pro and Team plans', () => {
    const activePro = planRecord({ paidPlan: 'pro', paidThrough: new Date(NOW + ONE_SECOND_MS) })
    const activeTeam = planRecord({
      kind: 'shared',
      paidPlan: 'team',
      paidThrough: new Date(NOW + ONE_SECOND_MS),
    })
    const expiredPro = planRecord({ paidPlan: 'pro', paidThrough: new Date(NOW) })
    const suspendedPro = planRecord({
      paidPlan: 'pro',
      paidThrough: new Date(NOW + ONE_SECOND_MS),
      paidAccessSuspended: true,
    })
    expect(activeApiPlan(planRecord(), NOW)).toBeNull()
    expect(activeApiPlan(activePro, NOW)).toBe('pro')
    expect(activeApiPlan(activeTeam, NOW)).toBe('team')
    expect(activeApiPlan(expiredPro, NOW)).toBeNull()
    expect(activeApiPlan(suspendedPro, NOW)).toBeNull()
  })

  it('applies distinct active token and rate limits for Pro and Team', () => {
    expect(maxActiveApiTokens('pro')).toBe(5)
    expect(maxActiveApiTokens('team')).toBe(25)
    expect(apiTokenRateLimit('pro', false)).toEqual({ windowSeconds: 60, max: 180 })
    expect(apiTokenRateLimit('pro', true)).toEqual({ windowSeconds: 60, max: 60 })
    expect(apiTokenRateLimit('team', false)).toEqual({ windowSeconds: 60, max: 360 })
    expect(apiTokenRateLimit('team', true)).toEqual({ windowSeconds: 60, max: 120 })
  })
})

describe('apiTokenCreateRequestSchema', () => {
  it('defaults expiry to 90 days, trims names, and deduplicates scopes', () => {
    const parsed = apiTokenCreateRequestSchema.parse({
      name: '  Studio MCP Agent  ',
      scopes: ['presets:read', 'photos:write', 'presets:read'],
    })
    expect(parsed).toEqual({
      name: 'Studio MCP Agent',
      scopes: ['presets:read', 'photos:write'],
      expiresInDays: API_TOKEN_POLICY.expiryDaysQuarter,
    })
  })

  it('accepts each permitted expiry window and rejects non-expiring or unsupported windows', () => {
    for (const days of API_TOKEN_EXPIRY_DAYS) {
      expect(
        apiTokenCreateRequestSchema.safeParse({
          name: 'Agent',
          scopes: ['workspace:read'],
          expiresInDays: days,
        }).success,
      ).toBe(true)
    }
    for (const invalid of [0, 1, 14, 180, 999, null]) {
      expect(
        apiTokenCreateRequestSchema.safeParse({
          name: 'Agent',
          scopes: ['workspace:read'],
          expiresInDays: invalid,
        }).success,
      ).toBe(false)
    }
  })

  it('rejects empty names, empty scopes, unknown scopes, and extra properties', () => {
    expect(
      apiTokenCreateRequestSchema.safeParse({
        name: ' '.repeat(3),
        scopes: ['workspace:read'],
      }).success,
    ).toBe(false)
    expect(apiTokenCreateRequestSchema.safeParse({ name: 'Agent', scopes: [] }).success).toBe(false)
    expect(
      apiTokenCreateRequestSchema.safeParse({ name: 'Agent', scopes: ['admin:all'] }).success,
    ).toBe(false)
    expect(
      apiTokenCreateRequestSchema.safeParse({
        name: 'Agent',
        scopes: ['workspace:read'],
        extra: true,
      }).success,
    ).toBe(false)
  })
})
