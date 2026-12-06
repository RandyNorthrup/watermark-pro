import { sql } from 'drizzle-orm'

import { MILLISECONDS_PER_SECOND, SESSION_ABSOLUTE_LIFETIME_SECONDS } from '../../shared/constants'
import { SITE_ROLE } from '../../shared/site-roles'
import type { UserStore } from '../stores'
import type { Database } from './client'

const SESSION_ABSOLUTE_LIFETIME_MS = SESSION_ABSOLUTE_LIFETIME_SECONDS * MILLISECONDS_PER_SECOND

/** D1-backed account roles, owner alert lookup, and scheduled session cleanup. */
export function createDrizzleUserStore(db: Database): UserStore {
  return {
    async promoteToSiteOwner(email) {
      const rows = await db.all<{ id: string }>(sql`
        UPDATE user SET role = ${SITE_ROLE.owner}
                WHERE email = ${email} AND (NOT EXISTS (SELECT 1 FROM site_owner) OR id = (SELECT user_id FROM site_owner WHERE id = 1))
                RETURNING id
      `)
      return rows.length > 0
    },
    async findSiteOwnerEmail() {
      // The anchor, not the role label, names the owner; an unverified mailbox
      // is not a proven destination for operator mail.
      const rows = await db.all<{ email: string }>(sql`
        SELECT user.email AS email FROM site_owner
                JOIN user ON user.id = site_owner.user_id
                WHERE site_owner.id = 1 AND user.email_verified = 1
      `)
      return rows[0]?.email ?? null
    },
    async purgeExpiredSessions(now = new Date()) {
      const nowMs = now.getTime()
      const oldestCreatedAtMs = nowMs - SESSION_ABSOLUTE_LIFETIME_MS
      const rows = await db.all<{ id: string }>(sql`
        DELETE FROM session
        WHERE expires_at <= ${nowMs} OR created_at <= ${oldestCreatedAtMs}
        RETURNING id
      `)
      return rows.length
    },
  }
}
