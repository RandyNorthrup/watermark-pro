import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertDialog, Dialog } from 'radix-ui'
import { type ReactElement, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { FOLDER_POLICY, folderNameKey, folderNameSchema } from '../../../shared/folders'
import { describeError } from '../../lib/errors'
import { updateFolder } from '../../lib/folders'
import { captureOfflineOwner } from '../../lib/offline-context'
import { Alert } from '../ui/alert'
import { Button } from '../ui/button'
import { Field } from '../ui/field'
import { Input } from '../ui/input'
import type {
  DeleteFolderDialogProps,
  EditFolderDialogProps,
  MoveItemsDialogProps,
} from './folder-browser'
import { FolderPicker } from './folder-picker'

/** Renaming or moving one folder, loaded by `EditFolderDialog` on first use and mounted open. */
export function EditFolderDialogBody({
  folder,
  folders,
  mode,
  trigger,
}: EditFolderDialogProps & { trigger: ReactElement }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [account] = useState(captureOfflineOwner)
  const [open, setOpen] = useState(true)
  const [snapshot, setSnapshot] = useState(folder)
  const [name, setName] = useState(folder.name)
  const [parent, setParent] = useState(folder.parentId)
  const [validation, setValidation] = useState<string | undefined>()
  const save = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      account.assertCurrent()
      await updateFolder(snapshot, name, parent)
      account.assertCurrent()
    },
    onSuccess: async () => {
      account.assertCurrent()
      await queryClient.invalidateQueries({ queryKey: ['organization', folder.organizationId] })
      account.assertCurrent()
      setOpen(false)
    },
  })
  function show(isOpen: boolean) {
    setOpen(isOpen)
    if (!isOpen) {
      return
    }

    setSnapshot(folder)
    setName(folder.name)
    setParent(folder.parentId)
    setValidation(undefined)
    save.reset()
  }
  return (
    <Dialog.Root open={open} onOpenChange={show}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content className="glass-popover fixed inset-x-4 top-[min(15dvh,6rem)] z-50 mx-auto max-h-[85dvh] max-w-sm overflow-y-auto rounded-2xl border border-line bg-surface-raised p-5 shadow-card">
          <Dialog.Title className="text-lg font-semibold">
            {t(mode === 'rename' ? 'folders.rename' : 'folders.moveFolder')}
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-ink-muted">
            {t('folders.renameHint')}
          </Dialog.Description>
          <form
            className="mt-4 flex flex-col gap-3"
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              event.stopPropagation()
              if (!folderNameSchema.safeParse(name).success) {
                setValidation(t('folders.invalidName'))
                return
              }
              if (
                folders.some(
                  (candidate) =>
                    candidate.id !== folder.id &&
                    candidate.parentId === parent &&
                    folderNameKey(candidate.name) === folderNameKey(name.trim()),
                )
              ) {
                setValidation(t('folders.nameTaken'))
                return
              }
              setValidation(undefined)
              save.mutate()
            }}
          >
            {mode === 'rename' ? (
              <Field label={t('folders.name')} error={validation}>
                {(control) => (
                  <Input
                    {...control}
                    value={name}
                    maxLength={FOLDER_POLICY.nameLength}
                    onChange={(event) => setName(event.currentTarget.value)}
                  />
                )}
              </Field>
            ) : null}
            <FolderPicker
              organizationId={folder.organizationId}
              kind={folder.kind}
              value={parent}
              onChange={setParent}
              excludedId={folder.id}
            />
            {save.error === null ? null : <Alert tone="error">{describeError(save.error)}</Alert>}
            <div className="flex justify-center gap-2">
              <Dialog.Close asChild>
                <Button variant="secondary">{t('folders.cancel')}</Button>
              </Dialog.Close>
              <Button
                type="submit"
                isPending={save.isPending}
                disabled={name.trim() === folder.name && parent === folder.parentId}
              >
                {t('folders.save')}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Moving the selected items, loaded by `MoveItemsDialog` on first use and mounted open. */
export function MoveItemsDialogBody({
  organizationId,
  kind,
  count,
  initialFolderId,
  onMove,
  trigger,
}: MoveItemsDialogProps & { trigger: ReactElement }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(true)
  const [destination, setDestination] = useState(initialFolderId)
  const [account] = useState(captureOfflineOwner)
  const moveSnapshot = useRef(onMove)
  const move = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      account.assertCurrent()
      await moveSnapshot.current(destination)
      account.assertCurrent()
    },
    onSuccess: () => setOpen(false),
  })
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        setOpen(value)
        if (!value) {
          return
        }

        moveSnapshot.current = onMove
        setDestination(initialFolderId)
        move.reset()
      }}
    >
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content className="glass-popover fixed inset-x-4 top-[min(15dvh,6rem)] z-50 mx-auto max-h-[85dvh] max-w-sm overflow-y-auto rounded-2xl border border-line bg-surface-raised p-5 shadow-card">
          <Dialog.Title className="text-lg font-semibold">{t('folders.moveItems')}</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-ink-muted">
            {t('folders.selection', { count })}
          </Dialog.Description>
          <div className="mt-4 flex flex-col gap-3">
            <FolderPicker
              organizationId={organizationId}
              kind={kind}
              value={destination}
              onChange={setDestination}
              canCreate
            />
            {move.error === null ? null : <Alert tone="error">{describeError(move.error)}</Alert>}
            <div className="flex justify-center gap-2">
              <Dialog.Close asChild>
                <Button variant="secondary">{t('folders.cancel')}</Button>
              </Dialog.Close>
              <Button
                isPending={move.isPending}
                disabled={destination === initialFolderId}
                onClick={() => move.mutate()}
              >
                {t('folders.moveHere')}
              </Button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Deleting an empty folder, loaded by `DeleteFolderDialog` on first use and mounted open. */
export function DeleteFolderDialogBody({
  folder,
  isPending,
  onConfirm,
  trigger,
}: DeleteFolderDialogProps & { trigger: ReactElement }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(true)
  // The confirmation names the folder that was current when it opened.
  const [target, setTarget] = useState(folder)
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) setTarget(folder)
      }}
    >
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <AlertDialog.Content className="glass-popover fixed inset-x-4 top-1/3 z-50 mx-auto max-w-sm rounded-2xl border border-line bg-surface-raised p-5 shadow-card">
          <AlertDialog.Title className="font-semibold">
            {t('folders.deleteTitle', { name: target.name })}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm text-ink-muted">
            {t('folders.deleteHint')}
          </AlertDialog.Description>
          <div className="mt-4 flex justify-center gap-2">
            <AlertDialog.Cancel asChild>
              <Button variant="secondary">{t('folders.cancel')}</Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button
                variant="danger"
                isPending={isPending}
                onClick={() => {
                  onConfirm(target)
                }}
              >
                {t('folders.delete')}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
