import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import type { TFunction } from 'i18next'
import {
  Download,
  Image,
  Lock,
  LockOpen,
  PencilRuler,
  Plus,
  QrCode,
  Shapes,
  Stamp,
  Trash2,
  Type,
  Upload,
} from 'lucide-react'
import { lazy, Suspense, useDeferredValue, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { AssetDto } from '../../../../shared/api'
import type { WatermarkDto } from '../../../../shared/api-watermark'
import { folderSearchSchema } from '../../../../shared/client-search'
import { LOGO_CONTENT_TYPES } from '../../../../shared/constants'
import type { WatermarkSpec } from '../../../../shared/watermark'
import { RecentWork } from '../../../components/recent-work/recent-work'
import { AfterFirstCommit } from '../../../components/ui/after-first-commit'
import { Alert } from '../../../components/ui/alert'
import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { buttonVariants } from '../../../components/ui/button-variants'
import { Card } from '../../../components/ui/card'
import { DeferredDialog } from '../../../components/ui/deferred-dialog'
import { Spinner } from '../../../components/ui/spinner'
import { useActiveOrganization } from '../../../lib/active-organization'
import { deferredComponent } from '../../../lib/deferred-component'
import { downloadBlob } from '../../../lib/download'
import { describeError } from '../../../lib/errors'
import { movePresets } from '../../../lib/folders'
import { formatMediumDate } from '../../../lib/format-date'
import {
  assetFileUrl,
  assetsQueryOptions,
  deleteWatermark,
  libraryQueryKey,
  setWatermarkLocked,
  watermarksQueryOptions,
} from '../../../lib/library'
import { loadWorkspaceMedia } from '../../../lib/offline-media'
import type { ExportLogo } from '../../../lib/preset-file'
import { readActiveMemberRole } from '../../../lib/queries'
import { canRole } from '../../../lib/roles'
import { SHAPE_CATALOGUE } from '../../../shapes/catalogue'

const FolderBrowser = lazy(async () => {
  const module = await import('../../../components/folders/folder-browser')
  return { default: module.FolderBrowser }
})
const MoveItemsDialog = lazy(async () => {
  const module = await import('../../../components/folders/folder-browser')
  return { default: module.MoveItemsDialog }
})
const importDialog = deferredComponent(async () => {
  const { ImportDialog } = await import('../../../components/presets/import-dialog')
  return ImportDialog
})

export const Route = createFileRoute('/app/library/')({
  validateSearch: folderSearchSchema,
  loader: async ({ context }) => await readActiveMemberRole(context.queryClient),
  component: LibraryPage,
})

const KIND_ICONS = { text: Type, symbol: Stamp, shape: Shapes, image: Image, qr: QrCode } as const

/** Characters of an ISO timestamp that make up the `YYYY-MM-DD` date stamp. */
const DATE_STAMP_LENGTH = 10
/** The exported bundle is pretty-printed with this indent for readability. */
const EXPORT_INDENT = 2

function describeSpec(t: TFunction, spec: WatermarkSpec): string {
  switch (spec.kind) {
    case 'text': {
      return t('library.describe.text', { text: spec.text, fontFamily: spec.fontFamily })
    }
    case 'symbol': {
      if (spec.symbol.type === 'sticker')
        return t('library.describe.sticker', { name: spec.symbol.id })
      return spec.symbol.type === 'glyph'
        ? t('library.describe.glyph', { glyph: spec.symbol.glyph })
        : t('library.describe.icon', { name: spec.symbol.name })
    }
    case 'shape': {
      return t(SHAPE_CATALOGUE[spec.shape].label)
    }
    case 'image': {
      return t('library.describe.logo')
    }
    case 'qr': {
      return t('library.describe.qr', { content: spec.content })
    }
  }
}

function describePlacement(t: TFunction, spec: WatermarkSpec): string {
  switch (spec.placement.mode) {
    case 'smart': {
      return t('library.placement.smart')
    }
    case 'anchor': {
      return spec.placement.anchor.replaceAll('-', ' ')
    }
    case 'custom': {
      return t('library.placement.custom')
    }
    case 'random': {
      return t('library.placement.random')
    }
  }
}

/** Narrows a stored asset content type to the logo types the bundle allows. */
function toLogoContentType(t: TFunction, value: string): (typeof LOGO_CONTENT_TYPES)[number] {
  const match = LOGO_CONTENT_TYPES.find((type) => type === value)
  if (match === undefined) {
    throw new Error(t('library.exportLogoTypeError'))
  }
  return match
}

/** `presets-<org>-<date>.wmp.json`; the slug when set, otherwise the id. */
function exportFileName(organization: { slug?: string | null; id: string }): string {
  const stamp = new Date().toISOString().slice(0, DATE_STAMP_LENGTH)
  return `presets-${organization.slug ?? organization.id}-${stamp}.wmp.json`
}

/**
 * Builds the portable bundle for `presets`, fetching the bytes of every logo an
 * image preset references so the file is self-contained.
 */
async function buildExportBlob(
  t: TFunction,
  organizationId: string,
  presets: readonly WatermarkDto[],
  assets: readonly AssetDto[],
): Promise<Blob> {
  const assetIds = [
    ...new Set(
      presets.flatMap((preset) => (preset.spec.kind === 'image' ? preset.spec.assetId : [])),
    ),
  ]
  const assetById = new Map(assets.map((asset) => [asset.id, asset]))
  const logos: ExportLogo[] = []
  for (const assetId of assetIds) {
    const asset = assetById.get(assetId)
    if (asset === undefined) {
      throw new Error(t('library.exportMissingLogoError'))
    }
    const blob = await loadWorkspaceMedia(organizationId, assetFileUrl(organizationId, assetId))
    const bytes = new Uint8Array(await blob.arrayBuffer())
    logos.push({
      assetId,
      name: asset.name,
      contentType: toLogoContentType(t, asset.contentType),
      width: asset.width,
      height: asset.height,
      bytes,
    })
  }
  const { buildPresetFile } = await import('../../../lib/preset-file')
  const file = buildPresetFile(
    presets.map((preset) => ({ name: preset.name, spec: preset.spec })),
    logos,
  )
  return new Blob([JSON.stringify(file, null, EXPORT_INDENT)], { type: 'application/json' })
}

function LibraryPage() {
  const { t } = useTranslation()
  const organization = useActiveOrganization()
  const membership = Route.useLoaderData()
  const { folderId: selectedFolder } = Route.useSearch()
  const folderId = selectedFolder ?? null
  const navigate = Route.useNavigate()
  const organizationId = organization?.id ?? ''
  const queryClient = useQueryClient()
  const exportPresets = useMutation({
    mutationFn: async (chosen: readonly WatermarkDto[]) => {
      if (organization === null) {
        return
      }
      const hasImagePresets = chosen.some((preset) => preset.spec.kind === 'image')
      const assets = hasImagePresets
        ? await queryClient.query(assetsQueryOptions(organizationId))
        : []
      const blob = await buildExportBlob(t, organizationId, chosen, assets)
      downloadBlob(blob, exportFileName(organization))
    },
  })
  if (organization === null) {
    return <Alert tone="info">{t('library.orgRequired')}</Alert>
  }
  const canManage = canRole(membership?.role, { watermark: ['create'] })
  const canLock = canRole(membership?.role, { watermark: ['lock'] })

  return (
    <div className="mx-auto flex w-full max-w-[96rem] flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{t('library.heading')}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {t('library.description', { name: organization.name })}
          </p>
        </div>
        <LibraryHeaderActions
          organizationId={organization.id}
          folderId={folderId}
          canManage={canManage}
          isExportPending={exportPresets.isPending}
          onExport={(items) => {
            exportPresets.mutate(items)
          }}
        />
      </header>
      <RecentWork
        organizationId={organization.id}
        organizationName={organization.name}
        role={membership?.role}
        kind="preset"
      />
      <AfterFirstCommit>
        <Suspense fallback={null}>
          <FolderBrowser
            key={organization.id}
            organizationId={organization.id}
            kind="preset"
            folderId={folderId}
            canManage={canManage}
            onNavigate={async (next) => {
              await navigate({ search: { folderId: next ?? undefined } })
            }}
          />
          {exportPresets.isError ? (
            <Alert tone="error" title={t('library.exportErrorTitle')}>
              {describeError(exportPresets.error)}
            </Alert>
          ) : null}
          <AfterFirstCommit>
            <section aria-label={t('library.heading')}>
              <PresetList
                folderId={folderId}
                organizationId={organization.id}
                canManage={canManage}
                canLock={canLock}
                onExport={(preset) => {
                  exportPresets.mutate([preset])
                }}
              />
            </section>
          </AfterFirstCommit>
        </Suspense>
      </AfterFirstCommit>
    </div>
  )
}

interface LibraryHeaderActionsProps {
  organizationId: string
  folderId: string | null
  canManage: boolean
  isExportPending: boolean
  onExport: (items: readonly WatermarkDto[]) => void
}

function LibraryHeaderActions({
  organizationId,
  folderId,
  canManage,
  isExportPending,
  onExport,
}: LibraryHeaderActionsProps) {
  const { t } = useTranslation()
  const presets = useDeferredValue(useQuery(watermarksQueryOptions(organizationId)))
  const items = (presets.data ?? []).filter((preset) => preset.folderId === folderId)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="secondary"
        disabled={items.length === 0}
        isPending={isExportPending}
        onClick={() => {
          onExport(items)
        }}
      >
        {isExportPending ? null : <Download aria-hidden="true" className="size-4" />}
        {t('library.export')}
      </Button>
      {canManage ? (
        <Link
          to="/app/library/new"
          search={{ kind: 'qr', folderId: folderId ?? undefined }}
          className={buttonVariants({ variant: 'secondary' })}
        >
          <QrCode aria-hidden="true" className="size-4" />
          {t('library.newQr')}
        </Link>
      ) : null}
      {canManage ? (
        <DeferredDialog
          dialog={importDialog}
          props={{
            organizationId,
            existingNames: items.map((preset) => preset.name),
            folderId,
            initialOpen: true,
          }}
          trigger={(triggerProps) => (
            <Button type="button" variant="secondary" {...triggerProps}>
              <Upload aria-hidden="true" className="size-4" />
              {t('library.importPresets')}
            </Button>
          )}
        />
      ) : null}
      {canManage ? (
        <Link
          to="/app/library/new"
          search={{ folderId: folderId ?? undefined }}
          className={buttonVariants({ variant: 'primary' })}
        >
          <Plus aria-hidden="true" className="size-4" />
          {t('library.newPreset')}
        </Link>
      ) : null}
    </div>
  )
}

interface PresetListProps {
  folderId: string | null
  organizationId: string
  canManage: boolean
  canLock: boolean
  onExport: (preset: WatermarkDto) => void
}

function addPresetId(current: ReadonlySet<string>, presetId: string): ReadonlySet<string> {
  const next = new Set(current)
  next.add(presetId)
  return next
}

function removePresetId(current: ReadonlySet<string>, presetId: string): ReadonlySet<string> {
  if (!current.has(presetId)) return current
  const next = new Set(current)
  next.delete(presetId)
  return next
}

function setPresetError(
  current: ReadonlyMap<string, unknown>,
  presetId: string,
  error: unknown,
): ReadonlyMap<string, unknown> {
  const next = new Map(current)
  next.set(presetId, error)
  return next
}

function clearPresetError(
  current: ReadonlyMap<string, unknown>,
  presetId: string,
): ReadonlyMap<string, unknown> {
  if (!current.has(presetId)) return current
  const next = new Map(current)
  next.delete(presetId)
  return next
}

/**
 * The preset cards render from a deferred copy of the query: its result reaches
 * React through TanStack Query's external store, whose updates always render
 * synchronously, so drawing every card on that update was one long task on a
 * phone. The deferred copy keeps the update to this list's loading state and
 * draws the cards in React's interruptible background pass (PLAN.md §5.5).
 */
function PresetList({ folderId, organizationId, canManage, canLock, onExport }: PresetListProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [qrOnly, setQrOnly] = useState(false)
  const [removingIds, setRemovingIds] = useState<ReadonlySet<string>>(() => new Set())
  const [deletionErrors, setDeletionErrors] = useState<ReadonlyMap<string, unknown>>(
    () => new Map(),
  )
  const [togglingLockIds, setTogglingLockIds] = useState<ReadonlySet<string>>(() => new Set())
  const [toggleLockErrors, setToggleLockErrors] = useState<ReadonlyMap<string, unknown>>(
    () => new Map(),
  )
  const query = useDeferredValue(useQuery(watermarksQueryOptions(organizationId)))
  // Shared list-level mutations avoid mounting two observer instances per card
  // while keyed state retains per-preset pending and error status across overlaps.
  const remove = useMutation({
    mutationFn: (presetId: string) => deleteWatermark(organizationId, presetId),
    onMutate: (presetId) => {
      setRemovingIds((current) => addPresetId(current, presetId))
      setDeletionErrors((current) => clearPresetError(current, presetId))
    },
    onError: (error, presetId) => {
      setDeletionErrors((current) => setPresetError(current, presetId, error))
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: libraryQueryKey(organizationId) })
    },
    onSettled: (_data, _error, presetId) => {
      setRemovingIds((current) => removePresetId(current, presetId))
    },
  })
  const toggleLock = useMutation({
    mutationFn: (preset: WatermarkDto) =>
      setWatermarkLocked(organizationId, preset.id, !preset.isLocked, queryClient),
    onMutate: (preset) => {
      setTogglingLockIds((current) => addPresetId(current, preset.id))
      setToggleLockErrors((current) => clearPresetError(current, preset.id))
    },
    onError: (error, preset) => {
      setToggleLockErrors((current) => setPresetError(current, preset.id, error))
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: libraryQueryKey(organizationId) })
    },
    onSettled: (_data, _error, preset) => {
      setTogglingLockIds((current) => removePresetId(current, preset.id))
    },
  })
  const items = (query.data ?? []).filter((preset) => preset.folderId === folderId)
  if (query.isPending) {
    return <Spinner className="size-6" label={t('library.loadingPresets')} />
  }
  if (query.isError) {
    return (
      <Alert tone="error" title={t('library.loadErrorTitle')}>
        {describeError(query.error)}
      </Alert>
    )
  }
  if (items.length === 0) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <p className="text-sm text-ink-muted">{t('library.empty')}</p>
        {canManage ? (
          <Link
            to="/app/library/new"
            search={{ folderId: folderId ?? undefined }}
            className={buttonVariants({ variant: 'secondary' })}
          >
            {t('library.createFirst')}
          </Link>
        ) : null}
      </Card>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <Button
        type="button"
        variant={qrOnly ? 'primary' : 'secondary'}
        size="sm"
        className="self-start"
        aria-pressed={qrOnly}
        onClick={() => setQrOnly((current) => !current)}
      >
        <QrCode aria-hidden="true" className="size-4" />
        {t('library.qrOnly')}
      </Button>
      {qrOnly && items.every((preset) => preset.spec.kind !== 'qr') ? (
        <p className="text-sm text-ink-muted">{t('library.noQr')}</p>
      ) : null}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items
          .filter((preset) => !qrOnly || preset.spec.kind === 'qr')
          .map((preset) => (
            <PresetCard
              key={preset.id}
              preset={preset}
              organizationId={organizationId}
              canManage={canManage}
              canLock={canLock}
              isRemoving={removingIds.has(preset.id)}
              removeError={deletionErrors.get(preset.id) ?? null}
              isTogglingLock={togglingLockIds.has(preset.id)}
              toggleLockError={toggleLockErrors.get(preset.id) ?? null}
              onExport={onExport}
              onDelete={(presetId) => {
                remove.mutate(presetId)
              }}
              onToggleLock={(target) => {
                toggleLock.mutate(target)
              }}
            />
          ))}
      </ul>
    </div>
  )
}

interface PresetCardProps {
  preset: WatermarkDto
  organizationId: string
  canManage: boolean
  canLock: boolean
  isRemoving: boolean
  removeError: unknown
  isTogglingLock: boolean
  toggleLockError: unknown
  onExport: (preset: WatermarkDto) => void
  onDelete: (presetId: string) => void
  onToggleLock: (preset: WatermarkDto) => void
}

function PresetCard({
  preset,
  organizationId,
  canManage,
  canLock,
  isRemoving,
  removeError,
  isTogglingLock,
  toggleLockError,
  onExport,
  onDelete,
  onToggleLock,
}: PresetCardProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const canModify = canManage && (!preset.isLocked || canLock)
  const lockLabel = t(preset.isLocked ? 'library.unlockPreset' : 'library.lockPreset', {
    name: preset.name,
  })
  const Icon = KIND_ICONS[preset.spec.kind]
  return (
    <li>
      <Card className="flex h-full flex-col gap-3">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
          <Link
            to="/app/library/$watermarkId"
            params={{ watermarkId: preset.id }}
            aria-label={preset.name}
            className="flex min-w-0 flex-[1_1_12rem] items-start gap-3 rounded-xl focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200">
              <Icon aria-hidden="true" className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-semibold hover:underline">
                {preset.name}
              </span>
              <span className="block truncate text-sm text-ink-muted">
                {describeSpec(t, preset.spec)}
              </span>
            </span>
          </Link>
          <div className="glass-control flex shrink-0 items-center gap-0.5 rounded-xl border p-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t('library.exportPreset', { name: preset.name })}
              title={t('library.exportPreset', { name: preset.name })}
              className="text-ink-muted"
              onClick={() => {
                onExport(preset)
              }}
            >
              <Download aria-hidden="true" className="size-4" />
            </Button>
            <Link
              to="/app/editor"
              search={{ preset: preset.id }}
              aria-label={t('library.openInEditor', { name: preset.name })}
              title={t('library.openInEditor', { name: preset.name })}
              className={buttonVariants({ variant: 'ghost', size: 'icon' })}
            >
              <PencilRuler aria-hidden="true" className="size-4" />
            </Link>
            {canLock ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={lockLabel}
                title={lockLabel}
                aria-pressed={preset.isLocked}
                disabled={isTogglingLock}
                onClick={() => {
                  onToggleLock(preset)
                }}
                className={
                  preset.isLocked ? 'text-brand-700 dark:text-brand-200' : 'text-ink-muted'
                }
              >
                {preset.isLocked ? (
                  <Lock aria-hidden="true" className="size-4" />
                ) : (
                  <LockOpen aria-hidden="true" className="size-4" />
                )}
              </Button>
            ) : null}
            {canModify ? (
              <Suspense fallback={null}>
                <MoveItemsDialog
                  organizationId={organizationId}
                  kind="preset"
                  count={1}
                  initialFolderId={preset.folderId}
                  isIconOnly
                  label={t('folders.moveNamed', { name: preset.name })}
                  onMove={async (destination) => {
                    await movePresets(organizationId, [preset], destination)
                    await queryClient.invalidateQueries({
                      queryKey: ['organization', organizationId],
                    })
                  }}
                />
              </Suspense>
            ) : null}
            {canModify ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t('library.deletePreset', { name: preset.name })}
                title={t('library.deletePreset', { name: preset.name })}
                disabled={isRemoving}
                onClick={() => {
                  onDelete(preset.id)
                }}
                className="text-ink-muted hover:text-rose-600"
              >
                <Trash2 aria-hidden="true" className="size-4" />
              </Button>
            ) : null}
          </div>
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <Badge>{preset.spec.kind === 'image' ? t('library.logoBadge') : preset.spec.kind}</Badge>
          {preset.isLocked ? (
            <Badge className="gap-1">
              <Lock aria-hidden="true" className="size-3" />
              {t('library.lockedBadge')}
            </Badge>
          ) : null}
          <span className="capitalize">{describePlacement(t, preset.spec)}</span>
          <span aria-hidden="true">·</span>
          <span>
            {t(
              preset.spec.contrast.mode === 'auto'
                ? 'library.autoContrast'
                : 'library.manualContrast',
            )}
          </span>
          <span aria-hidden="true">·</span>
          <time dateTime={preset.updatedAt}>
            {t('library.updated', { date: formatMediumDate(new Date(preset.updatedAt)) })}
          </time>
        </div>
        {removeError === null ? null : <Alert tone="error">{describeError(removeError)}</Alert>}
        {toggleLockError === null ? null : (
          <Alert tone="error">{describeError(toggleLockError)}</Alert>
        )}
      </Card>
    </li>
  )
}
