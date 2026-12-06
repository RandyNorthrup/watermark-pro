import { createFileRoute } from '@tanstack/react-router'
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
    <Suspense
      fallback={
        <div className="flex min-h-48 items-center justify-center">
          <Spinner className="size-6" label={t('apiAccess.loading')} />
        </div>
      }
    >
      <ApiAccessPanel organization={organization} />
    </Suspense>
  )
}
