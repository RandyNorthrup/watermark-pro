import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { CheckSquare, FileSearch, Images, Search, Share2, Square, Trash2 } from 'lucide-react'
import { lazy, Suspense, useDeferredValue, useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { PhotoDto } from '../../../shared/api'
import { deferredComponent } from '../../lib/deferred-component'
import { describeError } from '../../lib/errors'
import { movePhotos } from '../../lib/folders'
import { formatBytes } from '../../lib/format-bytes'
import {
  deletePhotos,
  galleryQueryKey,
  photosQueryOptions,
  photoThumbnailUrl,
  storageUsageQueryOptions,
} from '../../lib/gallery'
import { watermarksQueryOptions } from '../../lib/library'
import { noteRecentWork } from '../../lib/recent-work-events'
import { canRole } from '../../lib/roles'
import { useWorkspaceMedia } from '../../lib/use-workspace-media'
import { MoveItemsDialog } from '../folders/folder-browser'
import { Alert } from '../ui/alert'
import { Button } from '../ui/button'
import { buttonVariants } from '../ui/button-variants'
import { Card } from '../ui/card'
import { DeferredDialog } from '../ui/deferred-dialog'
import { Input } from '../ui/input'
import { Spinner } from '../ui/spinner'

const manageLinksDialog = deferredComponent(async () => {
  const { ManageLinksDialog } = await import('./manage-links-dialog')
  return ManageLinksDialog
})
const shareDialog = deferredComponent(async () => {
  const { ShareDialog } = await import('./share-dialog')
  return ShareDialog
})
const photoDeletionDialog = deferredComponent(async () => {
  const { GalleryDeleteDialogBody } = await import('./gallery-dialogs')
  return GalleryDeleteDialogBody
})
const GalleryLightbox = lazy(async () => {
  const module = await import('./gallery-dialogs')
  return { default: module.GalleryLightbox }
})

interface GalleryProps {
  organizationId: string
  role: string | null | undefined
  folderId?: string | null
}

const PERCENT = 100
const selectClassName =
  'h-10 w-full min-w-0 rounded-lg border border-line bg-surface-raised px-3 text-sm text-ink shadow-xs focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/30 focus-visible:outline-none'

/**
 * Stored photos for the organization: thumbnail grid with search and preset
 * filter, cursor pagination, multi-select with bulk delete, and a lightbox
 * for the full-size image.
 */
export function Gallery({ organizationId, role, folderId }: GalleryProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const searchId = useId()
  const presetId = useId()
  const [search, setSearch] = useState('')
  const [presetFilter, setPresetFilter] = useState('')
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [open, setOpen] = useState<PhotoDto | null>(null)
  const deferredSearch = useDeferredValue(search)
  const filters = useMemo(
    () => ({
      presetId: presetFilter || undefined,
      search: deferredSearch.trim() || undefined,
      folderId,
    }),
    [presetFilter, deferredSearch, folderId],
  )
  // The grid renders from a deferred copy: query results arrive through
  // TanStack Query's external store, whose updates always render synchronously,
  // so drawing every thumbnail on that update was one long task on a phone. The
  // deferred copy draws the grid in React's interruptible pass (PLAN.md §5.5).
  const photos = useDeferredValue(useInfiniteQuery(photosQueryOptions(organizationId, filters)))
  const usage = useQuery(storageUsageQueryOptions(organizationId))
  // Storage usage first appears in the background pass: its first sizes build
  // the page's first number formatter, whose locale data cost a phone 20–40 ms
  // (production-readiness §1a), and in the background pass that no longer
  // lengthens the update drawing the other query results. Only the first
  // appearance waits; later usage updates render as before.
  const isUsageShown = useDeferredValue(usage.data !== undefined)
  const usageData = isUsageShown ? usage.data : undefined
  const presets = useDeferredValue(useQuery(watermarksQueryOptions(organizationId)))
  const canDelete = canRole(role, { photo: ['delete'] })
  const canShare = canRole(role, { share: ['create'] })

  const remove = useMutation({
    networkMode: 'always',
    mutationFn: (ids: readonly string[]) => deletePhotos(organizationId, ids),
    onSuccess: async (_deleted, ids) => {
      setSelected((previous) => new Set([...previous].filter((id) => !ids.includes(id))))
      if (open !== null && ids.includes(open.id)) {
        setOpen(null)
      }
      await queryClient.invalidateQueries({ queryKey: galleryQueryKey(organizationId) })
    },
  })

  const items = new Map(
    (photos.data?.pages.flatMap((page) => page.photos) ?? []).map((photo) => [photo.id, photo]),
  )
    .values()
    .toArray()
  const isFiltering = filters.presetId !== undefined || filters.search !== undefined
  const hasAllSelected = items.length > 0 && selected.size === items.length
  let usageCaption: string
  if (usage.isError) usageCaption = describeError(usage.error)
  else if (usageData === undefined) usageCaption = t('gallery.loadingPhotos')
  else usageCaption = t('gallery.maxCount', { count: usageData.maxCount })

  function toggle(id: string) {
    setSelected((previous) => {
      const next = new Set(previous)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap justify-end gap-2">
        {canShare ? (
          <DeferredDialog
            key={organizationId}
            dialog={manageLinksDialog}
            props={{ organizationId, initialOpen: true }}
            trigger={(triggerProps) => (
              <Button type="button" variant="secondary" {...triggerProps}>
                <Share2 aria-hidden="true" className="size-4" />
                {t('shares.heading')}
              </Button>
            )}
          />
        ) : null}
        <Link
          to="/app/verify"
          className={`${buttonVariants({ variant: 'primary', size: 'md' })} w-full sm:w-auto`}
        >
          <FileSearch aria-hidden="true" className="size-4" />
          {t('gallery.checkPhoto')}
        </Link>
      </div>

      <Card aria-busy={usage.isPending} className="flex flex-col gap-2 p-4">
        <div className="grid gap-2 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline">
          <span data-testid="usage-summary" className="min-h-5">
            {usageData === undefined
              ? t('gallery.storageUsed')
              : t('gallery.usage', {
                  count: usageData.count,
                  used: formatBytes(usageData.bytes),
                  max: formatBytes(usageData.maxBytes),
                })}
          </span>
          <span
            role={usage.isError ? 'alert' : undefined}
            className="min-h-4 text-xs text-ink-muted"
          >
            {usageCaption}
          </span>
        </div>
        <progress
          aria-label={t('gallery.storageUsed')}
          max={usageData?.maxBytes}
          value={usageData?.bytes}
          className="h-2 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-brand-600"
        />
        {usageData === undefined ? null : (
          <p className="sr-only">
            {t('gallery.storagePercent', {
              percent: Math.round((usageData.bytes / usageData.maxBytes) * PERCENT),
            })}
          </p>
        )}
      </Card>

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex w-full min-w-0 flex-col gap-1.5 sm:min-w-56 sm:flex-1">
          <label htmlFor={searchId} className="text-sm font-medium">
            {t('gallery.search')}
          </label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
            />
            <Input
              id={searchId}
              type="search"
              value={search}
              placeholder={t('gallery.searchPlaceholder')}
              className="ps-9"
              onChange={(event) => {
                setSearch(event.currentTarget.value)
              }}
            />
          </div>
        </div>
        <div className="flex w-full min-w-0 flex-col gap-1.5 sm:w-56">
          <label htmlFor={presetId} className="text-sm font-medium">
            {t('gallery.preset')}
          </label>
          <select
            id={presetId}
            value={presetFilter}
            onChange={(event) => {
              setPresetFilter(event.currentTarget.value)
            }}
            className={selectClassName}
          >
            <option value="">{t('gallery.allPresets')}</option>
            {(presets.data ?? []).map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>
        </div>
        {canDelete || canShare ? (
          <div className="flex w-full flex-wrap items-center gap-2 sm:ms-auto sm:w-auto">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={items.length === 0}
              onClick={() => {
                setSelected(hasAllSelected ? new Set() : new Set(items.map((p) => p.id)))
              }}
            >
              {hasAllSelected ? (
                <CheckSquare aria-hidden="true" className="size-4" />
              ) : (
                <Square aria-hidden="true" className="size-4" />
              )}
              {t(hasAllSelected ? 'gallery.clearSelection' : 'gallery.selectAll')}
            </Button>
            {canShare ? (
              <DeferredDialog
                dialog={shareDialog}
                props={{
                  organizationId,
                  photoIds: [...selected],
                  defaultTitle: t('gallery.photoCount', { count: selected.size }),
                  initialOpen: true,
                }}
                trigger={(triggerProps) => (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={selected.size === 0}
                    {...triggerProps}
                  >
                    <Share2 aria-hidden="true" className="size-4" />
                    {t('gallery.share')} {selected.size === 0 ? '' : String(selected.size)}
                  </Button>
                )}
              />
            ) : null}
            {canDelete ? (
              <MoveItemsDialog
                organizationId={organizationId}
                kind="photo"
                count={selected.size}
                initialFolderId={folderId ?? null}
                onMove={async (destination) => {
                  await movePhotos(
                    organizationId,
                    items.filter((photo) => selected.has(photo.id)),
                    destination,
                  )
                  setSelected(new Set())
                  await queryClient.invalidateQueries({
                    queryKey: ['organization', organizationId],
                  })
                }}
              />
            ) : null}
            {canDelete ? (
              <DeleteDialog
                count={selected.size}
                isPending={remove.isPending}
                onConfirm={() => {
                  remove.mutate([...selected])
                }}
              />
            ) : null}
          </div>
        ) : null}
      </div>

      {remove.isError ? (
        <Alert tone="error" title={t('gallery.deleteErrorTitle')}>
          {describeError(remove.error)}
        </Alert>
      ) : null}

      {photos.isPending ? <Spinner className="size-6" label={t('gallery.loadingPhotos')} /> : null}
      {photos.isError ? (
        <Alert tone="error" title={t('gallery.loadErrorTitle')}>
          {describeError(photos.error)}
        </Alert>
      ) : null}
      {photos.isSuccess && items.length === 0 ? (
        <Card className="flex flex-col items-start gap-3">
          <Images aria-hidden="true" className="size-8 text-ink-muted" />
          <p className="text-sm text-ink-muted">
            {t(isFiltering ? 'gallery.emptyFiltered' : 'gallery.empty')}
          </p>
          {isFiltering ? null : (
            <Link to="/app/editor" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              {t('gallery.openEditor')}
            </Link>
          )}
        </Card>
      ) : null}

      {items.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((photo) => {
            const isSelected = selected.has(photo.id)
            return (
              <li key={photo.id} className="relative">
                <button
                  type="button"
                  aria-label={t('gallery.openPhoto', { name: photo.name })}
                  onClick={() => {
                    noteRecentWork(organizationId, { kind: 'photo', photo })
                    setOpen(photo)
                  }}
                  className="flex w-full flex-col gap-1 rounded-lg border border-line bg-surface-raised p-1.5 text-start focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none"
                >
                  <span className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-md bg-[repeating-conic-gradient(var(--color-line)_0%_25%,transparent_0%_50%)] bg-[length:16px_16px]">
                    <GalleryThumbnail
                      organizationId={organizationId}
                      photo={photo}
                      alt=""
                      loading="lazy"
                      className="max-h-full max-w-full object-contain"
                    />
                  </span>
                  <span className="truncate px-1 text-xs font-medium">{photo.name}</span>
                  <span className="truncate px-1 text-xs text-ink-muted">
                    {photo.presetName === null
                      ? t('gallery.dimensions', { width: photo.width, height: photo.height })
                      : t('gallery.dimensionsWithPreset', {
                          width: photo.width,
                          height: photo.height,
                          preset: photo.presetName,
                        })}
                  </span>
                </button>
                {canDelete || canShare ? (
                  <label className="absolute start-2.5 top-2.5 flex size-6 cursor-pointer items-center justify-center rounded-md border border-line bg-surface-raised shadow">
                    <input
                      type="checkbox"
                      aria-label={t('gallery.selectPhoto', { name: photo.name })}
                      checked={isSelected}
                      onChange={() => {
                        toggle(photo.id)
                      }}
                      className="accent-brand-600"
                    />
                  </label>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}

      {photos.hasNextPage ? (
        <Button
          type="button"
          variant="secondary"
          isPending={photos.isFetchingNextPage}
          className="self-center"
          onClick={() => {
            void photos.fetchNextPage()
          }}
        >
          {t('gallery.loadMore')}
        </Button>
      ) : null}

      {open === null ? null : (
        <Suspense fallback={null}>
          <GalleryLightbox
            organizationId={organizationId}
            photo={open}
            canDelete={canDelete}
            canShare={canShare}
            isDeleting={remove.isPending}
            onClose={() => {
              setOpen(null)
            }}
            onDelete={(photo) => {
              remove.mutate([photo.id])
            }}
          />
        </Suspense>
      )}
    </div>
  )
}

function GalleryThumbnail({
  organizationId,
  photo,
  ...props
}: {
  organizationId: string
  photo: PhotoDto
  alt: string
  className: string
  loading?: 'lazy' | 'eager'
}) {
  const src = useWorkspaceMedia(organizationId, photoThumbnailUrl(organizationId, photo.id))
  return <img {...props} src={src} />
}

interface DeleteDialogProps {
  count: number
  isPending: boolean
  onConfirm: () => void
}

function DeleteDialog({ count, isPending, onConfirm }: DeleteDialogProps) {
  const { t } = useTranslation()
  return (
    <DeferredDialog
      dialog={photoDeletionDialog}
      props={{ count, onConfirm }}
      trigger={(triggerProps) => (
        <Button
          type="button"
          variant="danger"
          size="sm"
          disabled={count === 0 || isPending}
          {...triggerProps}
        >
          <Trash2 aria-hidden="true" className="size-4" />
          {t('gallery.delete')} {count === 0 ? '' : String(count)}
        </Button>
      )}
    />
  )
}
