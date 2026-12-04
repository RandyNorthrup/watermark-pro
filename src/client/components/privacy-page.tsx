import { useTranslation } from 'react-i18next'

import { usePageTitles } from '../lib/page-title'
import { LegalPage, type LegalSection } from './legal-page'

const LAST_UPDATED = '2026-12-04'

/**
 * The privacy notice. Every statement is drawn from what the code does; the
 * inventory behind it (data, retention, providers, browser storage) is
 * docs/legal/privacy-inventory.md, which must change in the same pull request
 * as any code that changes what is collected, kept or sent.
 */
export function PrivacyPage() {
  usePageTitles()
  const { t } = useTranslation()
  const sections: readonly LegalSection[] = [
    {
      heading: t('legal.privacy.controller.heading'),
      paragraphs: [t('legal.privacy.controller.p1'), t('legal.privacy.controller.p2')],
    },
    {
      heading: t('legal.privacy.photos.heading'),
      paragraphs: [t('legal.privacy.photos.p1'), t('legal.privacy.photos.p2')],
    },
    {
      heading: t('legal.privacy.storage.heading'),
      paragraphs: [t('legal.privacy.storage.p1'), t('legal.privacy.storage.p2')],
    },
    {
      heading: t('legal.privacy.metadata.heading'),
      paragraphs: [t('legal.privacy.metadata.p1'), t('legal.privacy.metadata.p2')],
    },
    {
      heading: t('legal.privacy.sharing.heading'),
      paragraphs: [t('legal.privacy.sharing.p1'), t('legal.privacy.sharing.p2')],
    },
    {
      heading: t('legal.privacy.account.heading'),
      paragraphs: [
        t('legal.privacy.account.p1'),
        t('legal.privacy.account.p2'),
        t('legal.privacy.account.p3'),
      ],
    },
    {
      heading: t('legal.privacy.lawfulBasis.heading'),
      paragraphs: [t('legal.privacy.lawfulBasis.p1')],
      table: {
        columns: [
          t('legal.privacy.lawfulBasis.columns.item'),
          t('legal.privacy.lawfulBasis.columns.detail'),
        ],
        rows: [
          [
            t('legal.privacy.lawfulBasis.rows.service.item'),
            t('legal.privacy.lawfulBasis.rows.service.detail'),
          ],
          [
            t('legal.privacy.lawfulBasis.rows.email.item'),
            t('legal.privacy.lawfulBasis.rows.email.detail'),
          ],
          [
            t('legal.privacy.lawfulBasis.rows.security.item'),
            t('legal.privacy.lawfulBasis.rows.security.detail'),
          ],
          [
            t('legal.privacy.lawfulBasis.rows.invitations.item'),
            t('legal.privacy.lawfulBasis.rows.invitations.detail'),
          ],
          [
            t('legal.privacy.lawfulBasis.rows.audit.item'),
            t('legal.privacy.lawfulBasis.rows.audit.detail'),
          ],
          [
            t('legal.privacy.lawfulBasis.rows.errors.item'),
            t('legal.privacy.lawfulBasis.rows.errors.detail'),
          ],
          [
            t('legal.privacy.lawfulBasis.rows.requests.item'),
            t('legal.privacy.lawfulBasis.rows.requests.detail'),
          ],
        ],
      },
      closing: [t('legal.privacy.lawfulBasis.p2')],
    },
    {
      heading: t('legal.privacy.retention.heading'),
      paragraphs: [t('legal.privacy.retention.p1')],
      table: {
        columns: [
          t('legal.privacy.retention.columns.item'),
          t('legal.privacy.retention.columns.detail'),
        ],
        rows: [
          [
            t('legal.privacy.retention.rows.profile.item'),
            t('legal.privacy.retention.rows.profile.detail'),
          ],
          [
            t('legal.privacy.retention.rows.credentials.item'),
            t('legal.privacy.retention.rows.credentials.detail'),
          ],
          [
            t('legal.privacy.retention.rows.sessions.item'),
            t('legal.privacy.retention.rows.sessions.detail'),
          ],
          [
            t('legal.privacy.retention.rows.links.item'),
            t('legal.privacy.retention.rows.links.detail'),
          ],
          [
            t('legal.privacy.retention.rows.invitations.item'),
            t('legal.privacy.retention.rows.invitations.detail'),
          ],
          [
            t('legal.privacy.retention.rows.content.item'),
            t('legal.privacy.retention.rows.content.detail'),
          ],
          [
            t('legal.privacy.retention.rows.shares.item'),
            t('legal.privacy.retention.rows.shares.detail'),
          ],
          [
            t('legal.privacy.retention.rows.cloud.item'),
            t('legal.privacy.retention.rows.cloud.detail'),
          ],
          [
            t('legal.privacy.retention.rows.recent.item'),
            t('legal.privacy.retention.rows.recent.detail'),
          ],
          [
            t('legal.privacy.retention.rows.audit.item'),
            t('legal.privacy.retention.rows.audit.detail'),
          ],
          [
            t('legal.privacy.retention.rows.errors.item'),
            t('legal.privacy.retention.rows.errors.detail'),
          ],
          [
            t('legal.privacy.retention.rows.rateLimits.item'),
            t('legal.privacy.retention.rows.rateLimits.detail'),
          ],
          [
            t('legal.privacy.retention.rows.emails.item'),
            t('legal.privacy.retention.rows.emails.detail'),
          ],
          [
            t('legal.privacy.retention.rows.backups.item'),
            t('legal.privacy.retention.rows.backups.detail'),
          ],
          [
            t('legal.privacy.retention.rows.device.item'),
            t('legal.privacy.retention.rows.device.detail'),
          ],
        ],
      },
    },
    {
      heading: t('legal.privacy.rights.heading'),
      paragraphs: [t('legal.privacy.rights.p1')],
      table: {
        columns: [t('legal.privacy.rights.columns.item'), t('legal.privacy.rights.columns.detail')],
        rows: [
          [
            t('legal.privacy.rights.rows.access.item'),
            t('legal.privacy.rights.rows.access.detail'),
          ],
          [t('legal.privacy.rights.rows.erase.item'), t('legal.privacy.rights.rows.erase.detail')],
          [
            t('legal.privacy.rights.rows.correct.item'),
            t('legal.privacy.rights.rows.correct.detail'),
          ],
          [
            t('legal.privacy.rights.rows.control.item'),
            t('legal.privacy.rights.rows.control.detail'),
          ],
          [
            t('legal.privacy.rights.rows.object.item'),
            t('legal.privacy.rights.rows.object.detail'),
          ],
        ],
      },
      closing: [t('legal.privacy.rights.p2')],
    },
    {
      heading: t('legal.privacy.deletion.heading'),
      paragraphs: [t('legal.privacy.deletion.p1'), t('legal.privacy.deletion.p2')],
    },
    {
      heading: t('legal.privacy.processors.heading'),
      paragraphs: [t('legal.privacy.processors.p1')],
      table: {
        columns: [
          t('legal.privacy.processors.columns.item'),
          t('legal.privacy.processors.columns.detail'),
        ],
        rows: [
          [
            t('legal.privacy.processors.rows.cloudflare.item'),
            t('legal.privacy.processors.rows.cloudflare.detail'),
          ],
          [
            t('legal.privacy.processors.rows.microsoft.item'),
            t('legal.privacy.processors.rows.microsoft.detail'),
          ],
        ],
      },
      closing: [t('legal.privacy.processors.p2')],
    },
    {
      heading: t('legal.privacy.transfers.heading'),
      paragraphs: [t('legal.privacy.transfers.p1'), t('legal.privacy.transfers.p2')],
    },
    {
      heading: t('legal.privacy.noSale.heading'),
      paragraphs: [t('legal.privacy.noSale.p1')],
    },
    {
      heading: t('legal.privacy.analytics.heading'),
      paragraphs: [t('legal.privacy.analytics.p1'), t('legal.privacy.analytics.p2')],
    },
    {
      heading: t('legal.privacy.cookies.heading'),
      paragraphs: [t('legal.privacy.cookies.p1')],
      table: {
        columns: [
          t('legal.privacy.cookies.columns.item'),
          t('legal.privacy.cookies.columns.detail'),
        ],
        rows: [
          [
            t('legal.privacy.cookies.rows.session.item'),
            t('legal.privacy.cookies.rows.session.detail'),
          ],
          [
            t('legal.privacy.cookies.rows.state.item'),
            t('legal.privacy.cookies.rows.state.detail'),
          ],
          [
            t('legal.privacy.cookies.rows.twoFactor.item'),
            t('legal.privacy.cookies.rows.twoFactor.detail'),
          ],
          [
            t('legal.privacy.cookies.rows.trustDevice.item'),
            t('legal.privacy.cookies.rows.trustDevice.detail'),
          ],
          [
            t('legal.privacy.cookies.rows.passkey.item'),
            t('legal.privacy.cookies.rows.passkey.detail'),
          ],
          [
            t('legal.privacy.cookies.rows.locale.item'),
            t('legal.privacy.cookies.rows.locale.detail'),
          ],
        ],
      },
      closing: [t('legal.privacy.cookies.p2')],
    },
    {
      heading: t('legal.privacy.deviceStorage.heading'),
      paragraphs: [t('legal.privacy.deviceStorage.p1')],
      table: {
        columns: [
          t('legal.privacy.deviceStorage.columns.item'),
          t('legal.privacy.deviceStorage.columns.detail'),
        ],
        rows: [
          [
            t('legal.privacy.deviceStorage.rows.preferences.item'),
            t('legal.privacy.deviceStorage.rows.preferences.detail'),
          ],
          [
            t('legal.privacy.deviceStorage.rows.shell.item'),
            t('legal.privacy.deviceStorage.rows.shell.detail'),
          ],
          [
            t('legal.privacy.deviceStorage.rows.account.item'),
            t('legal.privacy.deviceStorage.rows.account.detail'),
          ],
          [
            t('legal.privacy.deviceStorage.rows.fonts.item'),
            t('legal.privacy.deviceStorage.rows.fonts.detail'),
          ],
          [
            t('legal.privacy.deviceStorage.rows.invitation.item'),
            t('legal.privacy.deviceStorage.rows.invitation.detail'),
          ],
          [
            t('legal.privacy.deviceStorage.rows.offline.item'),
            t('legal.privacy.deviceStorage.rows.offline.detail'),
          ],
          [
            t('legal.privacy.deviceStorage.rows.shared.item'),
            t('legal.privacy.deviceStorage.rows.shared.detail'),
          ],
          [
            t('legal.privacy.deviceStorage.rows.appFiles.item'),
            t('legal.privacy.deviceStorage.rows.appFiles.detail'),
          ],
        ],
      },
    },
    {
      heading: t('legal.privacy.audit.heading'),
      paragraphs: [t('legal.privacy.audit.p1'), t('legal.privacy.audit.p2')],
    },
    {
      heading: t('legal.privacy.complaints.heading'),
      paragraphs: [t('legal.privacy.complaints.p1'), t('legal.privacy.complaints.p2')],
    },
    {
      heading: t('legal.privacy.reporting.heading'),
      paragraphs: [t('legal.privacy.reporting.p1')],
    },
  ]
  return (
    <LegalPage
      title={t('legal.privacy.title')}
      lastUpdated={LAST_UPDATED}
      intro={t('legal.privacy.intro')}
      sections={sections}
      sibling={{ to: '/terms', label: t('legal.privacy.siblingLabel') }}
    />
  )
}
