import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import type { TFunction } from 'i18next'
import { KeyRound } from 'lucide-react'
import { useDeferredValue } from 'react'
import { useTranslation } from 'react-i18next'

import { accountSearchSchema } from '../../../shared/client-search'
import { SITE_ROLE } from '../../../shared/site-roles'
import { AccountDeletionCard } from '../../components/account-deletion-card'
import { CloudConnectionsCard } from '../../components/cloud-connections-card'
import { DataExportCard } from '../../components/data-export-card'
import { requestProductTour } from '../../components/guidance/product-tour'
import { PasskeysCard } from '../../components/passkeys-card'
import { ProviderLogo } from '../../components/provider-logo'
import { SessionsCard } from '../../components/sessions-card'
import { SocialAuth } from '../../components/social-auth'
import { TwoFactorCard } from '../../components/two-factor-card'
import { AfterFirstCommit } from '../../components/ui/after-first-commit'
import { Alert } from '../../components/ui/alert'
import { Avatar } from '../../components/ui/avatar'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Card } from '../../components/ui/card'
import { useActiveOrganization } from '../../lib/active-organization'
import { ApiRequestError } from '../../lib/api'
import { describeError } from '../../lib/errors'
import { loadAuthClient } from '../../lib/load-auth-client'

export const Route = createFileRoute('/app/account')({
  validateSearch: accountSearchSchema,
  component: AccountPage,
})

function providerName(provider: string, password: string): string {
  if (provider === 'credential') return password
  if (provider === 'google') return 'Google'
  if (provider === 'microsoft') return 'Microsoft'
  return provider
}

function siteRoleName(role: unknown, t: TFunction): string {
  if (role === SITE_ROLE.owner) return t('siteRoles.owner')
  if (role === SITE_ROLE.admin) return t('siteRoles.admin')
  return t('siteRoles.user')
}

function AccountPage() {
  const { t } = useTranslation()
  const organization = useActiveOrganization()
  const { session } = Route.useRouteContext()
  const { error } = Route.useSearch()
  // Rendered from a deferred copy: query results reach React through an external
  // store that always renders synchronously (PLAN.md §5.5).
  const liveAccounts = useQuery({
    queryKey: ['linked-accounts', session.user.id],
    queryFn: async () => {
      const authClient = await loadAuthClient()
      const result = await authClient.listAccounts()
      if (result.error !== null)
        throw new ApiRequestError(
          '/api/auth/list-accounts',
          result.error.status,
          result.error.message,
          result.error.code ?? null,
        )
      return result.data
    },
  })
  const accounts = useDeferredValue(liveAccounts)
  return (
    <div className="flex w-full flex-col gap-6">
      <header className="flex items-center gap-4">
        <Avatar
          name={session.user.name}
          image={session.user.image}
          className="size-16 text-lg shadow-card"
        />
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold">{t('accountAuth.heading')}</h1>
          <p className="mt-1 truncate text-ink-muted">{session.user.name}</p>
        </div>
      </header>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <Card className="flex flex-col gap-5 p-6">
          <div className="flex items-center gap-4">
            <Avatar
              name={session.user.name}
              image={session.user.image}
              className="size-14 text-base"
            />
            <div className="min-w-0">
              <h2 className="truncate text-xl font-semibold">{session.user.name}</h2>
              <p className="truncate text-sm text-ink-muted">{session.user.email}</p>
            </div>
          </div>
          <dl className="grid gap-4 border-t border-line pt-5 text-sm">
            <div>
              <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                {t('auth.fields.emailLabel')}
              </dt>
              <dd className="mt-1 break-all">{session.user.email}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                {t('siteInvites.role')}
              </dt>
              <dd className="mt-2">
                <Badge>{siteRoleName(session.user.role, t)}</Badge>
              </dd>
            </div>
          </dl>
        </Card>
        <Card className="flex flex-col gap-4 p-6">
          <h2 className="text-xl font-semibold">{t('accountAuth.connected')}</h2>
          {error === undefined ? null : <Alert tone="error">{t('accountAuth.linkError')}</Alert>}
          {accounts.isError ? <Alert tone="error">{describeError(accounts.error)}</Alert> : null}
          {accounts.isPending ? (
            // Row-shaped, like the sign-in method that always follows, so the
            // cards below do not move when the list arrives.
            <div
              role="status"
              className="glass-control flex min-h-11 items-center gap-3 rounded-xl border px-3 text-sm text-ink-muted"
            >
              <KeyRound aria-hidden="true" className="size-5 opacity-0" />
              {t('accountAuth.loading')}
            </div>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {accounts.data?.map((account) => {
                const provider = account.providerId
                return (
                  <li
                    key={account.id}
                    className="glass-control flex min-h-11 items-center gap-3 rounded-xl border px-3"
                  >
                    {provider === 'google' || provider === 'microsoft' ? (
                      <ProviderLogo provider={provider} />
                    ) : (
                      <KeyRound aria-hidden="true" className="size-5 text-ink-muted" />
                    )}
                    <span className="font-medium">
                      {providerName(provider, t('accountAuth.password'))}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
          <SocialAuth mode="link" />
        </Card>
      </div>
      <TwoFactorCard
        key={`two-factor-${session.user.id}`}
        userId={session.user.id}
        // Until the sign-in methods load, assume a password; the server checks it anyway.
        hasPassword={accounts.data?.some((account) => account.providerId === 'credential') ?? true}
      />
      <AfterFirstCommit>
        <PasskeysCard key={`passkeys-${session.user.id}`} userId={session.user.id} />
        <SessionsCard
          key={`sessions-${session.user.id}`}
          userId={session.user.id}
          currentSessionId={session.session.id}
        />
        <CloudConnectionsCard key={session.user.id} userId={session.user.id} />
        <DataExportCard />
        <Card className="flex flex-col gap-3 p-6">
          <h2 className="text-xl font-semibold">{t('tour.settingsTitle')}</h2>
          <p className="text-sm text-ink-muted">{t('tour.settingsBody')}</p>
          <div>
            <Button
              variant="secondary"
              onClick={() => requestProductTour(session.user.id, organization?.id ?? null)}
            >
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
          key={`deletion-${session.user.id}`}
          userId={session.user.id}
          email={session.user.email}
          isSiteOwner={session.user.role === SITE_ROLE.owner}
        />
      </AfterFirstCommit>
    </div>
  )
}
