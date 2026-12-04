/**
 * Personal data export over the memory auth tables Better Auth shares with
 * the Node harness. Only the auth-owned sections can be filled here; the
 * application tables (invitations, cloud, recents, audit) are proven against
 * real D1 in `routes/account-export.workers.test.ts`.
 */
import { z } from 'zod'

import {
  ACCOUNT_EXPORT_FORMAT,
  ACCOUNT_EXPORT_VERSION,
  type AccountExport,
} from '../../shared/account-export'
import type { PersonalDataStore } from '../personal-data-store'

const userRecord = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  emailVerified: z.boolean(),
  image: z.string().nullish(),
  locale: z.string().nullish(),
  role: z.string().nullish(),
  membershipCohort: z.string().nullish(),
  twoFactorEnabled: z.boolean().nullish(),
  createdAt: z.date(),
  updatedAt: z.date(),
})
const accountRecord = z.object({ userId: z.string(), providerId: z.string(), createdAt: z.date() })
const sessionRecord = z.object({
  userId: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
  expiresAt: z.date(),
  ipAddress: z.string().nullish(),
  userAgent: z.string().nullish(),
})
const memberRecord = z.object({
  userId: z.string(),
  organizationId: z.string(),
  role: z.string(),
  createdAt: z.date(),
})
const organizationRecord = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  creationKind: z.string().nullish(),
})

interface AuthTables {
  user: unknown[]
  account: unknown[]
  session: unknown[]
  member: unknown[]
  organization: unknown[]
}

function records<T>(rows: unknown[], schema: z.ZodType<T>): T[] {
  return rows.flatMap((row) => {
    const parsed = schema.safeParse(row)
    return parsed.success ? [parsed.data] : []
  })
}

function workspacesOf(userId: string, tables: AuthTables): AccountExport['workspaces'] {
  const organizations = records(tables.organization, organizationRecord)
  const workspaces: AccountExport['workspaces'] = []
  for (const entry of records(tables.member, memberRecord)) {
    if (entry.userId !== userId) continue
    const workspace = organizations.find((item) => item.id === entry.organizationId)
    if (workspace === undefined) continue
    workspaces.push({
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      kind: workspace.creationKind ?? null,
      role: entry.role,
      joinedAt: entry.createdAt.toISOString(),
    })
  }
  return workspaces
}

export function createMemoryPersonalDataStore(tables: AuthTables): PersonalDataStore {
  return {
    exportFor(userId, now) {
      const profile = records(tables.user, userRecord).find((entry) => entry.id === userId)
      if (profile === undefined) return Promise.resolve(null)
      return Promise.resolve({
        format: ACCOUNT_EXPORT_FORMAT,
        version: ACCOUNT_EXPORT_VERSION,
        exportedAt: now.toISOString(),
        profile: {
          id: profile.id,
          name: profile.name,
          email: profile.email,
          emailVerified: profile.emailVerified,
          image: profile.image ?? null,
          locale: profile.locale ?? null,
          siteRole: profile.role ?? null,
          membershipCohort: profile.membershipCohort ?? null,
          twoFactorEnabled: profile.twoFactorEnabled === true,
          createdAt: profile.createdAt.toISOString(),
          updatedAt: profile.updatedAt.toISOString(),
        },
        signInMethods: records(tables.account, accountRecord)
          .filter((entry) => entry.userId === userId)
          .map((entry) => ({
            provider: entry.providerId,
            createdAt: entry.createdAt.toISOString(),
          })),
        passkeys: [],
        sessions: records(tables.session, sessionRecord)
          .filter((entry) => entry.userId === userId)
          .map((entry) => ({
            createdAt: entry.createdAt.toISOString(),
            updatedAt: entry.updatedAt.toISOString(),
            expiresAt: entry.expiresAt.toISOString(),
            ipAddress: entry.ipAddress ?? null,
            userAgent: entry.userAgent ?? null,
          })),
        workspaces: workspacesOf(userId, tables),
        workspaceInvitationsSent: [],
        workspaceInvitationsReceived: [],
        workspaceAccessReceived: [],
        workspaceAccessLinks: [],
        siteInvitationsSent: [],
        referralLink: null,
        cloudConnections: [],
        recentActivity: [],
        preferences: { recentView: null, guidanceSeen: [] },
        auditEntries: [],
      })
    },
  }
}
