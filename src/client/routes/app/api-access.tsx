import { createFileRoute } from '@tanstack/react-router'
import { ExternalLink } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { useTranslation } from 'react-i18next'

import { Alert } from '../../components/ui/alert'
import { Spinner } from '../../components/ui/spinner'
import { useActiveOrganization } from '../../lib/active-organization'

const ApiAccessPanel = lazy(async () => {
  const module = await import('../../components/api-access/api-access-panel')
  return { default: module.ApiAccessPanel }
})

export const Route = createFileRoute('/app/api-access')({
  component: ApiAccessPage,
})

function ApiAccessPage() {
  const { t } = useTranslation()
  const organization = useActiveOrganization()
  if (organization === null) {
    return <Alert tone="info">{t('apiAccess.orgRequired')}</Alert>
  }
  return (
    <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{t('apiAccess.heading')}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t('apiAccess.description')}</p>
        </div>
        <a
          href="/api/v1/openapi.json"
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface-raised px-3 py-2 text-sm font-medium text-ink hover:bg-surface"
        >
          <ExternalLink aria-hidden="true" className="size-4" />
          {t('apiAccess.openApiLink')}
        </a>
      </header>
      <Suspense
        fallback={
          <div className="flex min-h-48 items-center justify-center">
            <Spinner className="size-6" label={t('apiAccess.loading')} />
          </div>
        }
      >
        <ApiAccessPanel organization={organization} />
      </Suspense>
    </div>
  )
}
