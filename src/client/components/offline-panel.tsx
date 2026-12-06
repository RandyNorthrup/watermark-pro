/** Pending local work stays visible until the server confirms it; conflicts require an explicit choice. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertDialog } from 'radix-ui'
import { useEffect, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'

import { describeError } from '../lib/errors'
import { captureOfflineOwner } from '../lib/offline-context'
import {
  discardOfflineOperation,
  pendingOperations,
  updatePendingOperation,
} from '../lib/offline-database'
import type { PendingOperation } from '../lib/offline-model'
import { refreshOfflineStatus } from '../lib/offline-pending'
import { prepareWorkspaceOffline } from '../lib/offline-preparation'
import {
  applyOfflineUpdate,
  registerOfflineWorker,
  retryOfflineWorker,
} from '../lib/offline-registration'
import { offlineStatus, subscribeOfflineStatus } from '../lib/offline-status'
import { installOfflineSync, synchronizeOfflineWork } from '../lib/offline-sync'
import { savePresetLocally } from '../lib/offline-workspace'
import { Alert } from './ui/alert'
import { Button } from './ui/button'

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

  const resolve = useMutation({
    networkMode: 'always',
    mutationFn: async ({
      operation,
      action,
    }: {
      operation: PendingOperation
      action: 'retry' | 'copy' | 'discard'
    }) => {
      const owner = captureOfflineOwner()
      if (operation.userId !== owner.userId) {
        throw new Error('This saved change belongs to a different account.')
      }
      if (action === 'retry') {
        await updatePendingOperation({ ...operation, state: 'pending', error: null })
      } else {
        const { change } = operation
        if (
          action === 'copy' &&
          (change.kind === 'preset-create' || change.kind === 'preset-update')
        ) {
          await savePresetLocally(operation.organizationId, {
            name: change.preset.name,
            spec: change.preset.spec,
          })
          owner.assertCurrent()
        }
        await discardOfflineOperation(operation.sequence)
      }
      owner.assertCurrent()
      await refreshOfflineStatus()
      void queryClient.invalidateQueries({ queryKey: ['organization', operation.organizationId] })
      await synchronizeOfflineWork(queryClient)
    },
  })

  function operationTitle(operation: PendingOperation): string {
    const { change } = operation
    if ('preset' in change) {
      return change.preset.name
    }
    if (change.kind === 'photo-upload') {
      return change.photo.name
    }
    if (change.kind === 'logo-upload') {
      return change.asset.name
    }
    if ('folder' in change) return change.folder.name
    if (change.kind === 'photo-move' || change.kind === 'preset-move')
      return t('folders.moving', { count: change.placements.length })
    return t('offline.deletion')
  }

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
      {resolve.error === null ? null : <Alert tone="error">{describeError(resolve.error)}</Alert>}
      {status.pending === 0 ? null : (
        <details className="mt-3">
          <summary className="min-h-11 cursor-pointer py-3 font-medium">
            {t('offline.review', { count: status.pending })}
          </summary>
          <ul className="flex flex-col gap-3">
            {operations.data?.map((operation) => (
              <li key={operation.id} className="rounded-md border border-line p-3">
                <p className="font-medium break-words">{operationTitle(operation)}</p>
                <p className="my-2 text-ink-muted">
                  {operation.state === 'conflict'
                    ? t('offline.conflict')
                    : (operation.error ?? t('offline.savedHere'))}
                </p>
                <div className="flex flex-wrap gap-2">
                  {operation.state === 'blocked' ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={resolve.isPending}
                      onClick={() => resolve.mutate({ operation, action: 'retry' })}
                    >
                      {t('offline.retry')}
                    </Button>
                  ) : null}
                  {operation.state === 'conflict' && 'preset' in operation.change ? (
                    <Button
                      size="sm"
                      disabled={resolve.isPending}
                      onClick={() => resolve.mutate({ operation, action: 'copy' })}
                    >
                      {t('offline.keepBoth')}
                    </Button>
                  ) : null}
                  <AlertDialog.Root>
                    <AlertDialog.Trigger asChild>
                      <Button variant="secondary" size="sm" disabled={resolve.isPending}>
                        {t('offline.discard')}
                      </Button>
                    </AlertDialog.Trigger>
                    <AlertDialog.Portal>
                      <AlertDialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
                      <AlertDialog.Content className="fixed inset-x-4 top-1/3 z-50 mx-auto flex max-w-md flex-col gap-4 rounded-xl bg-surface-raised p-6 shadow-xl">
                        <AlertDialog.Title className="text-lg font-semibold">
                          {t('offline.discardTitle')}
                        </AlertDialog.Title>
                        <AlertDialog.Description>
                          {t('offline.discardBody')}
                        </AlertDialog.Description>
                        <div className="flex flex-wrap justify-end gap-2">
                          <AlertDialog.Cancel asChild>
                            <Button variant="secondary">{t('offline.cancel')}</Button>
                          </AlertDialog.Cancel>
                          <AlertDialog.Action asChild>
                            <Button
                              onClick={() => resolve.mutate({ operation, action: 'discard' })}
                            >
                              {t('offline.discard')}
                            </Button>
                          </AlertDialog.Action>
                        </div>
                      </AlertDialog.Content>
                    </AlertDialog.Portal>
                  </AlertDialog.Root>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
