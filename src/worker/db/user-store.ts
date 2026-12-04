import { sql } from 'drizzle-orm'

import { SITE_ROLE } from '../../shared/site-roles'
import type { UserStore } from '../stores'
import type { Database } from './client'

/** D1-backed account roles: the dev route's promotion and the owner's alert address. */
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
  }
}
