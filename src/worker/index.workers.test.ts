/**
 * Runs inside workerd via @cloudflare/vitest-pool-workers. Exercises the real
 * module entry with the real `env` from wrangler.jsonc (APP_ENV overridden to
 * "test" in vitest.workers.config.ts) so that binding wiring, compatibility
 * flags and the Hono fetch handler are all verified together.
 */
import { env, exports } from 'cloudflare:workers'

import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'

import { healthResponseSchema } from '../shared/api'
import {
  HEALTH_PATH,
  HTTP_STATUS,
  MILLISECONDS_PER_SECOND,
  SESSION_ABSOLUTE_LIFETIME_SECONDS,
} from '../shared/constants'
import { createDatabase } from './db/client'
import * as schema from './db/schema'
import { createDrizzleUserStore } from './db/user-store'

const LIFETIME_MS = SESSION_ABSOLUTE_LIFETIME_SECONDS * MILLISECONDS_PER_SECOND
const HOUR_MS = 3_600_000

describe('Worker in workerd', () => {
  it('exposes the test environment through the real binding object', () => {
    expect(env.APP_ENV).toBe('test')
  })

  it('serves the health endpoint through the module fetch handler', async () => {
    const response = await exports.default.fetch(
      new Request(`https://watermark-pro.test${HEALTH_PATH}`),
    )

    expect(response.status).toBe(HTTP_STATUS.ok)
    expect(healthResponseSchema.parse(await response.json())).toEqual({
      status: 'ok',
      environment: 'test',
    })
  })

  it('purges expired and past-absolute-lifetime sessions in D1 while keeping active ones', async () => {
    const db = createDatabase(env.DB)
    const now = new Date()
    const userId = `purge-user-${crypto.randomUUID()}`
    await db.insert(schema.user).values({
      id: userId,
      name: 'Purge Test',
      email: `${userId}@example.test`,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    })
    const activeId = `active-${crypto.randomUUID()}`
    const expiredId = `expired-${crypto.randomUUID()}`
    const ancientId = `ancient-${crypto.randomUUID()}`
    await db.insert(schema.session).values([
      {
        id: activeId,
        userId,
        token: `tok-${activeId}`,
        createdAt: now,
        updatedAt: now,
        expiresAt: new Date(now.getTime() + HOUR_MS),
      },
      {
        id: expiredId,
        userId,
        token: `tok-${expiredId}`,
        createdAt: now,
        updatedAt: now,
        expiresAt: new Date(now.getTime() - HOUR_MS),
      },
      {
        id: ancientId,
        userId,
        token: `tok-${ancientId}`,
        createdAt: new Date(now.getTime() - LIFETIME_MS - HOUR_MS),
        updatedAt: now,
        expiresAt: new Date(now.getTime() + HOUR_MS),
      },
    ])
    const store = createDrizzleUserStore(db)
    expect(await store.purgeExpiredSessions(now)).toBe(2)
    const remaining = await db
      .select({ id: schema.session.id })
      .from(schema.session)
      .where(eq(schema.session.userId, userId))
    expect(remaining).toEqual([{ id: activeId }])
    await db.delete(schema.user).where(eq(schema.user.id, userId))
  })
})
