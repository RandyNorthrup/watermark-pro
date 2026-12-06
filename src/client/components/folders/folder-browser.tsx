import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronRight, Folder, FolderInput, Pencil, Trash2 } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { FolderDto, FolderKind } from '../../../shared/folders'
import { deferredComponent } from '../../lib/deferred-component'
import { describeError } from '../../lib/errors'
import { folderPath } from '../../lib/folder-tree'
import { deleteFolder, foldersQueryOptions } from '../../lib/folders'
import { captureOfflineOwner } from '../../lib/offline-context'
import { Alert } from '../ui/alert'
import { Button } from '../ui/button'
import { DeferredDialog } from '../ui/deferred-dialog'
import { FolderPicker } from './folder-picker'
import { NewFolderDialog } from './new-folder-dialog'

/** The same compact location bar serves Library and Gallery at desktop and phone widths. */
export function FolderBrowser({
  organizationId,
  kind,
  folderId,
  canManage,
  onNavigate,
}: {
  organizationId: string
  kind: FolderKind
  folderId: string | null
  canManage: boolean
  onNavigate: (folderId: string | null) => void | Promise<void>
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [account] = useState(captureOfflineOwner)
  const folders = useDeferredValue(useQuery(foldersQueryOptions(organizationId, kind)))
  const path = folderPath(folders.data ?? [], folderId)
  const current = folders.data?.find((folder) => folder.id === folderId)
  const remove = useMutation({
    networkMode: 'always',
    mutationFn: async (folder: FolderDto) => {
      account.assertCurrent()
      await deleteFolder(folder)
      account.assertCurrent()
    },
    onSuccess: async (_value, folder) => {
      account.assertCurrent()
      await onNavigate(folder.parentId)
      await queryClient.invalidateQueries({ queryKey: ['organization', organizationId] })
    },
  })
  const rootName = t(kind === 'photo' ? 'folders.rootPhoto' : 'folders.rootPreset')
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-surface-raised/45 p-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full min-w-0 sm:w-56">
          <FolderPicker
            organizationId={organizationId}
            kind={kind}
            value={folderId}
            onChange={(next) => {
              void onNavigate(next)
            }}
            label={t('folders.heading')}
          />
        </div>
        <nav aria-label={t('folders.path')} className="min-w-0 flex-1 self-center">
          <ol className="flex flex-wrap items-center gap-1 text-sm">
            <li>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  void onNavigate(null)
                }}
                aria-current={folderId === null ? 'page' : undefined}
              >
                {rootName}
              </Button>
            </li>
            {path?.map((folder) => (
              <li key={folder.id} className="flex min-w-0 items-center gap-1">
                <ChevronRight aria-hidden="true" className="size-3 shrink-0 rtl:rotate-180" />
                <Button
                  variant="ghost"
                  size="sm"
                  className="max-w-44"
                  onClick={() => {
                    void onNavigate(folder.id)
                  }}
                  aria-current={folderId === folder.id ? 'page' : undefined}
                >
                  <span className="truncate">{folder.name}</span>
                </Button>
              </li>
            ))}
          </ol>
        </nav>
        {canManage && (folderId === null || current !== undefined) ? (
          <div className="flex flex-wrap items-center gap-2">
            <NewFolderDialog
              key={`${organizationId}-${folderId ?? 'root'}`}
              organizationId={organizationId}
              kind={kind}
              parentId={folderId}
              onCreated={(folder) => onNavigate(folder.id)}
            />
            {current === undefined ? null : (
              <>
                <EditFolderDialog
                  key={`${current.id}-rename`}
                  folder={current}
                  folders={folders.data ?? []}
                  mode="rename"
                />
                <EditFolderDialog
                  key={`${current.id}-move`}
                  folder={current}
                  folders={folders.data ?? []}
                  mode="move"
                />
                <DeleteFolderDialog
                  key={`${current.id}-delete`}
                  folder={current}
                  isPending={remove.isPending}
                  onConfirm={(folder) => {
                    remove.mutate(folder)
                  }}
                />
              </>
            )}
          </div>
        ) : null}
      </div>
      {(folders.data ?? []).some((folder) => folder.parentId === folderId) ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {folders.data
            ?.filter((folder) => folder.parentId === folderId)
            .map((folder) => (
              <li key={folder.id} className="min-w-0">
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full justify-start"
                  aria-label={t('folders.open', { name: folder.name })}
                  onClick={() => {
                    void onNavigate(folder.id)
                  }}
                >
                  <Folder aria-hidden="true" className="size-4 shrink-0" />
                  <span className="truncate">{folder.name}</span>
                </Button>
              </li>
            ))}
        </ul>
      ) : null}
      {folders.isError ? <Alert tone="error">{t('folders.loadError')}</Alert> : null}
      {path === null && folderId !== null && folders.isSuccess ? (
        <Alert tone="error">{t('folders.unavailable')}</Alert>
      ) : null}
      {remove.error === null ? null : <Alert tone="error">{describeError(remove.error)}</Alert>}
    </div>
  )
}

export interface EditFolderDialogProps {
  folder: FolderDto
  folders: FolderDto[]
  mode: 'rename' | 'move'
}

export interface MoveItemsDialogProps {
  organizationId: string
  kind: FolderKind
  count: number
  initialFolderId: string | null
  onMove: (folderId: string | null) => Promise<void>
}

export interface DeleteFolderDialogProps {
  folder: FolderDto
  isPending: boolean
  onConfirm: (folder: FolderDto) => void
}

const editBody = deferredComponent(async () => {
  const { EditFolderDialogBody } = await import('./folder-dialogs')
  return EditFolderDialogBody
})
const moveBody = deferredComponent(async () => {
  const { MoveItemsDialogBody } = await import('./folder-dialogs')
  return MoveItemsDialogBody
})
const removalBody = deferredComponent(async () => {
  const { DeleteFolderDialogBody } = await import('./folder-dialogs')
  return DeleteFolderDialogBody
})

function EditFolderDialog(props: EditFolderDialogProps) {
  const { t } = useTranslation()
  const label = t(props.mode === 'rename' ? 'folders.rename' : 'folders.moveFolder')
  return (
    <DeferredDialog
      dialog={editBody}
      props={props}
      trigger={(triggerProps) => (
        <Button variant="ghost" size="icon" aria-label={label} {...triggerProps}>
          {props.mode === 'rename' ? (
            <Pencil aria-hidden="true" className="size-4" />
          ) : (
            <FolderInput aria-hidden="true" className="size-4" />
          )}
        </Button>
      )}
    />
  )
}

function DeleteFolderDialog(props: DeleteFolderDialogProps) {
  const { t } = useTranslation()
  const { folder } = props
  return (
    <DeferredDialog
      dialog={removalBody}
      props={props}
      trigger={(triggerProps) => (
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('folders.delete')}
          disabled={folder.childCount > 0 || folder.itemCount > 0}
          {...triggerProps}
        >
          <Trash2 aria-hidden="true" className="size-4" />
        </Button>
      )}
    />
  )
}

/** One destination picker moves the exact selected items; no implicit recursive content move. */
export function MoveItemsDialog({
  disabled = false,
  label,
  isIconOnly = false,
  ...props
}: MoveItemsDialogProps & { disabled?: boolean; label?: string; isIconOnly?: boolean }) {
  const { t } = useTranslation()
  return (
    <DeferredDialog
      dialog={moveBody}
      props={props}
      trigger={(triggerProps) => (
        <Button
          variant={isIconOnly ? 'ghost' : 'secondary'}
          size={isIconOnly ? 'icon' : 'sm'}
          disabled={disabled || props.count === 0}
          aria-label={label}
          title={label}
          {...triggerProps}
        >
          <FolderInput aria-hidden="true" className="size-4" />
          {isIconOnly ? null : t('folders.moveItems')}
        </Button>
      )}
    />
  )
}
