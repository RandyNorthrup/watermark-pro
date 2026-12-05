import { WORKSPACE_SIGN_IN_POLICY } from '../../shared/workspace-sign-in-policy'
import type { AuditStore } from '../audit'
import type { WorkspacePolicyStore } from '../workspace-policy-store'

interface PolicyTables {
  user: {
    id?: string
    name?: string
    emailVerified?: boolean
    banned?: boolean | null
    twoFactorEnabled?: boolean | null
  }[]
  member: { organizationId: string; userId: string; role: string }[]
  passkey: { userId?: string }[]
}

const managerRoles: readonly string[] = WORKSPACE_SIGN_IN_POLICY.managerRoles

/** Reads the same tables real Better Auth writes in the Node harness (two-factor, passkeys). */
export function createMemoryWorkspacePolicyStore(
  tables: PolicyTables,
  audit: Pick<AuditStore, 'append'>,
): WorkspacePolicyStore {
  const requiring = new Set<string>()
  const hasStrongSignIn = (userId: string) =>
    tables.user.some((entry) => entry.id === userId && entry.twoFactorEnabled === true) ||
    tables.passkey.some((entry) => entry.userId === userId)
  const membership = (organizationId: string, userId: string) =>
    tables.member.find(
      (entry) => entry.organizationId === organizationId && entry.userId === userId,
    )
  return {
    read(organizationId, userId) {
      const found = membership(organizationId, userId)
      return Promise.resolve(
        found === undefined
          ? null
          : {
              role: found.role,
              requiresStrongSignIn: requiring.has(organizationId),
              meetsStrongSignIn: hasStrongSignIn(userId),
            },
      )
    },
    refusesSignIn(organizationId, userId) {
      return Promise.resolve(requiring.has(organizationId) && !hasStrongSignIn(userId))
    },
    async setStrongSignIn(organizationId, actorId, requiresStrongSignIn) {
      const actor = tables.user.find(
        (entry) => entry.id === actorId && entry.emailVerified === true && entry.banned !== true,
      )
      if (
        actor === undefined ||
        !managerRoles.includes(membership(organizationId, actorId)?.role ?? '') ||
        requiring.has(organizationId) === requiresStrongSignIn ||
        (requiresStrongSignIn && !hasStrongSignIn(actorId))
      )
        return false
      if (requiresStrongSignIn) requiring.add(organizationId)
      else requiring.delete(organizationId)
      await audit.append({
        organizationId,
        actorUserId: actorId,
        actorName: actor.name ?? '',
        action: WORKSPACE_SIGN_IN_POLICY.auditAction,
        targetType: WORKSPACE_SIGN_IN_POLICY.auditTargetType,
        targetId: organizationId,
        metadata: { requiresStrongSignIn },
      })
      return true
    },
  }
}
