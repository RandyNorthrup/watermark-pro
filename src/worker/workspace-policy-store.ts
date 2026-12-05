/**
 * Workspace security policy storage. D1 in production
 * (`db/workspace-policy-store.ts`); the Node harness keeps the same rules over
 * Better Auth's memory tables (`test-support/memory-workspace-policy-store.ts`).
 */

/** A member's view of one workspace's policy. */
export interface WorkspacePolicyState {
  requiresStrongSignIn: boolean
  /** The member's workspace role. */
  role: string
  /** The member has two-step sign-in turned on or at least one passkey. */
  meetsStrongSignIn: boolean
}

export interface WorkspacePolicyStore {
  /** Null when the person is not a member of the workspace. */
  read(organizationId: string, userId: string): Promise<WorkspacePolicyState | null>
  /**
   * True when the workspace requires two-step sign-in or a passkey and the
   * person has neither. One query; every workspace API request asks it.
   */
  refusesSignIn(organizationId: string, userId: string): Promise<boolean>
  /**
   * Changes the strong sign-in requirement and appends its audit entry in one
   * atomic write. Writes only when the actor is a verified, unbanned owner or
   * admin, the value actually changes, and, when turning it on, the actor
   * meets it. Resolves false when any of those no longer holds.
   */
  setStrongSignIn(
    organizationId: string,
    actorId: string,
    requiresStrongSignIn: boolean,
  ): Promise<boolean>
}
