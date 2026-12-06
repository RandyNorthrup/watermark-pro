import { describe, expect, it } from 'vitest'

import type { WorkspacePlanRecord } from '../shared/plans'
import {
  apiTokenAuditMetadata,
  apiTokenToDto,
  apiTokenVerificationSecrets,
  canManageAllWorkspaceTokens,
  isApiAccessEnabledFor,
  isUserActivelyBanned,
  resolveEffectiveApiPlan,
} from './api-token-policy'
import type { ApiTokenRecord } from './api-token-store'

const NOW = Date.UTC(2026, 11, 5, 12, 0, 0)
const HOUR_MS = 3_600_000

function plan(overrides: Partial<WorkspacePlanRecord> = {}): WorkspacePlanRecord {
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

function tokenRecord(overrides: Partial<ApiTokenRecord> = {}): ApiTokenRecord {
  return {
    id: 'tok-1',
    organizationId: 'org-1',
    createdByUserId: 'user-1',
    createdByName: 'Alice',
    name: 'Cursor MCP',
    keyId: 'abcdefghijkl',
    keyPrefix: 'lf_test_abcdef...',
    secretHash: 'never-exposed',
    scopes: ['workspace:read', 'presets:read'],
    expiresAt: new Date(NOW + HOUR_MS),
    lastUsedAt: null,
    revokedAt: null,
    revokedByUserId: null,
    createdAt: new Date(NOW - HOUR_MS),
    ...overrides,
  }
}

describe('API token policy helpers', () => {
  it('enforces the owner-only release switch while allowing site-owner hand-testing', () => {
    expect(isApiAccessEnabledFor(false, 'user')).toBe(false)
    expect(isApiAccessEnabledFor(false, 'admin')).toBe(false)
    expect(isApiAccessEnabledFor(false, null)).toBe(false)
    expect(isApiAccessEnabledFor(false, 'owner')).toBe(true)
    expect(isApiAccessEnabledFor(true, 'user')).toBe(true)
  })

  it('resolves Pro/Team plans and allows site-owner private workspaces while blocking Free/expired/suspended', () => {
    const pro = plan({ paidPlan: 'pro', paidThrough: new Date(NOW + HOUR_MS) })
    const team = plan({ kind: 'shared', paidPlan: 'team', paidThrough: new Date(NOW + HOUR_MS) })
    const expired = plan({ paidPlan: 'pro', paidThrough: new Date(NOW - 1) })
    const suspended = plan({
      paidPlan: 'pro',
      paidThrough: new Date(NOW + HOUR_MS),
      paidAccessSuspended: true,
    })
    const privateWorkspace = plan({ basePlan: 'private' })

    expect(resolveEffectiveApiPlan(null, 'owner', NOW)).toBeNull()
    expect(resolveEffectiveApiPlan(plan(), 'user', NOW)).toBeNull()
    expect(resolveEffectiveApiPlan(plan(), 'owner', NOW)).toBeNull()
    expect(resolveEffectiveApiPlan(pro, 'user', NOW)).toBe('pro')
    expect(resolveEffectiveApiPlan(team, 'user', NOW)).toBe('team')
    expect(resolveEffectiveApiPlan(expired, 'user', NOW)).toBeNull()
    expect(resolveEffectiveApiPlan(suspended, 'user', NOW)).toBeNull()
    expect(resolveEffectiveApiPlan(privateWorkspace, 'user', NOW)).toBeNull()
    expect(resolveEffectiveApiPlan(privateWorkspace, 'owner', NOW)).toBe('team')
  })

  it('tracks workspace-wide token authority, active bans, DTO statuses, and audit provenance', () => {
    expect(canManageAllWorkspaceTokens('owner')).toBe(true)
    expect(canManageAllWorkspaceTokens('admin')).toBe(true)
    expect(canManageAllWorkspaceTokens('editor')).toBe(false)
    expect(canManageAllWorkspaceTokens('viewer')).toBe(false)

    expect(isUserActivelyBanned(false, null, NOW)).toBe(false)
    expect(isUserActivelyBanned(true, null, NOW)).toBe(true)
    expect(isUserActivelyBanned(true, new Date(NOW + HOUR_MS), NOW)).toBe(true)
    expect(isUserActivelyBanned(true, new Date(NOW - 1), NOW)).toBe(false)

    const active = apiTokenToDto(tokenRecord(), NOW)
    expect(active.status).toBe('active')
    expect(active).not.toHaveProperty('secretHash')
    expect(active).not.toHaveProperty('keyId')
    const expired = tokenRecord({ expiresAt: new Date(NOW) })
    const revoked = tokenRecord({ revokedAt: new Date(NOW - 1) })
    expect(apiTokenToDto(expired, NOW).status).toBe('expired')
    expect(apiTokenToDto(revoked, NOW).status).toBe('revoked')

    expect(
      apiTokenAuditMetadata(
        { tokenId: 'tok-1', keyPrefix: 'lf_test_abcdef...' },
        { name: 'Signature' },
      ),
    ).toEqual({
      name: 'Signature',
      via: 'api_token',
      tokenId: 'tok-1',
      keyPrefix: 'lf_test_abcdef...',
    })
  })

  it('builds key-separated verification secret rings with rotation support', () => {
    const fallback = apiTokenVerificationSecrets({ BETTER_AUTH_SECRET: 'fallback-secret' })
    expect(fallback).toEqual({ signing: 'fallback-secret', verification: ['fallback-secret'] })

    const dedicated = apiTokenVerificationSecrets({
      BETTER_AUTH_SECRET: 'fallback-secret',
      API_TOKEN_SECRET: 'primary-secret',
    })
    expect(dedicated).toEqual({ signing: 'primary-secret', verification: ['primary-secret'] })

    const rotating = apiTokenVerificationSecrets({
      BETTER_AUTH_SECRET: 'fallback-secret',
      API_TOKEN_SECRET: 'primary-secret',
      API_TOKEN_PREVIOUS_SECRET: 'previous-secret',
    })
    expect(rotating).toEqual({
      signing: 'primary-secret',
      verification: ['primary-secret', 'previous-secret'],
    })
  })
})
