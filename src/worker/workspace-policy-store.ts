/**
 * Workspace security policy storage. D1 in production
 * (`db/workspace-policy-store.ts`); the Node harness keeps the same rules over
 * Better Auth's memory tables (`test-support/memory-workspace-policy-store.ts`).
 * Whether a session meets the policy is a property of the session
 * (`strongSignInAt`, `auth/recent-authentication.ts`), not of the account.
 */

/** A member's view of one workspace's policy. */
export interface WorkspacePolicyState {
  requiresStrongSignIn: boolean
  /** The member's workspace role. */
  role: string
}

/** The person changing the policy and the session they are using. */
export interface PolicyActor {
  userId: string
  sessionId: string
}

export interface WorkspacePolicyStore {
  /** Null when the person is not a member of the workspace. */
  read(organizationId: string, userId: string): Promise<WorkspacePolicyState | null>
  /**
   * True when the person is a member and the workspace requires strong
   * sign-in. A non-member gets false, so the route's ordinary refusal answers
   * them and the policy reveals nothing about a workspace they cannot see.
   * One query; workspace API requests from sessions without strong sign-in ask it.
   */
  requiresStrongSignIn(organizationId: string, userId: string): Promise<boolean>
  /**
   * Changes the strong sign-in requirement and appends its audit entry in one
   * atomic write. Writes only when the actor is a verified, unbanned owner or
   * admin, the value actually changes, and, when turning it on, the actor's
   * session is live and was established with strong sign-in. Resolves false
   * when any of those no longer holds.
   */
  setStrongSignIn(
    organizationId: string,
    actor: PolicyActor,
    requiresStrongSignIn: boolean,
  ): Promise<boolean>
}
