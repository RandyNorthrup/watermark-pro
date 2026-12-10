import { useQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useDeferredValue, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { watermarkDesigner } from '../../../components/tool-modules'
import { ToolSuspense } from '../../../components/tool-suspense'
import { Alert } from '../../../components/ui/alert'
import { Spinner } from '../../../components/ui/spinner'
import { useActiveOrganization } from '../../../lib/active-organization'
import { describeError } from '../../../lib/errors'
import { watermarksQueryOptions } from '../../../lib/library'
import { currentOfflineUser } from '../../../lib/offline-context'
import { readActiveMemberRole } from '../../../lib/queries'
import { noteRecentWork } from '../../../lib/recent-work-events'
import { canRole } from '../../../lib/roles'

export const Route = createFileRoute('/app/library/$watermarkId')({
  loader: async ({ context }) => {
    const organizationId = context.session.session.activeOrganizationId
    if (typeof organizationId === 'string' && organizationId !== '') {
      void context.queryClient.query(watermarksQueryOptions(organizationId)).catch(() => null)
    }
    return await readActiveMemberRole(context.queryClient)
  },
  component: EditPresetPage,
})

function EditPresetPage() {
  const { t } = useTranslation()
  const organization = useActiveOrganization()
  const membership = Route.useLoaderData()
  const { watermarkId } = Route.useParams()
  const navigate = useNavigate()
  const organizationId = organization?.id ?? ''
  const presets = useQuery({
    ...watermarksQueryOptions(organizationId),
    enabled: organizationId !== '',
  })
  // Defer the first designer render into React's interruptible transition so
  // TanStack Query's external-store notification never mounts the entire
  // designer synchronously in one blocking phone task (PLAN.md §5.5).
  const isPresetReady = useDeferredValue(presets.data !== undefined)
  const preset = presets.data?.find((candidate) => candidate.id === watermarkId)
  const recorded = useRef('')
  useEffect(() => {
    if (preset === undefined) return
    const key = JSON.stringify([currentOfflineUser(), organizationId, preset.id])
    if (recorded.current === key) return
    recorded.current = key
    noteRecentWork(organizationId, { kind: 'preset', preset })
  }, [organizationId, preset])

  if (organization === null) {
    return <Alert tone="info">{t('library.orgRequiredShort')}</Alert>
  }
  const canUpdate = canRole(membership?.role, { watermark: ['update'] })
  if (presets.isPending || (!isPresetReady && presets.data !== undefined)) {
    return (
      <div className="mx-auto flex w-full max-w-[96rem] flex-col gap-6">
        <header>
          <h1 className="text-3xl font-semibold tracking-tight">{t('library.loadingPreset')}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {t(canUpdate ? 'library.editSubtitleManage' : 'library.editSubtitleReadOnly')}
          </p>
        </header>
        <Spinner className="size-6" label={t('library.loadingPreset')} />
      </div>
    )
  }
  if (presets.isError) {
    return (
      <Alert tone="error" title={t('library.loadPresetErrorTitle')}>
        {describeError(presets.error)}
      </Alert>
    )
  }
  if (preset === undefined) {
    return <Alert tone="error">{t('library.presetGone')}</Alert>
  }
  const canLock = canRole(membership?.role, { watermark: ['lock'] })
  const canManage = canUpdate && (!preset.isLocked || canLock)
  let subtitleKey:
    'library.editSubtitleManage' | 'library.editSubtitleLocked' | 'library.editSubtitleReadOnly' =
    'library.editSubtitleReadOnly'
  if (canManage) subtitleKey = 'library.editSubtitleManage'
  else if (preset.isLocked) subtitleKey = 'library.editSubtitleLocked'
  return (
    <div className="mx-auto flex w-full max-w-[96rem] flex-col gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">{preset.name}</h1>
        <p className="mt-1 text-sm text-ink-muted">{t(subtitleKey)}</p>
      </header>
      <ToolSuspense>
        <watermarkDesigner.Component
          key={preset.id}
          organizationId={organization.id}
          initial={preset}
          canManage={canManage}
          canManageLogos={canRole(membership?.role, { watermark: ['create'] })}
          onSaved={() => {
            void navigate({ to: '/app/library' })
          }}
        />
      </ToolSuspense>
    </div>
  )
}
