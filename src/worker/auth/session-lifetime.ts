/**
 * Absolute session lifetime (PLAN.md §4 Q26). Better Auth slides a session's
 * `expiresAt` forward when it is used and has no maximum age of its own, so
 * every renewal is capped here at `SESSION_ABSOLUTE_LIFETIME_SECONDS` after
 * the session was created. Better Auth already ends a session whose
 * `expiresAt` has passed, so once the cap is reached the session ends however
 * active it is. Migration 0027 put sessions created before this rule under
 * the same cap.
 *
 * Better Auth decides that a renewal is due from `expiresAt` alone, so a
 * session whose `expiresAt` sits at the cap would look due on every request in
 * its last days and be rewritten each time with the same value. The adapter
 * wrapper below tells Better Auth to skip the renewal for such a session, so
 * reaching the cap costs one write, not one per request.
 */
import type { GenericEndpointContext } from 'better-auth'
import type { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { setShouldSkipSessionRefresh } from 'better-auth/api'
import { z } from 'zod'

import { MILLISECONDS_PER_SECOND, SESSION_ABSOLUTE_LIFETIME_SECONDS } from '../../shared/constants'

type DatabaseAdapter = ReturnType<typeof drizzleAdapter>
type FindOneQuery = Parameters<ReturnType<DatabaseAdapter>['findOne']>[0]

const storedSessionSchema = z.object({ createdAt: z.date(), expiresAt: z.date() })

/** The latest moment a session created at `createdAt` may last until. */
export function absoluteSessionEnd(createdAt: Date): Date {
  return new Date(createdAt.getTime() + SESSION_ABSOLUTE_LIFETIME_SECONDS * MILLISECONDS_PER_SECOND)
}

/** True for a stored session that renewal can no longer extend. */
export function isAtLifetimeEnd(row: unknown): boolean {
  const session = storedSessionSchema.safeParse(row)
  return (
    session.success &&
    session.data.expiresAt.getTime() >= absoluteSessionEnd(session.data.createdAt).getTime()
  )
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

/**
 * Better Auth's own session lookup (`internalAdapter.findSession`): one
 * session by token with its user joined. It runs only inside an auth endpoint,
 * where Better Auth keeps the per-request state the skip flag lives in.
 */
function isSessionLookup(query: FindOneQuery): boolean {
  return (
    query.model === 'session' &&
    query.join?.['user'] === true &&
    query.where.some((condition) => condition.field === 'token')
  )
}

/**
 * Wraps the auth database adapter so that loading a session already at its
 * absolute end sets Better Auth's per-request "skip session refresh" flag
 * (`setShouldSkipSessionRefresh`, which `/get-session` reads after loading the
 * session and before deciding to renew it). Returning `false` from the update
 * hook instead would make Better Auth treat the renewal as failed and sign the
 * person out early. Nothing else about the adapter changes.
 */
export function skipRenewalAtLifetimeEnd(factory: DatabaseAdapter): DatabaseAdapter {
  return (options) => {
    const adapter = factory(options)
    return {
      ...adapter,
      async findOne<T>(query: FindOneQuery) {
        const row = await adapter.findOne<T>(query)
        if (isSessionLookup(query) && isAtLifetimeEnd(row)) await setShouldSkipSessionRefresh(true)
        return row
      },
    }
  }
}
