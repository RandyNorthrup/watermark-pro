import { Download, Share2, Trash2, X } from 'lucide-react'
import { AlertDialog, Dialog } from 'radix-ui'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'

import { ShareDialog } from './share-dialog'
import type { PhotoDto } from '../../../shared/api'
import { formatBytes } from '../../lib/format-bytes'
import { formatDateTime } from '../../lib/format-date'
import { photoFileUrl } from '../../lib/gallery'
import { useWorkspaceMedia } from '../../lib/use-workspace-media'
import { Button } from '../ui/button'
import { buttonVariants } from '../ui/button-variants'

export interface GalleryDeleteDialogProps {
  count: number
  onConfirm: () => void
}

/** Confirmation dialog for deleting selected gallery photos; loaded on first trigger press. */
export function GalleryDeleteDialogBody({
  count,
  onConfirm,
  trigger,
}: GalleryDeleteDialogProps & { trigger: ReactElement }) {
  const { t } = useTranslation()
  return (
    <AlertDialog.Root defaultOpen>
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <AlertDialog.Content
          // physical: geometry: the delete-confirm dialog is centred — left-1/2 pairs with -translate-x-1/2
          className="fixed top-1/2 left-1/2 z-50 w-[min(90vw,24rem)] -translate-x-1/2 -translate-y-1/2 rounded-card border border-line bg-surface-raised p-6 shadow-card"
        >
          <AlertDialog.Title className="text-lg font-semibold">
            {t('gallery.deleteConfirmTitle', { count })}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm text-ink-muted">
            {t('gallery.deleteConfirmBody')}
          </AlertDialog.Description>
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button type="button" variant="secondary">
                {t('gallery.cancel')}
              </Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button type="button" variant="danger" onClick={onConfirm}>
                {t('gallery.delete')}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}

interface LightboxProps {
  organizationId: string
  photo: PhotoDto | null
  canDelete: boolean
  canShare: boolean
  isDeleting: boolean
  onClose: () => void
  onDelete: (photo: PhotoDto) => void
}

/** Full-size photo viewer with download, share and delete actions; loaded only when a photo opens. */
export function GalleryLightbox({
  organizationId,
  photo,
  canDelete,
  canShare,
  isDeleting,
  onClose,
  onDelete,
}: LightboxProps) {
  const { t } = useTranslation()
  const photoUrl = useWorkspaceMedia(
    organizationId,
    photo === null ? null : photoFileUrl(organizationId, photo.id),
  )
  return (
    <Dialog.Root
      open={photo !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose()
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/70" />
        <Dialog.Content className="fixed inset-4 z-50 flex flex-col gap-3 rounded-card border border-line bg-surface-raised p-4 shadow-card md:inset-10">
          {photo === null ? null : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <Dialog.Title className="truncate text-lg font-semibold">
                    {photo.name}
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-ink-muted">
                    {photo.presetName === null
                      ? t('gallery.lightboxMeta', {
                          width: photo.width,
                          height: photo.height,
                          size: formatBytes(photo.size),
                          date: formatDateTime(new Date(photo.createdAt)),
                        })
                      : t('gallery.lightboxMetaWithPreset', {
                          width: photo.width,
                          height: photo.height,
                          size: formatBytes(photo.size),
                          preset: photo.presetName,
                          date: formatDateTime(new Date(photo.createdAt)),
                        })}
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <Button type="button" variant="ghost" size="icon" aria-label={t('gallery.close')}>
                    <X aria-hidden="true" className="size-4" />
                  </Button>
                </Dialog.Close>
              </div>
              {/* Actions on their own row so a long file name never squeezes them, or vice versa, on a phone. */}
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={photoUrl}
                  download={photo.name}
                  className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                >
                  <Download aria-hidden="true" className="size-4" />
                  {t('gallery.download')}
                </a>
                {canShare ? (
                  <ShareDialog
                    organizationId={organizationId}
                    photoIds={[photo.id]}
                    defaultTitle={photo.name}
                    trigger={
                      <Button type="button" variant="secondary" size="sm">
                        <Share2 aria-hidden="true" className="size-4" />
                        {t('gallery.share')}
                      </Button>
                    }
                  />
                ) : null}
                {canDelete ? (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    isPending={isDeleting}
                    onClick={() => {
                      onDelete(photo)
                    }}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                    {t('gallery.delete')}
                  </Button>
                ) : null}
              </div>
              <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-md bg-[repeating-conic-gradient(var(--color-line)_0%_25%,transparent_0%_50%)] bg-[length:20px_20px]">
                <img
                  src={photoUrl}
                  alt={photo.name}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
