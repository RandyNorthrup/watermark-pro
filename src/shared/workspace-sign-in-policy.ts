/**
 * Workspace sign-in policy: a workspace owner or admin can require every
 * member's session to have been signed in with a passkey or with two-step
 * sign-in (an authenticator or backup code) before the workspace's own API
 * answers them (PLAN.md §4 Q28).
 */
import { z } from 'zod'

export const WORKSPACE_SIGN_IN_POLICY = {
  /** The request body is one boolean; anything near this size is not a policy change. */
  requestBytes: 256,
  auditAction: 'workspace.sign_in_policy_updated',
  auditTargetType: 'organization',
  /**
   * Roles that may change the policy: the roles whose access-control
   * statements include `organization: ['update']` (`./permissions`, checked by
   * a test). The route asks Better Auth for that permission; the D1 write
   * repeats the role check atomically with this list.
   */
  managerRoles: ['owner', 'admin'],
} as const

/** What a member sees about the policy of a workspace they belong to. */
export const workspaceSignInPolicySchema = z.lazy(() =>
  z.object({
    requiresStrongSignIn: z.boolean(),
    /** The viewer's role may change the policy. */
    canManage: z.boolean(),
    /** The viewer's current session was signed in with a passkey or an authenticator or backup code. */
    meetsRequirement: z.boolean(),
  }),
)
export type WorkspaceSignInPolicy = z.infer<typeof workspaceSignInPolicySchema>

export const workspaceSignInPolicyRequestSchema = z.lazy(() =>
  z.strictObject({
    requiresStrongSignIn: z.boolean(),
  }),
)
