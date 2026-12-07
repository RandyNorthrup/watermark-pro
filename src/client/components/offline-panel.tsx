/** Pending local work stays visible until the server confirms it; conflicts require an explicit choice. */
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { lazy, Suspense, useEffect, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'

import { describeError } from '../lib/errors'
import { pendingOperations } from '../lib/offline-database'
import { prepareWorkspaceOffline } from '../lib/offline-preparation'
import {
  applyOfflineUpdate,
  registerOfflineWorker,
  retryOfflineWorker,
} from '../lib/offline-registration'
import { offlineStatus, subscribeOfflineStatus } from '../lib/offline-status'
import { installOfflineSync, synchronizeOfflineWork } from '../lib/offline-sync'
import { Button } from './ui/button'

const OfflineOperationsList = lazy(async () => {
  const module = await import('./offline-operations-list')
  return { default: module.OfflineOperationsList }
})

/** Status is polite and controls wrap at narrow widths; no work blocks the main editing path. */
export function OfflinePanel({
  userId,
  organizationId,
  shouldManageSync = true,
  isVisible = true,
}: {
  userId: string
  organizationId?: string | undefined
  /** The persistent header owns synchronization; the phone sheet shares its state and controls. */
  shouldManageSync?: boolean
  /** Closed header popovers still run background sync without rendering hidden popover controls. */
  isVisible?: boolean
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const status = useSyncExternalStore(subscribeOfflineStatus, offlineStatus)
  const preparation = useQuery({
    queryKey: ['offline-preparation', userId, organizationId],
    queryFn: async () => {
      if (organizationId !== undefined) {
        await prepareWorkspaceOffline(organizationId)
      }
      return true
    },
    enabled: organizationId !== undefined,
    networkMode: 'always',
    staleTime: Infinity,
    refetchOnReconnect: 'always',
  })
  const operations = useQuery({
    queryKey: ['offline-operations', userId],
    queryFn: () => pendingOperations(userId),
    enabled: isVisible,
    networkMode: 'always',
  })
  useEffect(() => {
    if (!shouldManageSync) return
    if (document.querySelector('meta[name="offline-build"]') !== null) {
      void registerOfflineWorker()
    }
    return installOfflineSync(queryClient)
  }, [queryClient, userId, shouldManageSync])
  useEffect(() => {
    if (!isVisible) return
    void queryClient.invalidateQueries({ queryKey: ['offline-operations', userId] })
  }, [isVisible, queryClient, userId, status.pending, status.blocked])

  function statusMessage(): string {
    if (status.syncing) {
      return t('offline.syncing')
    }
    if (!status.isOnline) {
      return t('offline.disconnected')
    }
    if (status.pending > 0) {
      return t('offline.pending', { count: status.pending })
    }
    return t('offline.upToDate')
  }

  if (!isVisible) return null

  const readinessLabel = t(
    status.isReady && preparation.isSuccess ? 'offline.ready' : 'offline.preparing',
  )

  return (
    <section
      aria-label={t('offline.label')}
      className="min-w-0 rounded-xl border border-line bg-surface-raised/50 px-3 py-2 text-sm"
    >
      <div className="flex min-w-0 flex-col items-start gap-2">
        <p
          role="status"
          className="w-full truncate text-xs"
          title={`${statusMessage()} ${readinessLabel}`}
        >
          {statusMessage()}
        </p>
        <Button
          className="self-center"
          variant="secondary"
          size="sm"
          disabled={status.syncing || !status.isOnline}
          onClick={() => {
            void synchronizeOfflineWork(queryClient)
            if (!status.isReady) {
              void retryOfflineWorker()
            }
            if (organizationId !== undefined && !preparation.isSuccess) {
              void preparation.refetch()
            }
          }}
        >
          {t('offline.syncNow')}
        </Button>
      </div>
      {preparation.error === null ? null : (
        <p className="mt-2 text-ink-muted">{describeError(preparation.error)}</p>
      )}
      {status.hasUpdate ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p>{t('offline.updateAvailable')}</p>
          <Button variant="secondary" size="sm" onClick={applyOfflineUpdate}>
            {t('offline.reload')}
          </Button>
        </div>
      ) : null}
      {status.problem === null ? null : (
        <p className="mt-2 text-ink-muted">{describeError(status.problem)}</p>
      )}
      {status.pending === 0 ? null : (
        <Suspense fallback={null}>
          <OfflineOperationsList pendingCount={status.pending} operations={operations.data} />
        </Suspense>
      )}
    </section>
  )
}
