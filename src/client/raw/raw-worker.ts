/**
 * Web Worker entry: reads camera RAW files with FlashRaw (Rust compiled to
 * WASM, single-threaded because the page is not cross-origin isolated) and
 * hands each on as a JPEG. The camera's own embedded preview is used when it
 * is full size (Canon CR2/CR3, Nikon NEF and most others: a few milliseconds,
 * and exactly what the photographer saw); otherwise the sensor data is decoded
 * with the camera's white balance and colour matrix into sRGB. Untrusted bytes
 * are parsed only here, inside the WASM sandbox of a dedicated worker.
 *
 * Type-checked under the DOM library like `video/worker.ts`, so the
 * dedicated-worker globals are reached through one asserted scope.
 */
import {
  CorruptFileError,
  FlashRaw,
  init,
  OutOfMemoryError,
  type RawMetadata,
  simdSupported,
  UnsupportedCompressionError,
  UnsupportedFormatError,
  CameraUnsupportedError,
} from 'flashraw'
import scalarWasm from 'flashraw/wasm/fallback?url'
import simdWasm from 'flashraw/wasm/simd?url'

import { RAW_CONVERSION } from '../../shared/camera/constants'
import type { ExifFields } from '../engine/metadata/exif-build'
import type { RawFailure, RawWorkerRequest, RawWorkerResponse } from './protocol'
import { sharedUntilRejected } from './shared-until-rejected'

interface RawWorkerScope {
  postMessage(message: RawWorkerResponse): void
  addEventListener(type: 'message', listener: (event: MessageEvent<RawWorkerRequest>) => void): void
}

const scope = self as unknown as RawWorkerScope
const JPEG = 'image/jpeg'

/** Loads the decoder once; a failed download is retried by the next request. */
const ensureRuntime = sharedUntilRejected(async () => {
  const isSimd = simdSupported()
  await init({
    simd: isSimd,
    wasm: new URL(isSimd ? simdWasm : scalarWasm, globalThis.location.href),
    threads: false,
    jpegxl: 'never',
  })
})

function fieldsOf(metadata: RawMetadata): ExifFields {
  const latitude = metadata.gps?.latitude ?? null
  const longitude = metadata.gps?.longitude ?? null
  return {
    make: metadata.camera.make,
    model: metadata.camera.model,
    orientation: metadata.orientation,
    artist: metadata.artist,
    copyright: metadata.copyright,
    captureTime: metadata.captureTime,
    exposureTime: metadata.exposure.exposureTime,
    fNumber: metadata.exposure.fNumber,
    iso: metadata.exposure.iso,
    focalLength: metadata.exposure.focalLength,
    lensModel: metadata.lens.model,
    gps: latitude === null || longitude === null ? null : { latitude, longitude },
  }
}

function failureOf(error: unknown): RawFailure {
  if (
    error instanceof UnsupportedFormatError ||
    error instanceof UnsupportedCompressionError ||
    error instanceof CameraUnsupportedError
  )
    return 'unsupported'
  if (error instanceof CorruptFileError) return 'damaged'
  if (error instanceof OutOfMemoryError) return 'memory'
  return 'failed'
}

/** The embedded JPEG when it covers the image on both sides, else null. */
async function fullSizePreview(
  raw: FlashRaw,
): Promise<{ blob: Blob; width: number; height: number } | null> {
  const preview = await raw.preview()
  if (preview?.mimeType !== JPEG) return null
  const [imageLong, imageShort] = [raw.metadata.width, raw.metadata.height].toSorted(
    (a, b) => b - a,
  )
  const [previewLong, previewShort] = [preview.width, preview.height].toSorted((a, b) => b - a)
  const minimum = RAW_CONVERSION.previewMinCoverage
  if (
    imageLong === undefined ||
    imageShort === undefined ||
    previewLong === undefined ||
    previewShort === undefined ||
    previewLong < imageLong * minimum ||
    previewShort < imageShort * minimum
  )
    return null
  return {
    blob: new Blob([preview.data], { type: JPEG }),
    width: preview.width,
    height: preview.height,
  }
}

/** Sensor decode with the camera's white balance and colour matrix, as an sRGB JPEG. */
async function decodedJpeg(
  raw: FlashRaw,
  isTouch: boolean,
): Promise<{ blob: Blob; width: number; height: number }> {
  const pixels = raw.metadata.width * raw.metadata.height
  const isHalfSize = isTouch && pixels > RAW_CONVERSION.touchFullDecodeMaxPixels
  const frame = await raw.decode({
    output: 'rgba8',
    demosaic: isHalfSize ? 'half-size' : 'auto',
    colorSpace: 'srgb',
  })
  try {
    const canvas = new OffscreenCanvas(frame.width, frame.height)
    const context = canvas.getContext('2d')
    if (context === null) throw new Error('No 2D context for the RAW frame.')
    context.putImageData(frame.toImageData(), 0, 0)
    const blob = await canvas.convertToBlob({
      type: JPEG,
      quality: RAW_CONVERSION.decodedJpegQuality,
    })
    return { blob, width: frame.width, height: frame.height }
  } finally {
    frame.free()
  }
}

async function handle(message: RawWorkerRequest): Promise<RawWorkerResponse> {
  await ensureRuntime()
  const raw = await FlashRaw.open(message.file)
  try {
    const fields = fieldsOf(raw.metadata)
    if (message.kind === 'metadata') return { id: message.id, kind: 'metadata', fields }
    const preview = await fullSizePreview(raw)
    const image = preview ?? (await decodedJpeg(raw, message.isTouch))
    return {
      id: message.id,
      kind: 'converted',
      fields,
      jpeg: image.blob,
      width: image.width,
      height: image.height,
      source: preview === null ? 'decode' : 'preview',
    }
  } finally {
    raw.close()
  }
}

async function answer(message: RawWorkerRequest): Promise<void> {
  try {
    scope.postMessage(await handle(message))
  } catch (error) {
    scope.postMessage({
      id: message.id,
      kind: 'error',
      failure: failureOf(error),
      message: error instanceof Error ? error.message : String(error),
    })
  }
}

scope.addEventListener('message', (event) => {
  void answer(event.data)
})
