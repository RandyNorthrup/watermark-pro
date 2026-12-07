/** Lazy pending-operation review list; keeps Radix AlertDialog off idle authenticated loads. */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertDialog } from 'radix-ui'
import { useTranslation } from 'react-i18next'

import { describeError } from '../lib/errors'
import { captureOfflineOwner } from '../lib/offline-context'
import { discardOfflineOperation, updatePendingOperation } from '../lib/offline-database'
import type { PendingOperation } from '../lib/offline-model'
import { refreshOfflineStatus } from '../lib/offline-pending'
import { synchronizeOfflineWork } from '../lib/offline-sync'
import { savePresetLocally } from '../lib/offline-workspace'
import { Alert } from './ui/alert'
import { Button } from './ui/button'

export function OfflineOperationsList({
  pendingCount,
  operations,
}: {
  pendingCount: number
  operations: readonly PendingOperation[] | undefined
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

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

  return (
    <>
      {resolve.error === null ? null : <Alert tone="error">{describeError(resolve.error)}</Alert>}
      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer py-3 font-medium">
          {t('offline.review', { count: pendingCount })}
        </summary>
        <ul className="flex flex-col gap-3">
          {operations?.map((operation) => (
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
                      <AlertDialog.Description>{t('offline.discardBody')}</AlertDialog.Description>
                      <div className="flex flex-wrap justify-end gap-2">
                        <AlertDialog.Cancel asChild>
                          <Button variant="secondary">{t('offline.cancel')}</Button>
                        </AlertDialog.Cancel>
                        <AlertDialog.Action asChild>
                          <Button onClick={() => resolve.mutate({ operation, action: 'discard' })}>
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
    </>
  )
}
