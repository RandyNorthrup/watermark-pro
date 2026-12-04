/**
 * The personal data export: everything Lumafoil keeps about one account, as a
 * single JSON document the person downloads from Account settings. Secrets are
 * never included (password hashes, tokens, passkey public keys, invitation
 * token hashes, encrypted provider tokens); the content of workspaces
 * (photos, watermarks, logos) is downloaded from the gallery and library.
 */
export const ACCOUNT_EXPORT_FORMAT = 'lumafoil-account-export'
export const ACCOUNT_EXPORT_VERSION = 1

/** Dates are ISO 8601 strings; absent values are null. */
type Instant = string
type OptionalInstant = string | null

export interface AccountExport {
  format: typeof ACCOUNT_EXPORT_FORMAT
  version: typeof ACCOUNT_EXPORT_VERSION
  exportedAt: Instant
  profile: {
    id: string
    name: string
    email: string
    emailVerified: boolean
    image: string | null
    locale: string | null
    siteRole: string | null
    membershipCohort: string | null
    twoFactorEnabled: boolean
    createdAt: Instant
    updatedAt: Instant
  }
  signInMethods: { provider: string; createdAt: Instant }[]
  passkeys: {
    name: string | null
    deviceType: string
    backedUp: boolean
    createdAt: OptionalInstant
  }[]
  sessions: {
    createdAt: Instant
    updatedAt: Instant
    expiresAt: Instant
    ipAddress: string | null
    userAgent: string | null
  }[]
  workspaces: {
    id: string
    name: string
    slug: string
    kind: string | null
    role: string
    joinedAt: Instant
  }[]
  workspaceInvitationsSent: {
    workspaceId: string
    email: string
    role: string | null
    status: string
    createdAt: OptionalInstant
    expiresAt: Instant
  }[]
  workspaceInvitationsReceived: {
    workspaceId: string
    role: string | null
    status: string
    createdAt: OptionalInstant
    expiresAt: Instant
  }[]
  /** Workspace access invitations addressed to this account's email or accepted by it. */
  workspaceAccessReceived: {
    workspaceId: string
    role: string
    createdAt: Instant
    expiresAt: Instant
    revokedAt: OptionalInstant
    accepted: boolean
  }[]
  workspaceAccessLinks: {
    workspaceId: string
    role: string
    email: string | null
    createdAt: Instant
    expiresAt: Instant
    revokedAt: OptionalInstant
    accepted: boolean
  }[]
  siteInvitationsSent: {
    email: string
    role: string
    createdAt: Instant
    expiresAt: Instant
    acceptedAt: OptionalInstant
    revokedAt: OptionalInstant
  }[]
  referralLink: { createdAt: Instant; revokedAt: OptionalInstant } | null
  cloudConnections: {
    provider: string
    status: string
    accountLabel: string | null
    scopes: string | null
    updatedAt: Instant
  }[]
  recentActivity: { workspaceId: string; kind: string; resourceId: string; usedAt: Instant }[]
  preferences: { recentView: string | null; guidanceSeen: { topic: string; at: Instant }[] }
  auditEntries: {
    workspaceId: string | null
    action: string
    targetType: string
    targetId: string | null
    metadata: unknown
    createdAt: Instant
  }[]
}
