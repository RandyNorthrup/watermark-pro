/**
 * Turns one photo file into one watermarked output through the worker pool.
 * Decoding happens on the main thread (the only place `File` can be turned
 * into a bitmap), everything after that in a worker. The abort signal is
 * honoured between the two steps; a render already in a worker completes
 * and its result is discarded by the queue.
 */
import {
  type Adjustments,
  isIdentityAdjustments,
  isIdentityOrientation,
  type Orientation,
} from '../../shared/adjustments'
import { artworkLicenseNotice } from '../../shared/asset-licenses'
import type { PhotoMetadata } from '../../shared/metadata'
import type { WatermarkSpec } from '../../shared/watermark'
import { fitLongestSide, isSameSize } from '../editor/geometry'
import type { EditorDocument } from '../editor/state'
import { documentTransform } from '../editor/transform'
import type { EncodeOptions } from '../engine/encode'
import { closeInputBitmaps } from '../engine/engine'
import { canCarryInvisibleMark } from '../engine/invisible'
import type { Size } from '../engine/layout'
import type { RawMetadata } from '../engine/metadata/segments'
import { orientedSize } from '../engine/orient'
import { transformedOutputSize } from '../engine/output-size'
import type { Border, Transform } from '../engine/pipeline'
import { seedFor } from '../engine/random'
import { isHeicFile } from '../heic/heic-files'
import type { MarkResources } from '../lib/mark-resources'
import { baseName, specForPhoto } from '../lib/spec-tokens'
import { isRawFile } from '../raw/raw-files'
import type { VideoQuality, VideoResolution } from '../video/plan'
import { resolveNamePattern } from './names'
import { CancelledError, CodedJobError, isAborted } from './queue'
import type { WorkerPool } from './worker-pool'

/** Position of a photo within a batch, for the `{index}` and `{count}` tokens. */
export interface BatchPosition {
  index: number
  count: number
}

/** One photo to process: the file, its path within a folder, its EXIF, and an optional override. */
export interface BulkJobInput {
  file: File
  relativePath: string
  metadata: PhotoMetadata
  /** When set, the photo is rendered from its own editor document, not the batch settings. */
  override: EditorDocument | null
}

export interface BulkSettings {
  output: EncodeOptions
  /** Downscale so the longest side is at most this many pixels; `null` keeps the size. */
  fitLongestSide: number | null
  /** One orientation for every photo in the batch; straighten is not offered in bulk. */
  orientation: Pick<Orientation, 'turns' | 'flipX' | 'flipY'>
  /** One colour adjustment for every photo in the batch. */
  adjust: Adjustments
  /** An optional matte frame around every photo. */
  border: Border | null
  /** Output file-name pattern (see `names.ts`). */
  namePattern: string
  /** Name of the first ticked preset, for the `{preset}` name token. */
  presetName: string
  /** Video choices are independent of the image export format and adjustment controls. */
  video?: { quality: VideoQuality; resolution: VideoResolution }
}

/** Builds the transform every photo in a batch shares (orientation, resize, adjustments). */
export function bulkTransform(
  sourceSize: { width: number; height: number },
  settings: BulkSettings,
): Transform | undefined {
  const orientation: Orientation = { ...settings.orientation, straighten: 0 }
  const orientedSourceSize = orientedSize(sourceSize, orientation)
  const target =
    settings.fitLongestSide === null
      ? orientedSourceSize
      : fitLongestSide(orientedSourceSize, settings.fitLongestSide)
  const transform: Transform = {}
  if (!isIdentityOrientation(orientation)) {
    transform.orientation = orientation
  }
  if (!isSameSize(target, orientedSourceSize)) {
    transform.resize = target
  }
  if (!isIdentityAdjustments(settings.adjust)) {
    transform.adjust = settings.adjust
  }
  if (settings.border !== null) {
    transform.border = settings.border
  }
  return Object.keys(transform).length === 0 ? undefined : transform
}

/** The photo's output size after resize and an optional matte frame. */
function framedSize(photo: Size, border: Border | null): Size {
  if (border === null || border.width <= 0) {
    return photo
  }
  const offset = Math.round(border.width * Math.min(photo.width, photo.height))
  return { width: photo.width + offset * 2, height: photo.height + offset * 2 }
}

/** The final output size a batch produces for one source, for `{width}`/`{height}`. */
export function bulkOutputSize(sourceSize: Size, settings: BulkSettings): Size {
  const orientation: Orientation = { ...settings.orientation, straighten: 0 }
  const oriented = orientedSize(sourceSize, orientation)
  const target =
    settings.fitLongestSide === null ? oriented : fitLongestSide(oriented, settings.fitLongestSide)
  return framedSize(target, settings.border)
}

/** The marks to draw for one job: the override's layers, else the batch presets. */
export function marksForJob(
  input: BulkJobInput,
  specs: readonly WatermarkSpec[],
): readonly WatermarkSpec[] {
  return input.override === null ? specs : input.override.layers.map((layer) => layer.spec)
}

/** The transform for one job: the override document's, else the shared batch transform. */
export function transformForJob(
  input: BulkJobInput,
  sourceSize: Size,
  settings: BulkSettings,
): Transform | undefined {
  return input.override === null
    ? bulkTransform(sourceSize, settings)
    : documentTransform(input.override)
}

/**
 * The finished size of one job, before rendering: for the `{width}`/`{height}`
 * tokens and the invisible-mark capacity check. An override's crop, resize and
 * frame count, as they do when it renders.
 */
export function outputSizeForJob(
  input: BulkJobInput,
  sourceSize: Size,
  settings: BulkSettings,
): Size {
  return input.override === null
    ? bulkOutputSize(sourceSize, settings)
    : transformedOutputSize(sourceSize, documentTransform(input.override))
}

export interface BulkResult {
  assetNotice?: string | undefined
  blob: Blob
  /** The output file's base name plus extension (from the name pattern). */
  fileName: string
  /** The source's path within its folder, so the ZIP can preserve the tree. */
  relativePath: string
  width: number | null
  height: number | null
}

const EXTENSIONS: Record<EncodeOptions['format'], string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

/** The output file's extension for a format. */
export function extensionFor(format: EncodeOptions['format']): string {
  return EXTENSIONS[format]
}

/** A camera RAW file is converted on the device first (`raw/raw-client.ts`, loaded on demand). */
async function decode(file: File): Promise<ImageBitmap> {
  if (isHeicFile(file)) {
    const { convertHeicFile } = await import('../heic/heic-client')
    return await createImageBitmap(await convertHeicFile(file))
  }
  if (isRawFile(file)) {
    const { convertRawFile } = await import('../raw/raw-client')
    return await createImageBitmap(await convertRawFile(file))
  }
  try {
    return await createImageBitmap(file)
  } catch {
    throw new Error(`${file.name} is not an image this browser can decode`)
  }
}

export class BulkProcessor {
  readonly #pool: WorkerPool
  readonly #resources: MarkResources

  constructor(pool: WorkerPool, resources: MarkResources) {
    this.#pool = pool
    this.#resources = resources
  }

  async process(
    input: BulkJobInput,
    specs: readonly WatermarkSpec[],
    settings: BulkSettings,
    position: BatchPosition,
    signal: AbortSignal,
  ): Promise<BulkResult> {
    if (isAborted(signal)) {
      throw new CancelledError()
    }
    const { file, metadata } = input
    const source = await decode(file)
    const sourceSize = { width: source.width, height: source.height }
    const outputSize = outputSizeForJob(input, sourceSize, settings)
    const invisible = settings.output.invisible
    if (
      invisible !== undefined &&
      !canCarryInvisibleMark(outputSize.width, outputSize.height, invisible.message)
    ) {
      source.close()
      throw new CodedJobError(
        'invisibleTooSmall',
        `${file.name} is too small for an invisible mark with this message`,
      )
    }
    const inputs = await this.#resources.resolve(
      marksForJob(input, specs).map((spec) =>
        specForPhoto(spec, file, {
          metadata,
          index: position.index,
          count: position.count,
          output: outputSize,
        }),
      ),
      seedFor(file),
    )
    if (isAborted(signal)) {
      closeInputBitmaps({ ...inputs, source, output: settings.output })
      throw new CancelledError()
    }
    const transform = transformForJob(input, sourceSize, settings)
    const raw: RawMetadata = { exif: metadata.exif, xmp: metadata.xmp, density: metadata.density }
    const result = await this.#pool.apply({
      ...inputs,
      source,
      output: settings.output,
      metadata: raw,
      ...(transform !== undefined && { transform }),
    })
    const name = resolveNamePattern(settings.namePattern, {
      name: baseName(file.name),
      index: position.index,
      count: position.count,
      date: metadata.takenAt ?? new Date(file.lastModified),
      preset: settings.presetName,
      width: result.width,
      height: result.height,
    })
    const assetNotice = artworkLicenseNotice(inputs.marks.map((mark) => mark.spec))
    return {
      blob: result.blob,
      ...(assetNotice !== null && { assetNotice }),
      fileName: `${name}.${extensionFor(settings.output.format)}`,
      relativePath: input.relativePath,
      width: result.width,
      height: result.height,
    }
  }
}
