/**
 * Account deletion. Self-service deletion (`/delete-user`) and administrator
 * removal (`/admin/remove-user`) both end in Better Auth's internal user
 * deletion, which runs the `user.delete.before` database hook first; this
 * module is that hook, so both paths get the same checks and cleanup.
 *
 * Order, so a refusal changes nothing and a failure leaves a usable account:
 *  1. refusals (site owner, a personal workspace shared with others, a shared
 *     workspace this account alone owns that has members or content);
 *  2. a temporary ban with a marked reason, which stops new sign-ins, API
 *     requests, uploads and personal-workspace creation while deletion runs;
 *  3. every stored cloud connection is disconnected and revoked at its
 *     provider (provider failures are recorded, not fatal);
 *  4. one D1 batch queues every personal photo, thumbnail and logo for storage
 *     cleanup, removes their records, presets and folders, revokes personal
 *     sharing links and deletes the empty shared workspaces planned for it;
 *  5. the user row is deleted only while the marked ban still holds, which
 *     takes sessions, sign-in methods and memberships with it in the database.
 * Any failure in 3–5 lifts the temporary ban (never a moderator's ban) and
 * answers ACCOUNT_DELETION_PENDING. Sign-in methods are kept until step 5, so
 * an account that could not be deleted can still sign in and retry.
 */
import type { BetterAuthOptions } from 'better-auth'
import { APIError } from 'better-auth/api'
import { z } from 'zod'

import {
  ACCOUNT_DELETION_BAN_MS,
  ACCOUNT_DELETION_BAN_PREFIX,
  ACCOUNT_DELETION_ERROR,
} from '../../shared/constants'
import type { AccountDeletionPlan, AccountDeletionStore } from '../account-deletion-store'
import type { AccountStore } from '../account-store'
import type { AuditStore } from '../audit'
import type { CloudRevocation } from '../cloud/connections'

type UserDeleteHook = NonNullable<
  NonNullable<
    NonNullable<NonNullable<BetterAuthOptions['databaseHooks']>['user']>['delete']
  >['before']
>

export interface AccountDeletionDependencies {
  accounts: Pick<AccountStore, 'siteOwnerId'>
  deletions: AccountDeletionStore
  hasWorkspaceContent: (organizationId: string) => Promise<boolean>
  revokeCloudConnections: (userId: string) => Promise<CloudRevocation[]>
  audit: AuditStore
}

const SELF_DELETION_PATH = '/delete-user'
const ADMIN_REMOVAL_PATH = '/admin/remove-user'

const deletedUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  banned: z.boolean().nullish(),
  banReason: z.string().nullish(),
})
const actorSchema = z.object({ user: z.object({ id: z.string(), name: z.string() }) })

function pending(): APIError {
  return new APIError('SERVICE_UNAVAILABLE', {
    code: ACCOUNT_DELETION_ERROR.pending,
    message: 'Account deletion could not finish. Your account is still active; try again.',
  })
}

/** Decides what deletion removes, or refuses before anything has changed. */
export async function planAccountDeletion(
  deps: Pick<AccountDeletionDependencies, 'deletions' | 'hasWorkspaceContent'>,
  userId: string,
): Promise<Omit<AccountDeletionPlan, 'userId' | 'banReason'>> {
  const scope = await deps.deletions.scope(userId)
  if (scope.personalWorkspaceGuests > 0)
    throw new APIError('CONFLICT', {
      code: ACCOUNT_DELETION_ERROR.personalWorkspaceShared,
      message:
        'Other people have access to your personal workspace. Remove their access before deleting this account.',
    })
  if (scope.soleOwnedWorkspaces.some((workspace) => workspace.members > 1))
    throw new APIError('CONFLICT', {
      code: ACCOUNT_DELETION_ERROR.soleOwner,
      message:
        'You are the only owner of a shared workspace that has other members. Make another member an owner, or remove the members and delete the workspace, first.',
    })
  const removableWorkspaceIds = scope.soleOwnedWorkspaces.map(
    (workspace) => workspace.organizationId,
  )
  for (const organizationId of removableWorkspaceIds)
    if (await deps.hasWorkspaceContent(organizationId))
      throw new APIError('CONFLICT', {
        code: ACCOUNT_DELETION_ERROR.workspaceHasContent,
        message:
          'A shared workspace you alone own still has saved content. Delete that content first.',
      })
  return { personalWorkspaceId: scope.personalWorkspaceId, removableWorkspaceIds }
}

/** The `user.delete.before` hook; it completes the deletion itself (see the module comment). */
export function accountDeletionHook(deps: AccountDeletionDependencies): UserDeleteHook {
  return async (user, context) => {
    const path = context?.path
    if (context == null || (path !== SELF_DELETION_PATH && path !== ADMIN_REMOVAL_PATH))
      throw new APIError('FORBIDDEN', {
        message: 'Accounts are deleted only through account deletion.',
      })
    const person = deletedUserSchema.parse(user)
    if (person.id === (await deps.accounts.siteOwnerId()))
      throw new APIError('FORBIDDEN', {
        code: ACCOUNT_DELETION_ERROR.siteOwner,
        message: 'The site owner account cannot be deleted.',
      })
    const previousReason = person.banReason ?? null
    const isBanned = person.banned === true
    // A ban this module set and could not lift (the request died mid-way)
    // may be resumed; a moderator's ban keeps its account out of self-service.
    const isUnfinished =
      isBanned && previousReason?.startsWith(ACCOUNT_DELETION_BAN_PREFIX) === true
    if (path === SELF_DELETION_PATH && isBanned && !isUnfinished)
      throw new APIError('FORBIDDEN', {
        code: 'BANNED_USER',
        message: 'This account has been suspended.',
      })
    const plan = await planAccountDeletion(deps, person.id)
    const banReason = isBanned
      ? previousReason
      : `${ACCOUNT_DELETION_BAN_PREFIX}${crypto.randomUUID()}`
    const adapter = context.context.adapter
    if (!isBanned)
      await adapter.update({
        model: 'user',
        where: [
          { field: 'id', value: person.id },
          { field: 'banned', value: person.banned ?? null },
        ],
        // Expires on its own, so a request that dies part-way cannot leave the
        // account locked out (Better Auth lifts an expired ban at sign-in).
        update: {
          banned: true,
          banReason,
          banExpires: new Date(Date.now() + ACCOUNT_DELETION_BAN_MS),
        },
      })
    let revocations: CloudRevocation[]
    try {
      revocations = await deps.revokeCloudConnections(person.id)
      if (!(await deps.deletions.stage({ ...plan, userId: person.id, banReason }))) throw pending()
      const removed = await adapter.deleteMany({
        model: 'user',
        where: [
          { field: 'id', value: person.id },
          { field: 'banned', value: true },
          { field: 'banReason', value: banReason },
        ],
      })
      // D1 counts the rows its cascades removed too, so only zero is meaningful.
      if (removed === 0) throw pending()
    } catch (error) {
      // Conditional on the marker: a moderator's ban placed meanwhile stays.
      if (!isBanned)
        await adapter.update({
          model: 'user',
          where: [
            { field: 'id', value: person.id },
            { field: 'banned', value: true },
            { field: 'banReason', value: banReason },
          ],
          update: { banned: false, banReason: null, banExpires: null },
        })
      throw error instanceof APIError ? error : pending()
    }
    const actor =
      path === SELF_DELETION_PATH ? person : actorSchema.parse(context.context.session).user
    // No email address: the row outlives the account (audit rows are kept, PLAN.md §4 Q3).
    await deps.audit.append({
      actorUserId: actor.id,
      actorName: actor.name,
      action: 'account.deleted',
      targetType: 'user',
      targetId: person.id,
      metadata: {
        initiatedBy: path === SELF_DELETION_PATH ? 'self' : 'administrator',
        removedWorkspaces: plan.removableWorkspaceIds.length,
        cloudConnections: revocations,
      },
    })
  }
}
