import { WORKSPACE_SIGN_IN_POLICY } from '../../shared/workspace-sign-in-policy'
import type { AuditStore } from '../audit'
import { hasStrongSignIn } from '../auth/recent-authentication'
import type { WorkspacePolicyStore } from '../workspace-policy-store'

interface PolicyTables {
  user: {
    id?: string
    name?: string
    emailVerified?: boolean
    banned?: boolean | null
  }[]
  member: { organizationId: string; userId: string; role: string }[]
  session: { id?: string; userId?: string; expiresAt?: Date; strongSignInAt?: Date | null }[]
}

const managerRoles: readonly string[] = WORKSPACE_SIGN_IN_POLICY.managerRoles

/** Reads the same tables real Better Auth writes in the Node harness (members, sessions). */
export function createMemoryWorkspacePolicyStore(
  tables: PolicyTables,
  audit: Pick<AuditStore, 'append'>,
): WorkspacePolicyStore {
  const requiring = new Set<string>()
  const membership = (organizationId: string, userId: string) =>
    tables.member.find(
      (entry) => entry.organizationId === organizationId && entry.userId === userId,
    )
  const isLiveStrongSession = (sessionId: string, userId: string) =>
    tables.session.some(
      (entry) =>
        entry.id === sessionId &&
        entry.userId === userId &&
        (entry.expiresAt?.getTime() ?? 0) > Date.now() &&
        hasStrongSignIn(entry),
    )
  return {
    read(organizationId, userId) {
      const found = membership(organizationId, userId)
      return Promise.resolve(
        found === undefined
          ? null
          : { role: found.role, requiresStrongSignIn: requiring.has(organizationId) },
      )
    },
    requiresStrongSignIn(organizationId, userId) {
      return Promise.resolve(
        requiring.has(organizationId) && membership(organizationId, userId) !== undefined,
      )
    },
    async setStrongSignIn(organizationId, actor, requiresStrongSignIn) {
      const person = tables.user.find(
        (entry) =>
          entry.id === actor.userId && entry.emailVerified === true && entry.banned !== true,
      )
      if (
        person === undefined ||
        !managerRoles.includes(membership(organizationId, actor.userId)?.role ?? '') ||
        requiring.has(organizationId) === requiresStrongSignIn ||
        (requiresStrongSignIn && !isLiveStrongSession(actor.sessionId, actor.userId))
      )
        return false
      if (requiresStrongSignIn) requiring.add(organizationId)
      else requiring.delete(organizationId)
      await audit.append({
        organizationId,
        actorUserId: actor.userId,
        actorName: person.name ?? '',
        action: WORKSPACE_SIGN_IN_POLICY.auditAction,
        targetType: WORKSPACE_SIGN_IN_POLICY.auditTargetType,
        targetId: organizationId,
        metadata: { requiresStrongSignIn },
      })
      return true
    },
  }
}
