/**
 * Storage side of account deletion. Deletion never removes stored files
 * directly: every photo, thumbnail and logo key of the personal workspace is
 * queued as an upload cleanup reservation in the same D1 batch that removes
 * the records, and the scheduled cleanup empties storage and then retires the
 * workspace row (see `release` in the D1 upload store).
 */

/** The workspaces an account's deletion would affect. */
export interface AccountDeletionScope {
  /** The account's personal workspace, or null when it never had one. */
  personalWorkspaceId: string | null
  /** Members of the personal workspace other than the account itself. */
  personalWorkspaceGuests: number
  /** Shared workspaces where this account is the only owner, with their member counts. */
  soleOwnedWorkspaces: { organizationId: string; members: number }[]
}

/** What one deletion removes, decided after the policy checks passed. */
export interface AccountDeletionPlan {
  userId: string
  /** The ban reason that must still hold, so a concurrent moderator change aborts the batch. */
  banReason: string | null
  personalWorkspaceId: string | null
  /** Empty shared workspaces this account alone owns and alone belongs to. */
  removableWorkspaceIds: readonly string[]
}

export interface AccountDeletionStore {
  scope(userId: string): Promise<AccountDeletionScope>
  /**
   * Re-checks the plan and applies it in one batch: personal content is
   * queued for storage cleanup and its records removed, personal sharing
   * links revoked, and the removable shared workspaces deleted. False when
   * anything changed since the plan was made; then nothing is applied.
   */
  stage(plan: AccountDeletionPlan): Promise<boolean>
}
