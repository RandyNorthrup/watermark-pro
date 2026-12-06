import {
  MEMBERSHIP_COHORT,
  privateInvitationBudgetSchema,
  SITE_INVITATION_POLICY,
  type MembershipCohort,
} from '../../shared/api-accounts'
import {
  PRIVATE_PLAN_CAPACITY,
  WORKSPACE_CREATION_KIND,
  type WorkspaceCreationKind,
} from '../../shared/plans'
import { canManageSite, SITE_ROLE, type AssignableSiteRole } from '../../shared/site-roles'
import type { AccountStore, ReferralLinkRecord, SiteInvitationRecord } from '../account-store'
import { apiErrors } from '../errors'
import { referralAdmissionHash, resolveReferralToken } from '../referral'
import type { SigningSecretRing } from '../secrets'

interface AccountTables {
  user: {
    id?: string
    email?: string
    role?: string | null
    emailVerified?: boolean
    banned?: boolean | null
    membershipCohort?: MembershipCohort
  }[]
  organization: {
    id: string
    name: string
    slug: string
    createdAt: Date
    creationOwnerId?: string | null
    creationKind?: WorkspaceCreationKind
  }[]
  member: { id: string; organizationId: string; userId: string; role: string; createdAt: Date }[]
}

/** Real auth tables remain shared with Better Auth; only D1 persistence is replaced. */
export function createMemoryAccountStore(
  tables: AccountTables,
  referralSecrets?: SigningSecretRing,
): AccountStore {
  const invitations = new Map<string, SiteInvitationRecord>()
  const referralLinks = new Map<string, ReferralLinkRecord>()
  const workspaces = new Map<string, string>()
  const owner = { id: null as string | null }
  const ownerId = () => {
    owner.id ??= tables.user.find((user) => user.role === SITE_ROLE.owner)?.id ?? null
    return owner.id
  }
  const canInvite = (id: string, role: AssignableSiteRole = SITE_ROLE.user) =>
    tables.user.some(
      (user) =>
        user.id === id &&
        user.membershipCohort === MEMBERSHIP_COHORT.private &&
        user.emailVerified === true &&
        user.banned !== true &&
        (role === SITE_ROLE.user ||
          (canManageSite(user.role) &&
            ownerId() !== null &&
            (user.role !== SITE_ROLE.owner || user.id === ownerId()))),
    )
  const isPending = (record: SiteInvitationRecord) =>
    record.acceptedAt === null &&
    record.revokedAt === null &&
    record.expiresAt.getTime() > Date.now() &&
    canInvite(record.inviterId, record.role)
  async function findActiveReferral(tokenHash: string): Promise<ReferralLinkRecord | null> {
    const link = referralLinks
      .values()
      .find(
        (record) =>
          record.tokenHash === tokenHash && record.revokedAt === null && canInvite(record.userId),
      )
    if (link === undefined) return null
    if (
      referralSecrets !== undefined &&
      (await resolveReferralToken(referralSecrets, link.userId, link.nonce, link.tokenHash)) ===
        null
    ) {
      return null
    }
    return link
  }
  const hasCapacity = (id: string) =>
    invitations
      .values()
      .filter(
        (record) =>
          record.inviterId === id &&
          record.grantVersion === SITE_INVITATION_POLICY.grantVersion &&
          (record.acceptedAt !== null ||
            (record.revokedAt === null && record.expiresAt.getTime() > Date.now())),
      )
      .toArray().length < SITE_INVITATION_POLICY.newAdmissions
  return {
    activateAccount(userId, cohort) {
      const candidate = tables.user.find(
        (user) => user.id === userId && user.membershipCohort === MEMBERSHIP_COHORT.pending,
      )
      if (candidate === undefined) throw new Error('Account admission was not activated')
      candidate.membershipCohort = cohort
      return Promise.resolve()
    },
    siteOwnerId() {
      return Promise.resolve(ownerId())
    },
    invitationBudget(inviterId) {
      const records = invitations
        .values()
        .filter(
          (record) =>
            record.inviterId === inviterId &&
            record.grantVersion === SITE_INVITATION_POLICY.grantVersion,
        )
        .toArray()
      const used = records.filter((record) => record.acceptedAt !== null).length
      const reserved = records.filter(
        (record) =>
          record.acceptedAt === null &&
          record.revokedAt === null &&
          record.expiresAt.getTime() > Date.now(),
      ).length
      return Promise.resolve(
        privateInvitationBudgetSchema.parse({
          limit: SITE_INVITATION_POLICY.newAdmissions,
          used,
          reserved,
          available: SITE_INVITATION_POLICY.newAdmissions - used - reserved,
        }),
      )
    },
    createInvitation(record) {
      if (!canInvite(record.inviterId, record.role) || !hasCapacity(record.inviterId))
        return Promise.resolve(false)
      const recent = invitations
        .values()
        .filter(
          (candidate) =>
            candidate.inviterId === record.inviterId &&
            candidate.referralId == null &&
            candidate.createdAt.getTime() > Date.now() - SITE_INVITATION_POLICY.sendWindowMs,
        )
        .toArray()
      if (recent.length >= SITE_INVITATION_POLICY.sendsPerWindow) return Promise.resolve(false)
      invitations.set(record.id, { ...record, grantVersion: SITE_INVITATION_POLICY.grantVersion })
      return Promise.resolve(true)
    },
    listInvitations(inviterId) {
      return Promise.resolve(
        invitations
          .values()
          .filter((record) => record.inviterId === inviterId && record.referralId == null)
          .toArray()
          .toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(0, SITE_INVITATION_POLICY.listLimit),
      )
    },
    async pendingInvitation(tokenHash, email) {
      const normalizedEmail = email.toLowerCase()
      const direct = invitations
        .values()
        .find(
          (record) =>
            record.tokenHash === tokenHash &&
            record.email === normalizedEmail &&
            record.referralId == null &&
            isPending(record),
        )
      if (direct !== undefined) return direct
      const link = await findActiveReferral(tokenHash)
      if (link === null) return null
      const reservedHash = await referralAdmissionHash(tokenHash, normalizedEmail)
      const existing = invitations.values().find((record) => record.tokenHash === reservedHash)
      if (existing !== undefined && isPending(existing)) return existing
      if (existing !== undefined && (existing.acceptedAt !== null || existing.revokedAt !== null))
        return null
      if (!hasCapacity(link.userId)) return null
      const recent = invitations
        .values()
        .filter(
          (record) =>
            record.inviterId === link.userId &&
            record.referralId != null &&
            record.createdAt.getTime() > Date.now() - SITE_INVITATION_POLICY.referralWindowMs,
        )
        .toArray()
      if (recent.length >= SITE_INVITATION_POLICY.referralsPerDay) return null
      const record: SiteInvitationRecord = {
        id: existing?.id ?? crypto.randomUUID(),
        inviterId: link.userId,
        email: normalizedEmail,
        role: SITE_ROLE.user,
        tokenHash: reservedHash,
        referralId: link.id,
        grantVersion: SITE_INVITATION_POLICY.grantVersion,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + SITE_INVITATION_POLICY.expiresInMs),
        acceptedAt: null,
        acceptedUserId: null,
        revokedAt: null,
      }
      invitations.set(record.id, record)
      return record
    },
    async acceptInvitation(tokenHash, email, userId) {
      const activeReferral = await findActiveReferral(tokenHash)
      const hashes = new Set(
        activeReferral === null
          ? [tokenHash]
          : [tokenHash, await referralAdmissionHash(tokenHash, email)],
      )
      const record = invitations
        .values()
        .find(
          (candidate) =>
            hashes.has(candidate.tokenHash) &&
            candidate.email === email.toLowerCase() &&
            isPending(candidate),
        )
      if (record !== undefined) {
        const invitee = tables.user.find(
          (user) =>
            user.id === userId &&
            user.membershipCohort === MEMBERSHIP_COHORT.pending &&
            user.email?.toLowerCase() === email.toLowerCase() &&
            (user.role ?? SITE_ROLE.user) === SITE_ROLE.user,
        )
        if (invitee === undefined) return false
        invitee.role = record.role
        invitee.membershipCohort = MEMBERSHIP_COHORT.private
        record.acceptedAt = new Date()
        record.acceptedUserId = userId
        return true
      }
      return false
    },
    revokeInvitation(inviterId, id) {
      const record = invitations.get(id)
      if (record?.inviterId !== inviterId || !isPending(record)) return Promise.resolve(false)
      record.revokedAt = new Date()
      return Promise.resolve(true)
    },
    revokePendingAdmissions(inviterId) {
      for (const record of invitations.values())
        if (
          record.inviterId === inviterId &&
          record.acceptedAt === null &&
          record.revokedAt === null
        )
          record.revokedAt = new Date()
      const link = referralLinks.get(inviterId)
      if (link !== undefined) link.revokedAt = new Date()
      return Promise.resolve()
    },
    revokePendingAdministratorAdmissions(inviterId) {
      for (const record of invitations.values())
        if (
          record.inviterId === inviterId &&
          record.role === SITE_ROLE.admin &&
          record.acceptedAt === null &&
          record.revokedAt === null
        )
          record.revokedAt = new Date()
      return Promise.resolve()
    },
    ensurePrivateWorkspace(userId) {
      const organizationId = `personal-${userId}`
      // Mirrors D1: a banned (or being-deleted) account gets no workspace.
      if (tables.user.every((person) => person.id !== userId || person.banned === true))
        return Promise.reject(apiErrors.forbidden())
      if (!workspaces.has(userId)) {
        tables.organization.push({
          id: organizationId,
          name: 'My workspace',
          slug: organizationId,
          createdAt: new Date(),
          creationOwnerId: userId,
          creationKind: WORKSPACE_CREATION_KIND.personal,
        })
        tables.member.push({
          id: organizationId,
          organizationId,
          userId,
          role: 'owner',
          createdAt: new Date(),
        })
        workspaces.set(userId, organizationId)
      }
      return Promise.resolve(organizationId)
    },
    canCreateSharedWorkspace(userId) {
      const isEligible = tables.user.some(
        (person) =>
          person.id === userId &&
          person.membershipCohort === MEMBERSHIP_COHORT.private &&
          person.emailVerified === true &&
          person.banned !== true,
      )
      const created = tables.organization.filter(
        (workspace) =>
          workspace.creationOwnerId === userId &&
          (workspace.creationKind === WORKSPACE_CREATION_KIND.shared ||
            workspace.creationKind === WORKSPACE_CREATION_KIND.historical),
      ).length
      return Promise.resolve(isEligible && created < PRIVATE_PLAN_CAPACITY.sharedWorkspaces)
    },
    isPrivateWorkspace(organizationId) {
      return Promise.resolve(workspaces.values().toArray().includes(organizationId))
    },
    findReferralLink(userId) {
      return Promise.resolve(referralLinks.get(userId) ?? null)
    },
    saveReferralLink(record, shouldReplace) {
      if (shouldReplace) {
        for (const admission of invitations.values())
          if (
            admission.inviterId === record.userId &&
            admission.referralId != null &&
            admission.acceptedAt === null &&
            admission.revokedAt === null
          )
            admission.revokedAt = new Date()
      }
      if (shouldReplace || !referralLinks.has(record.userId))
        referralLinks.set(record.userId, record)
      const saved = referralLinks.get(record.userId)
      if (saved === undefined) throw new Error('Referral link not saved')
      return Promise.resolve(saved)
    },
    revokeReferralLink(userId) {
      const record = referralLinks.get(userId)
      if (record !== undefined) record.revokedAt = new Date()
      for (const admission of invitations.values())
        if (
          admission.inviterId === userId &&
          admission.referralId != null &&
          admission.acceptedAt === null &&
          admission.revokedAt === null
        )
          admission.revokedAt = new Date()
      return Promise.resolve()
    },
    referralAcceptedAccounts(userId) {
      return Promise.resolve(
        invitations
          .values()
          .filter(
            (record) =>
              record.inviterId === userId &&
              record.referralId != null &&
              record.acceptedAt !== null,
          )
          .toArray().length,
      )
    },
    statistics() {
      return Promise.resolve({
        users: tables.user.length,
        verifiedUsers: tables.user.filter((record) => record.emailVerified === true).length,
        pendingInvitations: invitations
          .values()
          .filter((record) => isPending(record))
          .toArray().length,
        acceptedInvitations: invitations
          .values()
          .filter((record) => record.acceptedAt !== null)
          .toArray().length,
      })
    },
  }
}
