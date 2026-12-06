/**
 * On-device image watermarking for `@lumafoil/mcp` using `sharp`.
 *
 * Raw original images are decoded, watermarked, and encoded entirely on the
 * user's device. Only when the caller explicitly requests `saveToGallery: true`
 * are the watermarked output and its thumbnail uploaded to Lumafoil.
 */
import sharp, { type OverlayOptions } from 'sharp'

import type { TextTokenContext, WatermarkSpec } from '../../../src/shared/watermark'
import { MCP_COLOR, MCP_RENDER } from './constants'
import { renderWatermarkSvgOverlay, resolveMarkPlacement } from './watermark-svg'

const THUMBNAIL_MAX_SIDE = 640
const DEFAULT_JPEG_QUALITY = 90
const THUMBNAIL_JPEG_QUALITY = 80
const ALPHA_CHANNEL_INDEX = 3

export type OutputImageFormat = 'jpeg' | 'png' | 'webp'

export interface WatermarkImageOptions {
  readonly inputBytes: Uint8Array
  readonly spec: WatermarkSpec
  readonly format?: OutputImageFormat | undefined
  readonly quality?: number | undefined
  readonly tokenContext?: TextTokenContext | undefined
  readonly includeThumbnail?: boolean | undefined
  readonly resolveLogo?:
    | ((assetId: string) => Promise<{ readonly bytes: Uint8Array; readonly contentType: string }>)
    | undefined
}

export interface WatermarkImageResult {
  readonly bytes: Uint8Array
  readonly contentType: string
  readonly width: number
  readonly height: number
  readonly thumbnailBytes?: Uint8Array | undefined
  readonly thumbnailContentType?: string | undefined
}

function contentTypeFor(format: OutputImageFormat): string {
  switch (format) {
    case 'png': {
      return 'image/png'
    }
    case 'webp': {
      return 'image/webp'
    }
    case 'jpeg': {
      return 'image/jpeg'
    }
  }
}

function detectFormat(sharpFormat: string | undefined): OutputImageFormat {
  if (sharpFormat === 'png') return 'png'
  if (sharpFormat === 'webp') return 'webp'
  return 'jpeg'
}

async function sampleLuminance(buffer: Buffer): Promise<number> {
  const stats = await sharp(buffer).stats()
  const [red, green, blue] = stats.channels
  return red === undefined || green === undefined || blue === undefined
    ? MCP_COLOR.adaptiveBrightnessThreshold
    : (MCP_COLOR.luminanceRed * red.mean +
        MCP_COLOR.luminanceGreen * green.mean +
        MCP_COLOR.luminanceBlue * blue.mean) /
        MCP_COLOR.channelMax
}

async function applyOpacity(pngBuffer: Buffer, opacity: number): Promise<Buffer> {
  if (opacity >= 1) return pngBuffer
  const { data, info } = await sharp(pngBuffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const scaled = Buffer.from(data)
  for (let index = ALPHA_CHANNEL_INDEX; index < scaled.length; index += MCP_COLOR.rgbaChannels) {
    scaled[index] = Math.round((scaled[index] ?? 0) * opacity)
  }
  return await sharp(scaled, {
    raw: { width: info.width, height: info.height, channels: info.channels },
  })
    .png()
    .toBuffer()
}

/** Watermarks a local image buffer on-device using a Lumafoil `WatermarkSpec`. */
export async function watermarkImageOnDevice(
  options: WatermarkImageOptions,
): Promise<WatermarkImageResult> {
  const { spec } = options
  const normalized = await sharp(options.inputBytes).rotate().toBuffer({ resolveWithObject: true })
  const canvasWidth = normalized.info.width
  const canvasHeight = normalized.info.height
  const format = options.format ?? detectFormat(normalized.info.format)
  const quality = options.quality ?? DEFAULT_JPEG_QUALITY

  let overlays: OverlayOptions[]

  if (spec.kind === 'image') {
    if (options.resolveLogo === undefined) {
      throw new Error('A logo resolver is required for image watermarks.')
    }
    const logo = await options.resolveLogo(spec.assetId)
    const targetWidth = Math.max(
      MCP_RENDER.minLogoSizePx,
      Math.round(canvasWidth * spec.style.scale),
    )
    const rotatedLogo = await sharp(logo.bytes)
      .resize({ width: targetWidth, withoutEnlargement: false })
      .rotate(-spec.style.rotation, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer()
    const preparedLogo = await applyOpacity(rotatedLogo, spec.style.opacity)
    const logoMeta = await sharp(preparedLogo).metadata()
    const markWidth = logoMeta.width
    const markHeight = logoMeta.height
    const box = resolveMarkPlacement(
      spec,
      canvasWidth,
      canvasHeight,
      markWidth,
      markHeight,
      options.tokenContext?.fileName,
    )
    overlays = [
      {
        input: preparedLogo,
        left: Math.max(0, Math.min(canvasWidth - 1, Math.round(box.cx - markWidth / 2))),
        top: Math.max(0, Math.min(canvasHeight - 1, Math.round(box.cy - markHeight / 2))),
      },
    ]
  } else {
    const luminance =
      spec.contrast.mode === 'auto' ? await sampleLuminance(normalized.data) : undefined
    const svgBuffer = renderWatermarkSvgOverlay({
      spec,
      canvasWidth,
      canvasHeight,
      backgroundLuminance: luminance,
      tokenContext:
        options.tokenContext === undefined
          ? undefined
          : {
              ...options.tokenContext,
              output: { width: canvasWidth, height: canvasHeight },
            },
    })
    overlays = [{ input: svgBuffer, left: 0, top: 0 }]
  }

  let pipeline = sharp(normalized.data).composite(overlays)
  if (format === 'png') {
    pipeline = pipeline.png()
  } else if (format === 'webp') {
    pipeline = pipeline.webp({ quality })
  } else {
    pipeline = pipeline.jpeg({ quality })
  }
  const outputBuffer = await pipeline.toBuffer()

  if (options.includeThumbnail !== true) {
    return {
      bytes: new Uint8Array(outputBuffer),
      contentType: contentTypeFor(format),
      width: canvasWidth,
      height: canvasHeight,
    }
  }

  const thumbnailBuffer = await sharp(outputBuffer)
    .resize({
      width: THUMBNAIL_MAX_SIDE,
      height: THUMBNAIL_MAX_SIDE,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: THUMBNAIL_JPEG_QUALITY })
    .toBuffer()

  return {
    bytes: new Uint8Array(outputBuffer),
    contentType: contentTypeFor(format),
    width: canvasWidth,
    height: canvasHeight,
    thumbnailBytes: new Uint8Array(thumbnailBuffer),
    thumbnailContentType: 'image/jpeg',
  }
}
