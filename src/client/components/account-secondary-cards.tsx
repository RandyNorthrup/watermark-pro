import { useTranslation } from 'react-i18next'

import { SITE_ROLE } from '../../shared/site-roles'
import { AccountDeletionCard } from './account-deletion-card'
import { CloudConnectionsCard } from './cloud-connections-card'
import { DataExportCard } from './data-export-card'
import { requestProductTour } from './guidance/product-tour'
import { PasskeysCard } from './passkeys-card'
import { SessionsCard } from './sessions-card'
import { AfterFirstCommit } from './ui/after-first-commit'
import { Button } from './ui/button'
import { Card } from './ui/card'

interface AccountSecondaryCardsProps {
  userId: string
  sessionId: string
  email: string
  role: unknown
  organizationId: string | null
}

/**
 * Below-the-fold account settings loaded lazily after the first commit so
 * passkey, session, cloud-storage, export and deletion modules stay off the
 * critical preload graph for `/app/account`.
 */
export function AccountSecondaryCards({
  userId,
  sessionId,
  email,
  role,
  organizationId,
}: AccountSecondaryCardsProps) {
  const { t } = useTranslation()
  return (
    <>
      <PasskeysCard key={`passkeys-${userId}`} userId={userId} />
      <SessionsCard key={`sessions-${userId}`} userId={userId} currentSessionId={sessionId} />
      <AfterFirstCommit>
        <CloudConnectionsCard key={userId} userId={userId} />
        <DataExportCard />
        <Card className="flex flex-col gap-3 p-6">
          <h2 className="text-xl font-semibold">{t('tour.settingsTitle')}</h2>
          <p className="text-sm text-ink-muted">{t('tour.settingsBody')}</p>
          <div>
            <Button variant="secondary" onClick={() => requestProductTour(userId, organizationId)}>
              {t('tour.replay')}
            </Button>
          </div>
          <details className="mt-2 border-t border-line pt-4">
            <summary className="cursor-pointer text-sm font-medium">
              {t('tour.licensesTitle')}
            </summary>
            <p className="mt-3 text-sm text-ink-muted">{t('tour.licensesBody')}</p>
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              <li>
                <a
                  href="/fonts/licenses/packages.json"
                  target="_blank"
                  rel="noreferrer"
                  className="text-ink underline"
                >
                  {t('tour.fontPackages')}
                </a>
              </li>
              <li>
                <a
                  href="/fonts/manifest.json"
                  target="_blank"
                  rel="noreferrer"
                  className="text-ink underline"
                >
                  {t('tour.fontCatalog')}
                </a>
              </li>
              <li>
                <a
                  href="/stickers/LICENSE.txt"
                  target="_blank"
                  rel="noreferrer"
                  className="text-ink underline"
                >
                  {t('tour.stickerLicense')}
                </a>
              </li>
              <li>
                <a
                  href="/stickers/ICON-LICENSE.txt"
                  target="_blank"
                  rel="noreferrer"
                  className="text-ink underline"
                >
                  {t('tour.iconLicense')}
                </a>
              </li>
              <li>
                <a
                  href="/stickers/USAGE.txt"
                  target="_blank"
                  rel="noreferrer"
                  className="text-ink underline"
                >
                  {t('tour.artworkUsage')}
                </a>
              </li>
            </ul>
          </details>
        </Card>
        <AccountDeletionCard
          key={`deletion-${userId}`}
          userId={userId}
          email={email}
          isSiteOwner={role === SITE_ROLE.owner}
        />
      </AfterFirstCommit>
    </>
  )
}
