/**
 * Absolute session lifetime (PLAN.md §4 Q26). Better Auth slides a session's
 * `expiresAt` forward when it is used and has no maximum age of its own, so
 * every renewal is capped here at `SESSION_ABSOLUTE_LIFETIME_SECONDS` after
 * the session was created. Better Auth already ends a session whose
 * `expiresAt` has passed, so once the cap is reached the session ends however
 * active it is. Migration 0027 put sessions created before this rule under
 * the same cap.
 */
import type { GenericEndpointContext } from 'better-auth'

import { MILLISECONDS_PER_SECOND, SESSION_ABSOLUTE_LIFETIME_SECONDS } from '../../shared/constants'

/** The latest moment a session created at `createdAt` may last until. */
export function absoluteSessionEnd(createdAt: Date): Date {
  return new Date(createdAt.getTime() + SESSION_ABSOLUTE_LIFETIME_SECONDS * MILLISECONDS_PER_SECOND)
}

/**
 * `databaseHooks.session.update.before`. Better Auth 1.7 renews a session in
 * one place, `/get-session`, which loads the session into the endpoint context
 * before writing the new `expiresAt`; that loaded session supplies the
 * creation time. A renewal without it is refused rather than left uncapped.
 * Updates that do not move `expiresAt` (the active workspace, for example)
 * pass through unchanged.
 */
export function capSessionRenewal(
  update: { expiresAt?: Date | undefined },
  context: GenericEndpointContext | null,
): Promise<{ data: { expiresAt: Date } } | undefined> {
  if (update.expiresAt === undefined) return Promise.resolve(undefined)
  const current = context?.context.session?.session
  if (current == null)
    return Promise.reject(new Error('A session renewal must carry the session it renews.'))
  const end = absoluteSessionEnd(current.createdAt)
  return Promise.resolve({
    data: { expiresAt: update.expiresAt.getTime() > end.getTime() ? end : update.expiresAt },
  })
}
