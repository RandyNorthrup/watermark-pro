/**
 * On-device local image and batch watermarking workflows for `@lumafoil/mcp`.
 *
 * Enforces the filesystem realpath sandbox on every input and output file,
 * caches downloaded brand logos in memory for the current process, and only
 * uploads watermarked outputs when `saveToGallery: true` is requested.
 */
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'

import type { PhotoDto, ShareDto } from '../../../src/shared/api'
import type { WatermarkDto } from '../../../src/shared/api-watermark'
import type { LumafoilApiClient } from './api-client'
import type { McpShareExpiryDays } from './constants'
import type { FilesystemSandbox } from './sandbox'
import { type OutputImageFormat, watermarkImageOnDevice } from './watermark-image'
import { watermarkPdfOnDevice } from './watermark-pdf'

const SUPPORTED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp'])
const MAX_BATCH_FILES = 200

export interface LogoCache {
  resolve(assetId: string): Promise<{ readonly bytes: Uint8Array; readonly contentType: string }>
}

/** In-memory per-process logo cache so batches fetch each brand logo only once. */
export function createLogoCache(client: LumafoilApiClient): LogoCache {
  const entries = new Map<string, { readonly bytes: Uint8Array; readonly contentType: string }>()
  return {
    async resolve(assetId) {
      const cached = entries.get(assetId)
      if (cached !== undefined) return cached
      const downloaded = await client.downloadLogo(assetId)
      entries.set(assetId, downloaded)
      return downloaded
    },
  }
}

function defaultOutputPath(inputPath: string, suffix: string, format?: OutputImageFormat): string {
  const parsed = path.parse(inputPath)
  const ext = format === undefined ? parsed.ext : `.${format === 'jpeg' ? 'jpg' : format}`
  return path.join(parsed.dir, `${parsed.name}${suffix}${ext}`)
}

export interface WatermarkSingleImageInput {
  readonly inputPath: string
  readonly outputPath?: string | undefined
  readonly presetId: string
  readonly format?: OutputImageFormat | undefined
  readonly quality?: number | undefined
  readonly allowOverwrite?: boolean | undefined
  readonly saveToGallery?: boolean | undefined
  readonly folderId?: string | null | undefined
}

export interface WatermarkSingleImageOutput {
  readonly inputPath: string
  readonly outputPath: string
  readonly presetId: string
  readonly presetName: string
  readonly width: number
  readonly height: number
  readonly contentType: string
  readonly bytesWritten: number
  readonly savedPhoto?: PhotoDto | undefined
}

/** Applies a workspace preset to one local photo completely on-device. */
export async function runWatermarkImage(
  deps: {
    readonly client: LumafoilApiClient
    readonly sandbox: FilesystemSandbox
    readonly logos: LogoCache
  },
  input: WatermarkSingleImageInput,
  batchPosition?: {
    readonly index: number
    readonly count: number
    readonly preset?: WatermarkDto
  },
): Promise<WatermarkSingleImageOutput> {
  const resolvedInput = await deps.sandbox.resolveInputPath(input.inputPath)
  const desiredOutput =
    input.outputPath ?? defaultOutputPath(resolvedInput, '-watermarked', input.format)
  const resolvedOutput = await deps.sandbox.resolveOutputPath(desiredOutput, {
    sourcePath: resolvedInput,
    allowOverwrite: input.allowOverwrite,
  })
  const preset = batchPosition?.preset ?? (await deps.client.getPreset(input.presetId))
  const [sourceBytes, fileInfo] = await Promise.all([readFile(resolvedInput), stat(resolvedInput)])
  const baseName = path.parse(resolvedInput).name

  const rendered = await watermarkImageOnDevice({
    inputBytes: new Uint8Array(sourceBytes),
    spec: preset.spec,
    format: input.format,
    quality: input.quality,
    includeThumbnail: input.saveToGallery === true,
    tokenContext: {
      date: fileInfo.mtime,
      fileName: baseName,
      index: batchPosition?.index ?? 1,
      count: batchPosition?.count ?? 1,
    },
    resolveLogo: async (assetId) => await deps.logos.resolve(assetId),
  })

  await mkdir(path.dirname(resolvedOutput), { recursive: true })
  await writeFile(resolvedOutput, rendered.bytes)

  let savedPhoto: PhotoDto | undefined
  if (input.saveToGallery === true && rendered.thumbnailBytes !== undefined) {
    savedPhoto = await deps.client.uploadWatermarkedPhoto({
      bytes: rendered.bytes,
      thumbnailBytes: rendered.thumbnailBytes,
      name: path.basename(resolvedOutput),
      contentType: rendered.contentType,
      thumbnailContentType: rendered.thumbnailContentType ?? 'image/jpeg',
      width: rendered.width,
      height: rendered.height,
      presetId: preset.id,
      presetName: preset.name,
      folderId: input.folderId,
    })
  }

  return {
    inputPath: resolvedInput,
    outputPath: resolvedOutput,
    presetId: preset.id,
    presetName: preset.name,
    width: rendered.width,
    height: rendered.height,
    contentType: rendered.contentType,
    bytesWritten: rendered.bytes.byteLength,
    ...(savedPhoto !== undefined && { savedPhoto }),
  }
}

export interface WatermarkBatchInput {
  readonly inputDir: string
  readonly outputDir?: string | undefined
  readonly presetId: string
  readonly format?: OutputImageFormat | undefined
  readonly quality?: number | undefined
  readonly saveToGallery?: boolean | undefined
  readonly folderId?: string | null | undefined
  readonly createShareTitle?: string | undefined
  readonly shareExpiresInDays?: McpShareExpiryDays | undefined
}

export interface WatermarkBatchOutput {
  readonly presetId: string
  readonly presetName: string
  readonly processedCount: number
  readonly items: readonly WatermarkSingleImageOutput[]
  readonly share?: ShareDto | undefined
}

/**
 * Precomputes collision-free output filenames for a batch so inputs sharing a
 * stem (e.g. `photo.jpg` and `photo.png` exported as WebP) never overwrite one
 * another.
 */
function planBatchOutputPaths(
  imageFiles: readonly string[],
  targetDir: string,
  format: WatermarkBatchInput['format'],
): readonly string[] {
  const used = new Set<string>()
  return imageFiles.map((filePath) => {
    const parsed = path.parse(filePath)
    const ext = format === undefined ? parsed.ext : `.${format === 'jpeg' ? 'jpg' : format}`
    const primary = `${parsed.name}${ext}`
    if (!used.has(primary.toLowerCase())) {
      used.add(primary.toLowerCase())
      return path.join(targetDir, primary)
    }
    const sourceExtSlug = parsed.ext.replace(/^\./, '').toLowerCase()
    const withSourceExt = sourceExtSlug === '' ? primary : `${parsed.name}-${sourceExtSlug}${ext}`
    if (!used.has(withSourceExt.toLowerCase())) {
      used.add(withSourceExt.toLowerCase())
      return path.join(targetDir, withSourceExt)
    }
    let suffix = 2
    let candidate = `${parsed.name}-${String(suffix)}${ext}`
    while (used.has(candidate.toLowerCase())) {
      suffix += 1
      candidate = `${parsed.name}-${String(suffix)}${ext}`
    }
    used.add(candidate.toLowerCase())
    return path.join(targetDir, candidate)
  })
}

/** Watermarks every supported image in an approved local directory on-device. */
export async function runWatermarkBatch(
  deps: {
    readonly client: LumafoilApiClient
    readonly sandbox: FilesystemSandbox
    readonly logos: LogoCache
  },
  input: WatermarkBatchInput,
): Promise<WatermarkBatchOutput> {
  const resolvedDir = await deps.sandbox.resolveInputPath(input.inputDir)
  const targetDir =
    input.outputDir === undefined
      ? path.join(resolvedDir, 'watermarked')
      : await deps.sandbox.resolveOutputPath(input.outputDir)

  const entries = await readdir(resolvedDir, { withFileTypes: true })
  const imageFiles = entries
    .filter(
      (entry) =>
        entry.isFile() && SUPPORTED_IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase()),
    )
    .map((entry) => path.join(resolvedDir, entry.name))
    .toSorted((left, right) => left.localeCompare(right))

  if (imageFiles.length > MAX_BATCH_FILES) {
    throw new Error(
      `Directory contains ${String(imageFiles.length)} supported images, exceeding the maximum batch size of ${String(MAX_BATCH_FILES)}. Split the files into smaller batches and retry.`,
    )
  }

  const outputPaths = planBatchOutputPaths(imageFiles, targetDir, input.format)
  const preset = await deps.client.getPreset(input.presetId)
  const shouldSave = input.saveToGallery === true || input.createShareTitle !== undefined
  const items: WatermarkSingleImageOutput[] = []

  for (const [index, filePath] of imageFiles.entries()) {
    const outputPath = outputPaths[index]
    if (outputPath === undefined) {
      throw new Error(`Missing planned output path for ${filePath}.`)
    }
    const item = await runWatermarkImage(
      deps,
      {
        inputPath: filePath,
        outputPath,
        presetId: preset.id,
        format: input.format,
        quality: input.quality,
        saveToGallery: shouldSave,
        folderId: input.folderId,
      },
      { index: index + 1, count: imageFiles.length, preset },
    )
    items.push(item)
  }

  let share: ShareDto | undefined
  if (input.createShareTitle !== undefined) {
    const photoIds = items
      .map((item) => item.savedPhoto?.id)
      .filter((id): id is string => id !== undefined)
    if (photoIds.length > 0) {
      share = await deps.client.createShare({
        title: input.createShareTitle,
        photoIds,
        expiresInDays: input.shareExpiresInDays,
      })
    }
  }

  return {
    presetId: preset.id,
    presetName: preset.name,
    processedCount: items.length,
    items,
    ...(share !== undefined && { share }),
  }
}

export interface WatermarkPdfInput {
  readonly inputPath: string
  readonly outputPath?: string | undefined
  readonly presetId: string
  readonly allowOverwrite?: boolean | undefined
}

/** Applies a workspace preset to every page of a local PDF completely on-device. */
export async function runWatermarkPdf(
  deps: {
    readonly client: LumafoilApiClient
    readonly sandbox: FilesystemSandbox
    readonly logos: LogoCache
  },
  input: WatermarkPdfInput,
): Promise<{
  readonly inputPath: string
  readonly outputPath: string
  readonly presetId: string
  readonly presetName: string
  readonly pageCount: number
  readonly bytesWritten: number
}> {
  const resolvedInput = await deps.sandbox.resolveInputPath(input.inputPath)
  const parsed = path.parse(resolvedInput)
  const desiredOutput = input.outputPath ?? path.join(parsed.dir, `${parsed.name}-watermarked.pdf`)
  const resolvedOutput = await deps.sandbox.resolveOutputPath(desiredOutput, {
    sourcePath: resolvedInput,
    allowOverwrite: input.allowOverwrite,
  })
  const preset = await deps.client.getPreset(input.presetId)
  const [sourceBytes, fileInfo] = await Promise.all([readFile(resolvedInput), stat(resolvedInput)])

  const result = await watermarkPdfOnDevice({
    inputBytes: new Uint8Array(sourceBytes),
    spec: preset.spec,
    tokenContext: { date: fileInfo.mtime, fileName: parsed.name },
    resolveLogo: async (assetId) => await deps.logos.resolve(assetId),
  })

  await mkdir(path.dirname(resolvedOutput), { recursive: true })
  await writeFile(resolvedOutput, result.bytes)

  return {
    inputPath: resolvedInput,
    outputPath: resolvedOutput,
    presetId: preset.id,
    presetName: preset.name,
    pageCount: result.pageCount,
    bytesWritten: result.bytes.byteLength,
  }
}
