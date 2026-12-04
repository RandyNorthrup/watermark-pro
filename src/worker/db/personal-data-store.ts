/**
 * Builds the personal data export from D1: one read per table, every row
 * selected by the account's own id (or, for invitations addressed to it, its
 * email). Columns holding secrets are never selected.
 */
import { and, asc, desc, eq, isNull, or } from 'drizzle-orm'

import {
  ACCOUNT_EXPORT_FORMAT,
  ACCOUNT_EXPORT_VERSION,
  type AccountExport,
} from '../../shared/account-export'
import type { PersonalDataStore } from '../personal-data-store'
import type { Database } from './client'
import {
  account,
  auditLog,
  cloudConnection,
  guidanceClaim,
  invitation,
  member,
  organization,
  passkey,
  recentActivity,
  recentViewPreference,
  referralLink,
  session,
  siteInvitation,
  user,
  workspaceAccessLink,
} from './schema'

function instant(value: Date): string {
  return value.toISOString()
}

function optionalInstant(value: Date | null): string | null {
  return value === null ? null : value.toISOString()
}

export function createDrizzlePersonalDataStore(db: Database): PersonalDataStore {
  return {
    async exportFor(userId, now) {
      const [profile] = await db.select().from(user).where(eq(user.id, userId))
      if (profile === undefined) return null
      // Access invitations sent to this account; unaddressed links belong to their creators.
      const addressedToAccount = or(
        eq(workspaceAccessLink.email, profile.email),
        eq(workspaceAccessLink.acceptedUserId, userId),
      )
      // Admissions sent by hand; referral-link admissions are covered by `referralLink`.
      const directSiteInvitations = and(
        eq(siteInvitation.inviterId, userId),
        isNull(siteInvitation.referralId),
      )
      const [
        methods,
        keys,
        sessions,
        memberships,
        sent,
        received,
        links,
        accessReceived,
        siteInvitations,
        referrals,
        connections,
        recents,
        views,
        guidance,
        audit,
      ] = await Promise.all([
        db
          .select({ provider: account.providerId, createdAt: account.createdAt })
          .from(account)
          .where(eq(account.userId, userId)),
        db
          .select({
            name: passkey.name,
            deviceType: passkey.deviceType,
            backedUp: passkey.backedUp,
            createdAt: passkey.createdAt,
          })
          .from(passkey)
          .where(eq(passkey.userId, userId)),
        db
          .select({
            createdAt: session.createdAt,
            updatedAt: session.updatedAt,
            expiresAt: session.expiresAt,
            ipAddress: session.ipAddress,
            userAgent: session.userAgent,
          })
          .from(session)
          .where(eq(session.userId, userId))
          .orderBy(desc(session.updatedAt)),
        db
          .select({
            id: organization.id,
            name: organization.name,
            slug: organization.slug,
            kind: organization.creationKind,
            role: member.role,
            joinedAt: member.createdAt,
          })
          .from(member)
          .innerJoin(organization, eq(organization.id, member.organizationId))
          .where(eq(member.userId, userId))
          .orderBy(asc(member.createdAt)),
        db
          .select({
            workspaceId: invitation.organizationId,
            email: invitation.email,
            role: invitation.role,
            status: invitation.status,
            createdAt: invitation.createdAt,
            expiresAt: invitation.expiresAt,
          })
          .from(invitation)
          .where(eq(invitation.inviterId, userId)),
        db
          .select({
            workspaceId: invitation.organizationId,
            role: invitation.role,
            status: invitation.status,
            createdAt: invitation.createdAt,
            expiresAt: invitation.expiresAt,
          })
          .from(invitation)
          .where(eq(invitation.email, profile.email)),
        db
          .select({
            workspaceId: workspaceAccessLink.organizationId,
            role: workspaceAccessLink.role,
            email: workspaceAccessLink.email,
            createdAt: workspaceAccessLink.createdAt,
            expiresAt: workspaceAccessLink.expiresAt,
            revokedAt: workspaceAccessLink.revokedAt,
            acceptedUserId: workspaceAccessLink.acceptedUserId,
          })
          .from(workspaceAccessLink)
          .where(eq(workspaceAccessLink.createdBy, userId)),
        db
          .select({
            workspaceId: workspaceAccessLink.organizationId,
            role: workspaceAccessLink.role,
            createdAt: workspaceAccessLink.createdAt,
            expiresAt: workspaceAccessLink.expiresAt,
            revokedAt: workspaceAccessLink.revokedAt,
            acceptedUserId: workspaceAccessLink.acceptedUserId,
          })
          .from(workspaceAccessLink)
          .where(addressedToAccount),
        db
          .select({
            email: siteInvitation.email,
            role: siteInvitation.role,
            createdAt: siteInvitation.createdAt,
            expiresAt: siteInvitation.expiresAt,
            acceptedAt: siteInvitation.acceptedAt,
            revokedAt: siteInvitation.revokedAt,
          })
          .from(siteInvitation)
          .where(directSiteInvitations),
        db
          .select({ createdAt: referralLink.createdAt, revokedAt: referralLink.revokedAt })
          .from(referralLink)
          .where(eq(referralLink.userId, userId)),
        db
          .select({
            provider: cloudConnection.provider,
            status: cloudConnection.status,
            accountLabel: cloudConnection.accountLabel,
            scopes: cloudConnection.scopes,
            updatedAt: cloudConnection.updatedAt,
          })
          .from(cloudConnection)
          .where(eq(cloudConnection.userId, userId)),
        db
          .select({
            workspaceId: recentActivity.organizationId,
            kind: recentActivity.kind,
            resourceId: recentActivity.resourceId,
            usedAt: recentActivity.usedAt,
          })
          .from(recentActivity)
          .where(eq(recentActivity.userId, userId))
          .orderBy(desc(recentActivity.usedAt)),
        db
          .select({ view: recentViewPreference.view })
          .from(recentViewPreference)
          .where(eq(recentViewPreference.userId, userId)),
        db
          .select({ topic: guidanceClaim.topic, claimedAt: guidanceClaim.claimedAt })
          .from(guidanceClaim)
          .where(eq(guidanceClaim.userId, userId)),
        db
          .select({
            workspaceId: auditLog.organizationId,
            action: auditLog.action,
            targetType: auditLog.targetType,
            targetId: auditLog.targetId,
            metadata: auditLog.metadata,
            createdAt: auditLog.createdAt,
          })
          .from(auditLog)
          .where(eq(auditLog.actorUserId, userId))
          .orderBy(asc(auditLog.createdAt)),
      ])
      const [referral] = referrals
      const [view] = views
      const document: AccountExport = {
        format: ACCOUNT_EXPORT_FORMAT,
        version: ACCOUNT_EXPORT_VERSION,
        exportedAt: instant(now),
        profile: {
          id: profile.id,
          name: profile.name,
          email: profile.email,
          emailVerified: profile.emailVerified,
          image: profile.image,
          locale: profile.locale,
          siteRole: profile.role,
          membershipCohort: profile.membershipCohort,
          twoFactorEnabled: profile.twoFactorEnabled === true,
          createdAt: instant(profile.createdAt),
          updatedAt: instant(profile.updatedAt),
        },
        signInMethods: methods.map((method) => ({
          provider: method.provider,
          createdAt: instant(method.createdAt),
        })),
        passkeys: keys.map((key) => ({
          name: key.name,
          deviceType: key.deviceType,
          backedUp: key.backedUp,
          createdAt: optionalInstant(key.createdAt),
        })),
        sessions: sessions.map((entry) => ({
          createdAt: instant(entry.createdAt),
          updatedAt: instant(entry.updatedAt),
          expiresAt: instant(entry.expiresAt),
          ipAddress: entry.ipAddress,
          userAgent: entry.userAgent,
        })),
        workspaces: memberships.map((entry) => ({
          id: entry.id,
          name: entry.name,
          slug: entry.slug,
          kind: entry.kind,
          role: entry.role,
          joinedAt: instant(entry.joinedAt),
        })),
        workspaceInvitationsSent: sent.map((entry) => ({
          workspaceId: entry.workspaceId,
          email: entry.email,
          role: entry.role,
          status: entry.status,
          createdAt: optionalInstant(entry.createdAt),
          expiresAt: instant(entry.expiresAt),
        })),
        workspaceInvitationsReceived: received.map((entry) => ({
          workspaceId: entry.workspaceId,
          role: entry.role,
          status: entry.status,
          createdAt: optionalInstant(entry.createdAt),
          expiresAt: instant(entry.expiresAt),
        })),
        workspaceAccessReceived: accessReceived.map((entry) => ({
          workspaceId: entry.workspaceId,
          role: entry.role,
          createdAt: instant(entry.createdAt),
          expiresAt: instant(entry.expiresAt),
          revokedAt: optionalInstant(entry.revokedAt),
          accepted: entry.acceptedUserId === userId,
        })),
        workspaceAccessLinks: links.map((entry) => ({
          workspaceId: entry.workspaceId,
          role: entry.role,
          email: entry.email,
          createdAt: instant(entry.createdAt),
          expiresAt: instant(entry.expiresAt),
          revokedAt: optionalInstant(entry.revokedAt),
          accepted: entry.acceptedUserId !== null,
        })),
        siteInvitationsSent: siteInvitations.map((entry) => ({
          email: entry.email,
          role: entry.role,
          createdAt: instant(entry.createdAt),
          expiresAt: instant(entry.expiresAt),
          acceptedAt: optionalInstant(entry.acceptedAt),
          revokedAt: optionalInstant(entry.revokedAt),
        })),
        referralLink:
          referral === undefined
            ? null
            : {
                createdAt: instant(referral.createdAt),
                revokedAt: optionalInstant(referral.revokedAt),
              },
        cloudConnections: connections.map((entry) => ({
          provider: entry.provider,
          status: entry.status,
          accountLabel: entry.accountLabel,
          scopes: entry.scopes,
          updatedAt: instant(entry.updatedAt),
        })),
        recentActivity: recents.map((entry) => ({
          workspaceId: entry.workspaceId,
          kind: entry.kind,
          resourceId: entry.resourceId,
          usedAt: instant(entry.usedAt),
        })),
        preferences: {
          recentView: view?.view ?? null,
          guidanceSeen: guidance.map((entry) => ({
            topic: entry.topic,
            at: instant(entry.claimedAt),
          })),
        },
        auditEntries: audit.map((entry) => ({
          workspaceId: entry.workspaceId,
          action: entry.action,
          targetType: entry.targetType,
          targetId: entry.targetId,
          metadata: entry.metadata,
          createdAt: instant(entry.createdAt),
        })),
      }
      return document
    },
  }
}
