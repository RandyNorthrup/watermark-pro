/**
 * `POST /api/me/export`: the signed-in account's personal data as one JSON
 * file. A POST so the recent-sign-in requirement applies (it is listed in
 * `SENSITIVE_API_PREFIXES`); never cached; recorded in the audit log.
 */
import { Hono } from 'hono'

import { ACCOUNT_EXPORT_FILE_PREFIX, HTTP_STATUS, ISO_DATE_LENGTH } from '../../shared/constants'
import type { AppContext } from '../app-context'
import { apiErrors } from '../errors'
import { requireSession } from '../middleware/session'

export const accountExportRoutes = new Hono<AppContext>().post(
  '/me/export',
  requireSession,
  async (c) => {
    const { personalData, audit } = c.get('services')
    const user = c.get('session').user
    const now = new Date()
    const document = await personalData.exportFor(user.id, now)
    if (document === null) throw apiErrors.unauthenticated()
    await audit.append({
      actorUserId: user.id,
      actorName: user.name,
      action: 'account.exported',
      targetType: 'user',
      targetId: user.id,
    })
    const day = now.toISOString().slice(0, ISO_DATE_LENGTH)
    return c.json(document, HTTP_STATUS.ok, {
      'cache-control': 'no-store',
      'content-disposition': `attachment; filename="${ACCOUNT_EXPORT_FILE_PREFIX}-${day}.json"`,
    })
  },
)
