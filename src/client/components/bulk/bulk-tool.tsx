import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FolderArchive,
  ImagePlus,
  Images,
  Link2,
  Loader2,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react'
import {
  type DragEvent,
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Trans, useTranslation } from 'react-i18next'

import {
  type Adjustments,
  IDENTITY_ADJUSTMENTS,
  IDENTITY_ORIENTATION,
  type Orientation,
} from '../../../shared/adjustments'
import { IMAGE_EXPORT_DEFAULTS, MAX_INVISIBLE_MESSAGE_LENGTH } from '../../../shared/constants'
import {
  type BulkFile,
  canPickDirectory,
  collectMedia,
  MAX_BULK_FILES,
  readEntries,
  zipPath,
} from '../../bulk/folders'
import { BULK_ACCEPTED_TYPES, bulkMediaKind } from '../../bulk/media-kind'
import { DEFAULT_NAME_PATTERN, resolveNamePattern } from '../../bulk/names'
import type { BulkJobInput, BulkSettings, BulkResult } from '../../bulk/processor'
import { extensionFor } from '../../bulk/processor'
import type { JobState } from '../../bulk/queue'
import { buildReportCsv, type ReportRow } from '../../bulk/report'
import { zipEntries } from '../../bulk/zip'
import { LONG_EDGE_PRESETS } from '../../editor/constants'
import { createLayer, EMPTY_DOCUMENT, type EditorDocument } from '../../editor/state'
import {
  DEFAULT_METADATA_POLICY,
  effectivePolicy,
  type EncodeOptions,
  type MetadataPolicy,
  OUTPUT_FORMATS,
  type OutputFormat,
} from '../../engine/encode'
import type { Border } from '../../engine/pipeline'
import { downloadBlob } from '../../lib/download'
import { describeError } from '../../lib/errors'
import { formatBytes } from '../../lib/format-bytes'
import { uploadPhoto } from '../../lib/gallery'
import { PROVIDER_LABELS } from '../../lib/imports/source'
import { subscribeLaunchFiles } from '../../lib/launch-consumer'
import { watermarksQueryOptions } from '../../lib/library'
import { captureOfflineOwner } from '../../lib/offline-context'
import { publicConfigQueryOptions } from '../../lib/queries'
import { canShareFiles, shareFile } from '../../lib/share-file'
import { consumeSharedFiles } from '../../lib/shared-files'
import { baseName } from '../../lib/spec-tokens'
import { AdjustPanel } from '../editor/adjust-panel'
import { FORMAT_OPTIONS } from '../editor/formats'
import { FrameControls } from '../editor/frame-controls'
import { MetadataPolicyField } from '../editor/metadata-policy'
import { OrientationControls } from '../editor/orientation-controls'
import { FolderPicker } from '../folders/folder-picker'
import { CloudImportButtons } from '../import/cloud-import-buttons'
import { CloudSaveButtons } from '../import/cloud-save-buttons'
import { TakePhotoButton } from '../import/take-photo-button'
import { UrlImportDialog } from '../import/url-import-dialog'
import { PresetChecklist } from '../presets/preset-checklist'
import { PresetGate } from '../presets/preset-gate'
import { selectedSpecs } from '../presets/selected-specs'
import { AfterFirstCommit } from '../ui/after-first-commit'
import { Alert } from '../ui/alert'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Input } from '../ui/input'
import { Select, type SelectOption } from '../ui/select'
import { SliderField } from '../ui/slider-field'
import { Switch } from '../ui/switch'
import { VideoOutputSettings, type VideoOutputChoice } from '../video/video-output-settings'
import { OverrideDialog } from './override-dialog'
import { useBulkQueue } from './use-bulk-queue'
import { WatchFolder } from './watch-folder'

interface BulkToolProps {
  organizationId: string
  /** The workspace name; seeds the default invisible-mark message. */
  organizationName: string
  /** Whether the current member may store photos in the gallery. */
  canSave?: boolean | undefined
}

interface SaveProgress {
  done: number
  total: number
  failed: number
}

const MIN_QUALITY = 0.3
const QUALITY_STEP = 0.01
const PERCENT = 100
const MILLISECONDS = 1000
/** Rows rendered before the list is collapsed behind "Show all" (keeps 500-photo batches fast). */
const VISIBLE_ROW_LIMIT = 60
/** Placeholder output size for the file-name preview. */
const PREVIEW_WIDTH = 1200
const PREVIEW_HEIGHT = 900

type SizeChoice = 'original' | `${(typeof LONG_EDGE_PRESETS)[number]}`

function isLongEdgeChoice(value: string): value is SizeChoice {
  return LONG_EDGE_PRESETS.some((side) => String(side) === value)
}

/** The valid size choices; the dropdown labels are translated at render. */
const SIZE_VALUES: readonly SizeChoice[] = [
  'original',
  ...LONG_EDGE_PRESETS.map(String).filter((value) => isLongEdgeChoice(value)),
]

function isOutputFormat(value: string): value is OutputFormat {
  return (OUTPUT_FORMATS as readonly string[]).includes(value)
}

function isSizeChoice(value: string): value is SizeChoice {
  return (SIZE_VALUES as readonly string[]).includes(value)
}

interface Timing {
  startedAt: number
  finishedAt: number | null
}

/** Seconds a finished batch took, or null while it is still running. */
function elapsedOf(timing: Timing | null): number | null {
  const finishedAt = timing?.finishedAt ?? null
  return timing === null || finishedAt === null
    ? null
    : (finishedAt - timing.startedAt) / MILLISECONDS
}

function keyOf(entry: BulkFile): string {
  return `${entry.relativePath}:${String(entry.file.size)}`
}

function dedupe(existing: readonly BulkFile[], incoming: readonly BulkFile[]): BulkFile[] {
  const seen = new Set(existing.map((entry) => keyOf(entry)))
  const merged = [...existing]
  for (const entry of incoming) {
    if (seen.has(keyOf(entry))) {
      continue
    }

    seen.add(keyOf(entry))
    merged.push(entry)
  }
  return merged.slice(0, MAX_BULK_FILES)
}

function StatusIcon({ job }: { job: JobState<BulkJobInput, BulkResult> }) {
  switch (job.status) {
    case 'done': {
      return <CheckCircle2 aria-hidden="true" className="size-4 text-emerald-600" />
    }
    case 'failed': {
      return <AlertTriangle aria-hidden="true" className="size-4 text-rose-600" />
    }
    case 'running': {
      return <Loader2 aria-hidden="true" className="size-4 animate-spin text-brand-600" />
    }
    case 'cancelled': {
      return <X aria-hidden="true" className="size-4 text-ink-muted" />
    }
    case 'queued': {
      return (
        <span aria-hidden="true" className="inline-block size-4 rounded-full border border-line" />
      )
    }
  }
}

/** Catalogue keys for each job status; translated where the row is drawn. */
const STATUS_LABELS = {
  queued: 'bulk.status.queued',
  running: 'bulk.status.processing',
  done: 'bulk.status.done',
  failed: 'bulk.status.failed',
  cancelled: 'bulk.status.cancelled',
} as const satisfies Record<JobState<BulkJobInput, BulkResult>['status'], string>

/**
 * Bulk watermarking: pick photos, a preset and output settings, run them
 * through the worker pool with progress, cancel and retry, then download
 * everything as one ZIP or file by file.
 */
export function BulkTool(props: BulkToolProps) {
  return <BulkSession key={props.organizationId} {...props} />
}

function BulkSession({ organizationId, organizationName, canSave = false }: BulkToolProps) {
  const { t } = useTranslation()
  // Rendered from deferred copies: TanStack Query updates arrive through an
  // external store that renders synchronously, lengthening mobile hydration.
  const presets = useDeferredValue(useQuery(watermarksQueryOptions(organizationId)))
  const publicConfig = useDeferredValue(useQuery(publicConfigQueryOptions))
  const [isAdjustmentsOpen, setIsAdjustmentsOpen] = useState(false)
  const { snapshot, workers, add, start, setOverride, pause, resume, cancel, retry, clear } =
    useBulkQueue(organizationId)
  const inputRef = useRef<HTMLInputElement>(null)
  const folderInputRef = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<BulkFile[]>([])
  const [namePattern, setNamePattern] = useState(DEFAULT_NAME_PATTERN)
  const [showAll, setShowAll] = useState(false)
  const [skippedNote, setSkippedNote] = useState<string | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [cloudSave, setCloudSave] = useState<{ ok: boolean; text: string } | null>(null)
  // The job whose photo is open in the override dialog, or null.
  const [adjusting, setAdjusting] = useState<{ id: string; input: BulkJobInput } | null>(null)
  const canPickFolder = canPickDirectory()
  // The preset gate can mount this input after the component's first effect.
  // Attach its untyped directory attribute to each actual node as it appears.
  const attachFolderInput = useCallback((input: HTMLInputElement | null) => {
    folderInputRef.current = input
    input?.setAttribute('webkitdirectory', '')
  }, [])
  // OS launches also arrive while this route is already open. They must not
  // wait for the separate, transactional Android share-target inbox.
  useEffect(
    () =>
      subscribeLaunchFiles('/app/bulk', (incoming) => {
        const scan = collectMedia(incoming)
        setFiles((previous) => dedupe(previous, scan.files))
      }),
    [],
  )
  // Consume the account-bound Android share-target inbox once on mount.
  useEffect(() => {
    const owner = captureOfflineOwner()
    let isDisposed = false
    const assertCurrent = () => {
      owner.assertCurrent()
      if (isDisposed) throw new Error('The shared-file destination was closed.')
    }
    void (async () => {
      const shared = await consumeSharedFiles(owner.userId, assertCurrent)
      assertCurrent()
      if (shared.length === 0) {
        return
      }
      const scan = collectMedia(shared)
      setFiles((previous) => dedupe(previous, scan.files))
    })().catch((error: unknown) => {
      if (isDisposed) return
      try {
        owner.assertCurrent()
      } catch {
        return
      }
      setImportError(describeError(error))
    })
    return () => {
      isDisposed = true
    }
  }, [])
  /** Chosen presets in the order they were ticked, which is the order they are drawn. */
  const [presetIds, setPresetIds] = useState<string[]>([])
  const [format, setFormat] = useState<OutputFormat>(IMAGE_EXPORT_DEFAULTS.format)
  const [videoOptions, setVideoOptions] = useState<VideoOutputChoice>({
    quality: 'high',
    resolution: 'original',
  })
  const [galleryFolder, setGalleryFolder] = useState<string | null>(null)
  const [quality, setQuality] = useState<number>(IMAGE_EXPORT_DEFAULTS.quality)
  const [policy, setPolicy] = useState<MetadataPolicy>(DEFAULT_METADATA_POLICY)
  const [wantsInvisible, setWantsInvisible] = useState(false)
  const [invisibleMessage, setInvisibleMessage] = useState(organizationName)
  const [size, setSize] = useState<SizeChoice>('original')
  const [orientation, setOrientation] = useState<Orientation>(IDENTITY_ORIENTATION)
  const [adjust, setAdjust] = useState<Adjustments>(IDENTITY_ADJUSTMENTS)
  const [border, setBorder] = useState<Border | null>(null)
  const [isZipping, setIsZipping] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [zipError, setZipError] = useState<string | null>(null)
  const [saving, setSaving] = useState<SaveProgress | null>(null)
  const queryClient = useQueryClient()
  const [timing, setTiming] = useState<Timing | null>(null)

  const specs = selectedSpecs(presetIds, presets.data)
  const hasPresets = specs.length > 0
  /** The gallery records one preset per photo: the first one applied. */
  const presetId = presetIds[0] ?? null
  const hasStarted = snapshot.jobs.length > 0
  const counts = useMemo(() => {
    const tally = { done: 0, failed: 0, cancelled: 0, running: 0, queued: 0 }
    for (const job of snapshot.jobs) {
      tally[job.status] += 1
    }
    return tally
  }, [snapshot.jobs])
  const finished = counts.done + counts.failed + counts.cancelled
  const customCount = snapshot.jobs.filter((job) => job.input.override !== null).length
  const results = snapshot.jobs.filter((job) => job.output !== null)
  const photoResults = results.filter((job) => job.output?.blob.type.startsWith('image/') === true)
  const hasVideos = files.some((entry) => bulkMediaKind(entry.file) === 'video')
  const elapsedSeconds = elapsedOf(timing)

  // One uniform row shape before and after the batch starts; the list is
  // capped at `VISIBLE_ROW_LIMIT` until the user asks to see all, so a
  // 500-photo batch never renders 500 rows at once.
  const rows: {
    file: File
    relativePath: string
    job: JobState<BulkJobInput, BulkResult> | null
  }[] = hasStarted
    ? snapshot.jobs.map((job) => ({
        file: job.input.file,
        relativePath: job.input.relativePath,
        job,
      }))
    : files.map((entry) => ({ file: entry.file, relativePath: entry.relativePath, job: null }))
  const visibleRows = showAll ? rows : rows.slice(0, VISIBLE_ROW_LIMIT)

  const sizeOptions: readonly SelectOption<SizeChoice>[] = [
    { value: 'original', label: t('bulk.size.original') },
    ...LONG_EDGE_PRESETS.map((side) => ({
      value: String(side) as SizeChoice,
      label: t('bulk.size.fit', { side }),
    })),
  ]

  /** One photo to the platform share sheet; a refusal shows where ZIP errors do. */
  async function shareOutput(output: BulkResult) {
    try {
      await shareFile(output.blob, output.fileName)
    } catch (error) {
      setZipError(describeError(error))
    }
  }

  const presetName = presets.data?.find((candidate) => candidate.id === presetId)?.name ?? ''
  const namePatternId = useId()
  const nameFeedbackId = `${namePatternId}-feedback`
  const namePreview = (() => {
    try {
      const first = files[0]
      const example = resolveNamePattern(namePattern, {
        name: first === undefined ? 'photo' : baseName(first.file.name),
        index: 1,
        count: Math.max(files.length, 1),
        date: new Date(),
        preset: presetName === '' ? 'preset' : presetName,
        width: PREVIEW_WIDTH,
        height: PREVIEW_HEIGHT,
      })
      return {
        text: t('bulk.names.example', { example: `${example}.${extensionFor(format)}` }),
        isInvalid: false,
      }
    } catch {
      return { text: t('bulk.names.mustProduceName'), isInvalid: true }
    }
  })()

  function settings(): BulkSettings {
    const message = invisibleMessage.trim()
    const willEmbedMark = format === 'image/png' && wantsInvisible && message.length > 0
    const output: EncodeOptions = {
      format,
      quality,
      metadata: effectivePolicy(policy, format),
      ...(willEmbedMark && { invisible: { message } }),
    }
    return {
      output,
      video: videoOptions,
      fitLongestSide: size === 'original' ? null : Number(size),
      orientation: { turns: orientation.turns, flipX: orientation.flipX, flipY: orientation.flipY },
      adjust,
      border,
      namePattern,
      presetName,
    }
  }

  /** The editor document the override dialog starts from: the batch settings as layers. */
  function batchDocument(): EditorDocument {
    const layers = presetIds.flatMap((id) => {
      const preset = presets.data?.find((candidate) => candidate.id === id)
      return preset === undefined ? [] : [createLayer(id, preset.spec)]
    })
    return {
      ...EMPTY_DOCUMENT,
      layers,
      orientation: { ...orientation, straighten: 0 },
      adjust,
      border,
    }
  }

  function applyOverride(document: EditorDocument): void {
    if (adjusting !== null) {
      void setOverride(adjusting.id, document)
    }
    setAdjusting(null)
  }

  /** Copies the dialog's layers and adjustments into the batch and clears every override. */
  function applyOverrideToAll(document: EditorDocument): void {
    setPresetIds(document.layers.map((layer) => layer.presetId))
    setAdjust(document.adjust)
    setBorder(document.border)
    setOrientation(document.orientation)
    for (const job of snapshot.jobs) {
      void setOverride(job.id, null)
    }
    setAdjusting(null)
  }

  function removeOverride(): void {
    if (adjusting !== null) {
      void setOverride(adjusting.id, null)
    }
    setAdjusting(null)
  }

  function addScan(scan: { files: BulkFile[]; skipped: number }) {
    setFiles((previous) => dedupe(previous, scan.files))
    setSkippedNote(scan.skipped === 0 ? null : t('bulk.skipped', { count: scan.skipped }))
  }

  function addFiles(list: FileList | File[]) {
    addScan(collectMedia([...list]))
  }

  async function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    // `items` and `webkitGetAsEntry` power folder drops; both are absent in
    // jsdom and on some browsers, so fall back to the plain file list.
    const list = event.dataTransfer.items as DataTransferItemList | undefined
    const entries: FileSystemEntry[] = []
    for (let index = 0; list !== undefined && index < list.length; index += 1) {
      const entry = list[index]?.webkitGetAsEntry()
      if (entry !== null && entry !== undefined) {
        entries.push(entry)
      }
    }
    if (entries.some((entry) => entry.isDirectory)) {
      addScan(await readEntries(entries))
    } else {
      addFiles(event.dataTransfer.files)
    }
  }

  function togglePreset(id: string, isChecked: boolean) {
    setPresetIds((previous) =>
      isChecked
        ? [...previous.filter((other) => other !== id), id]
        : previous.filter((other) => other !== id),
    )
  }

  async function run() {
    if (!hasPresets) {
      return
    }
    clear()
    await add(files)
    const startedAt = performance.now()
    setTiming({ startedAt, finishedAt: null })
    setZipError(null)
    setSaving(null)
    await start(specs, settings())
    setTiming({ startedAt, finishedAt: performance.now() })
  }

  async function runRetry() {
    if (!hasPresets) {
      return
    }
    retry()
    await start(specs, settings())
  }

  /** Uploads every finished result one at a time; a failure does not stop the rest. */
  async function saveAll() {
    const outputs = photoResults.flatMap((job) => (job.output === null ? [] : [job.output]))
    const progress: SaveProgress = { done: 0, total: outputs.length, failed: 0 }
    setSaving({ ...progress })
    setZipError(null)
    const owner = captureOfflineOwner()
    for (const output of outputs) {
      owner.assertCurrent()
      try {
        if (output.width === null || output.height === null)
          throw new Error('Missing image dimensions.')
        await uploadPhoto(organizationId, {
          blob: output.blob,
          folderId: galleryFolder,
          name: output.fileName,
          width: output.width,
          height: output.height,
          presetId,
        })
      } catch {
        progress.failed += 1
      }
      progress.done += 1
      setSaving({ ...progress })
    }
    await queryClient.invalidateQueries({ queryKey: ['organization', organizationId] })
  }

  async function downloadZip() {
    setIsZipping(true)
    setZipError(null)
    try {
      const entries = results.flatMap((job) =>
        job.output === null
          ? []
          : {
              name: zipPath(job.output.relativePath, job.output.fileName),
              blob: job.output.blob,
              assetNotice: job.output.assetNotice,
            },
      )
      const blob = await zipEntries(entries)
      downloadBlob(blob, `watermarked-${String(entries.length)}-files.zip`)
    } catch (error_) {
      setZipError(describeError(error_))
    } finally {
      setIsZipping(false)
    }
  }

  /** A CSV report of every job in the batch. */
  function downloadReport() {
    const presetNames = presetIds
      .map((id) => presets.data?.find((candidate) => candidate.id === id)?.name ?? id)
      .join('; ')
    const reportRows: ReportRow[] = snapshot.jobs.map((job) => ({
      source: job.input.file.name,
      relativePath: job.input.relativePath,
      output: job.output?.fileName ?? '',
      status: job.status,
      width: job.output?.width ?? null,
      height: job.output?.height ?? null,
      durationMs: job.durationMs,
      error: job.error,
      presets: presetNames,
      override: job.input.override !== null,
    }))
    downloadBlob(new Blob([buildReportCsv(reportRows)], { type: 'text/csv' }), 'report.csv')
  }

  return (
    <PresetGate query={presets} emptyHint={t('bulk.emptyHint')}>
      {(list) => (
        <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <Card className="flex min-w-0 flex-col gap-4 p-4">
            <div
              onDragEnter={(event) => {
                event.preventDefault()
                setIsDragging(true)
              }}
              onDragOver={(event) => {
                event.preventDefault()
              }}
              onDragLeave={() => {
                setIsDragging(false)
              }}
              onDrop={(event) => {
                void onDrop(event)
              }}
              className={`relative flex min-h-80 flex-col items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed px-6 py-10 text-center transition-all sm:px-10 ${isDragging ? 'scale-[1.01] border-brand-500 bg-brand-100/65 shadow-card dark:bg-brand-900/45' : 'border-brand-300/70 bg-white/35 dark:border-brand-700/70 dark:bg-black/10'}`}
            >
              <input
                ref={inputRef}
                type="file"
                accept={BULK_ACCEPTED_TYPES}
                multiple
                aria-label={t('bulk.addPhotos')}
                className="sr-only"
                onChange={(event) => {
                  if (event.currentTarget.files !== null) {
                    addFiles(event.currentTarget.files)
                  }
                  event.currentTarget.value = ''
                }}
              />
              <input
                ref={attachFolderInput}
                type="file"
                accept={BULK_ACCEPTED_TYPES}
                multiple
                aria-label={t('bulk.addFolder')}
                className="sr-only"
                onChange={(event) => {
                  if (event.currentTarget.files !== null) {
                    addFiles(event.currentTarget.files)
                  }
                  event.currentTarget.value = ''
                }}
              />
              <span className="glass-control mb-5 inline-flex size-16 items-center justify-center rounded-2xl border text-brand-700 shadow-card dark:text-brand-200">
                <ImagePlus aria-hidden="true" className="size-8" />
              </span>
              <p className="text-xl font-semibold tracking-tight text-ink">{t('bulk.dropHint')}</p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <Button
                  type="button"
                  size="lg"
                  disabled={snapshot.isRunning}
                  onClick={() => {
                    inputRef.current?.click()
                  }}
                >
                  {t('bulk.addPhotos')}
                </Button>
                {canPickFolder ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    disabled={snapshot.isRunning}
                    onClick={() => {
                      folderInputRef.current?.click()
                    }}
                  >
                    {t('bulk.addFolder')}
                  </Button>
                ) : null}
              </div>
              <div className="mt-6 flex w-full max-w-2xl flex-wrap items-center justify-center gap-2 border-t border-line/80 pt-5">
                <TakePhotoButton
                  onCapture={(file) => {
                    addFiles([file])
                  }}
                />
                <UrlImportDialog
                  organizationId={organizationId}
                  onImport={(file) => {
                    addFiles([file])
                  }}
                  trigger={
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={snapshot.isRunning}
                    >
                      <Link2 aria-hidden="true" className="size-4" />
                      {t('bulk.fromLink')}
                    </Button>
                  }
                />
                {publicConfig.data === undefined ? null : (
                  <CloudImportButtons
                    mediaKinds={['image', 'document', 'video']}
                    config={publicConfig.data}
                    disabled={snapshot.isRunning}
                    onImport={(cloudFiles) => {
                      setImportError(null)
                      addFiles(cloudFiles)
                    }}
                    onError={(message) => {
                      setImportError(message)
                    }}
                  />
                )}
              </div>
              <p className="mt-5 max-w-2xl text-xs leading-5 text-ink-muted">
                {t('bulk.capacity', {
                  max: MAX_BULK_FILES,
                  count: files.some((entry) => bulkMediaKind(entry.file) !== 'image') ? 1 : workers,
                })}
              </p>
            </div>

            {skippedNote === null ? null : (
              <p className="text-xs text-amber-600" role="status">
                {skippedNote}
              </p>
            )}
            {importError === null ? null : (
              <Alert tone="error" title={t('bulk.importErrorTitle')}>
                {importError}
              </Alert>
            )}

            <WatchFolder organizationId={organizationId} specs={specs} settings={settings()} />

            {files.length === 0 ? null : (
              <section aria-labelledby="bulk-files-heading" className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <h2 id="bulk-files-heading" className="text-sm font-semibold">
                    {t('bulk.photoCount', { count: files.length })}
                  </h2>
                  {snapshot.isRunning ? null : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setFiles([])
                        clear()
                        setTiming(null)
                      }}
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                      {t('bulk.clearList')}
                    </Button>
                  )}
                </div>
                {hasStarted ? (
                  <>
                    <progress
                      aria-label={t('bulk.batchProgress')}
                      max={snapshot.jobs.length}
                      value={finished}
                      className="h-2 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-brand-600"
                    />
                    <p className="text-xs text-ink-muted" aria-live="polite">
                      {t('bulk.progress.finished', {
                        done: finished,
                        total: snapshot.jobs.length,
                      })}
                      {counts.failed > 0 ? t('bulk.progress.failed', { n: counts.failed }) : ''}
                      {counts.cancelled > 0
                        ? t('bulk.progress.cancelled', { n: counts.cancelled })
                        : ''}
                      {customCount > 0 ? t('bulk.progress.custom', { n: customCount }) : ''}
                      {elapsedSeconds === null || elapsedSeconds === 0
                        ? ''
                        : t('bulk.progress.rate', {
                            seconds: elapsedSeconds.toFixed(1),
                            rate: (counts.done / elapsedSeconds).toFixed(1),
                          })}
                      {t('bulk.progress.end')}
                    </p>
                  </>
                ) : null}
                <ul
                  aria-label={t('bulk.photosList')}
                  className="divide-y divide-line rounded-lg border border-line"
                >
                  {visibleRows.map((row) => {
                    const { job, file, relativePath } = row
                    return (
                      <li
                        key={`${relativePath}:${String(file.size)}`}
                        className="flex items-center gap-2 px-3 py-2 text-sm"
                      >
                        {job === null ? (
                          <span
                            aria-hidden="true"
                            className="inline-block size-4 rounded-full border border-line"
                          />
                        ) : (
                          <StatusIcon job={job} />
                        )}
                        <span className="min-w-0 flex-1 truncate" title={relativePath}>
                          {relativePath}
                        </span>
                        <span className="text-xs text-ink-muted">{formatBytes(file.size)}</span>
                        {job?.input.override == null ? null : (
                          <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-800 dark:bg-brand-900/50 dark:text-brand-100">
                            {t('bulk.custom')}
                          </span>
                        )}
                        {job === null ? (
                          <span className="sr-only">{t('bulk.selected')}</span>
                        ) : (
                          <span className="w-20 text-end text-xs text-ink-muted">
                            {t(STATUS_LABELS[job.status])}
                          </span>
                        )}
                        {job === null || bulkMediaKind(file) !== 'image' ? null : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t('bulk.adjustPhoto', { name: relativePath })}
                            onClick={() => {
                              setAdjusting({ id: job.id, input: job.input })
                            }}
                          >
                            <SlidersHorizontal aria-hidden="true" className="size-4" />
                          </Button>
                        )}
                        {job?.error === undefined || job.error === null ? null : (
                          <span className="text-xs text-rose-600" role="alert">
                            {job.failure === null ? job.error : describeError(job.failure)}
                          </span>
                        )}
                        {job?.output === undefined || job.output === null ? null : (
                          <>
                            {canShareFiles(job.output.blob.type) ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t('bulk.sharePhoto', { name: job.output.fileName })}
                                onClick={() => {
                                  if (job.output !== null) {
                                    void shareOutput(job.output)
                                  }
                                }}
                              >
                                <Share2 aria-hidden="true" className="size-4" />
                              </Button>
                            ) : null}
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={t('bulk.downloadPhoto', { name: job.output.fileName })}
                              onClick={() => {
                                if (job.output !== null) {
                                  downloadBlob(job.output.blob, job.output.fileName)
                                }
                              }}
                            >
                              <Download aria-hidden="true" className="size-4" />
                            </Button>
                          </>
                        )}
                        {job === null && !snapshot.isRunning ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t('bulk.removePhoto', { name: relativePath })}
                            onClick={() => {
                              setFiles((previous) =>
                                previous.filter((candidate) => candidate.file !== file),
                              )
                            }}
                          >
                            <X aria-hidden="true" className="size-4" />
                          </Button>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
                {rows.length > visibleRows.length ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="self-start"
                    onClick={() => {
                      setShowAll(true)
                    }}
                  >
                    {t('bulk.showAll', { count: rows.length })}
                  </Button>
                ) : null}
              </section>
            )}
          </Card>

          <AfterFirstCommit>
            <Card className="flex min-w-0 flex-col gap-5">
              <PresetChecklist
                presets={list}
                selectedIds={presetIds}
                disabled={snapshot.isRunning}
                onToggle={togglePreset}
                hint={t('bulk.presetHint')}
              />
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">{t('bulk.format')}</span>
                <Select
                  aria-label={t('bulk.format')}
                  value={format}
                  options={FORMAT_OPTIONS}
                  disabled={snapshot.isRunning}
                  onChange={(next) => {
                    if (isOutputFormat(next)) {
                      setFormat(next)
                    }
                  }}
                />
              </div>
              <SliderField
                label={t('bulk.quality')}
                value={quality}
                min={MIN_QUALITY}
                max={1}
                step={QUALITY_STEP}
                format={(value) => `${String(Math.round(value * PERCENT))}%`}
                disabled={format === 'image/png' || snapshot.isRunning}
                onChange={setQuality}
              />
              <MetadataPolicyField policy={policy} format={format} onChange={setPolicy} />
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-sm font-medium">
                  <span>{t('bulk.invisibleMark')}</span>
                  <Switch
                    aria-label={t('bulk.invisibleMark')}
                    isChecked={wantsInvisible}
                    disabled={format !== 'image/png' || snapshot.isRunning}
                    onCheckedChange={setWantsInvisible}
                  />
                </div>
                {format === 'image/png' ? (
                  wantsInvisible ? (
                    <Input
                      aria-label={t('bulk.invisibleMessage')}
                      value={invisibleMessage}
                      maxLength={MAX_INVISIBLE_MESSAGE_LENGTH}
                      disabled={snapshot.isRunning}
                      onChange={(event) => {
                        setInvisibleMessage(event.currentTarget.value)
                      }}
                    />
                  ) : null
                ) : (
                  <p className="text-xs text-ink-muted">{t('bulk.choosePng')}</p>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">{t('bulk.size.label')}</span>
                <Select
                  aria-label={t('bulk.size.label')}
                  value={size}
                  options={sizeOptions}
                  disabled={snapshot.isRunning}
                  onChange={(next) => {
                    if (isSizeChoice(next)) {
                      setSize(next)
                    }
                  }}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={namePatternId} className="text-sm font-medium">
                  {t('bulk.fileNames')}
                </label>
                <Input
                  id={namePatternId}
                  aria-describedby={nameFeedbackId}
                  aria-invalid={namePreview.isInvalid}
                  value={namePattern}
                  disabled={snapshot.isRunning}
                  onChange={(event) => {
                    setNamePattern(event.currentTarget.value)
                  }}
                />
                <p id={nameFeedbackId} className="text-xs text-ink-muted">
                  {t('bulk.tokensLabel', {
                    tokens: '{name} {index} {count} {date} {preset} {width} {height}',
                  })}{' '}
                  {namePreview.text}
                </p>
              </div>

              <details
                className="rounded-lg border border-line"
                data-testid="bulk-adjustments"
                onToggle={(event) => {
                  setIsAdjustmentsOpen(event.currentTarget.open)
                }}
              >
                <summary className="cursor-pointer px-3 py-2 text-sm font-medium">
                  {t('bulk.photoAdjustments')}
                </summary>
                {isAdjustmentsOpen ? (
                  <div className="flex flex-col gap-4 border-t border-line p-3">
                    <OrientationControls orientation={orientation} onChange={setOrientation} />
                    <AdjustPanel
                      adjust={adjust}
                      onChange={setAdjust}
                      photoFile={
                        files.find((entry) => bulkMediaKind(entry.file) === 'image')?.file ?? null
                      }
                    />
                    <FrameControls border={border} onChange={setBorder} />
                  </div>
                ) : null}
              </details>

              <p className="text-xs text-ink-muted">{t('bulk.media.imageSettingsHint')}</p>
              {hasVideos ? (
                <section
                  className="flex flex-col gap-3 border-t border-line pt-4"
                  aria-label={t('bulk.media.videoOutput')}
                >
                  <h2 className="text-sm font-semibold">{t('bulk.media.videoOutput')}</h2>
                  <VideoOutputSettings
                    value={videoOptions}
                    onChange={setVideoOptions}
                    disabled={snapshot.isRunning}
                  />
                </section>
              ) : null}
              <div className="flex flex-wrap gap-2">
                {snapshot.isRunning || snapshot.isPaused ? (
                  <>
                    {snapshot.isPaused ? (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          void resume()
                        }}
                      >
                        {t('bulk.resume')}
                      </Button>
                    ) : (
                      <Button type="button" variant="secondary" onClick={pause}>
                        {t('bulk.pause')}
                      </Button>
                    )}
                    <Button type="button" variant="danger" onClick={cancel}>
                      {t('bulk.cancel')}
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    disabled={files.length === 0 || !hasPresets}
                    onClick={() => {
                      void run()
                    }}
                  >
                    {t('bulk.start')}
                  </Button>
                )}
                {!snapshot.isRunning && counts.failed + counts.cancelled > 0 ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      void runRetry()
                    }}
                  >
                    <RotateCcw aria-hidden="true" className="size-4" />
                    {t('bulk.retry', { count: counts.failed + counts.cancelled })}
                  </Button>
                ) : null}
              </div>
              {results.length > 0 && !snapshot.isRunning ? (
                <div className="flex flex-col gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    isPending={isZipping}
                    onClick={() => {
                      void downloadZip()
                    }}
                  >
                    {isZipping ? null : <FolderArchive aria-hidden="true" className="size-4" />}
                    {t('bulk.downloadZip', { count: results.length })}
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={downloadReport}>
                    {t('bulk.downloadReport')}
                  </Button>
                  {canSave && photoResults.length > 0 ? (
                    <FolderPicker
                      organizationId={organizationId}
                      kind="photo"
                      value={galleryFolder}
                      onChange={setGalleryFolder}
                      canCreate
                      disabled={saving !== null && saving.done < saving.total}
                    />
                  ) : null}
                  {canSave && photoResults.length > 0 ? (
                    <Button
                      type="button"
                      variant="secondary"
                      isPending={saving !== null && saving.done < saving.total}
                      disabled={saving !== null && saving.done === saving.total}
                      onClick={() => {
                        void saveAll()
                      }}
                    >
                      {saving === null ? <Images aria-hidden="true" className="size-4" /> : null}
                      {saving === null
                        ? t('bulk.saveToGallery', { count: photoResults.length })
                        : t('bulk.savedProgress', {
                            done: saving.done - saving.failed,
                            total: saving.total,
                          })}
                    </Button>
                  ) : null}
                  {photoResults.length === results.length ? null : (
                    <p className="text-xs text-ink-muted">{t('bulk.media.galleryHint')}</p>
                  )}
                  {saving !== null && saving.done === saving.total ? (
                    <Alert tone={saving.failed === 0 ? 'success' : 'error'}>
                      <Trans
                        i18nKey={saving.failed === 0 ? 'bulk.allSaved' : 'bulk.someSaved'}
                        values={{ failed: saving.failed }}
                        components={{
                          galleryLink: <Link to="/app/gallery" className="font-medium underline" />,
                        }}
                      />
                    </Alert>
                  ) : null}
                  {publicConfig.data === undefined ? null : (
                    <CloudSaveButtons
                      config={publicConfig.data}
                      disabled={snapshot.isRunning}
                      getUploads={() =>
                        results.flatMap((job) =>
                          job.output === null
                            ? []
                            : { name: job.output.fileName, blob: job.output.blob },
                        )
                      }
                      onSaved={(provider, count) => {
                        setCloudSave({
                          ok: true,
                          text: t('bulk.savedToCloud', {
                            count,
                            provider: PROVIDER_LABELS[provider],
                          }),
                        })
                      }}
                      onError={(message) => {
                        setCloudSave({ ok: false, text: message })
                      }}
                    />
                  )}
                  {cloudSave === null ? null : (
                    <Alert tone={cloudSave.ok ? 'success' : 'error'}>{cloudSave.text}</Alert>
                  )}
                  {zipError === null ? null : <Alert tone="error">{zipError}</Alert>}
                </div>
              ) : null}
              <p className="text-xs text-ink-muted">{t('bulk.privacyNote')}</p>
            </Card>
          </AfterFirstCommit>
          {adjusting === null ? null : (
            <OverrideDialog
              organizationId={organizationId}
              organizationName={organizationName}
              file={adjusting.input.file}
              fileName={adjusting.input.relativePath}
              document={adjusting.input.override ?? batchDocument()}
              hasOverride={adjusting.input.override !== null}
              onApply={applyOverride}
              onApplyToAll={applyOverrideToAll}
              onRemove={removeOverride}
              onClose={() => {
                setAdjusting(null)
              }}
            />
          )}
        </div>
      )}
    </PresetGate>
  )
}
