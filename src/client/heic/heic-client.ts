/**
 * The page side of HEIC/HEIF support. A HEIC photo becomes a JPEG `File`
 * (same base name) carrying a compact Exif block built from the original's
 * camera fields, which the editor and Bulk already handle. The browser's own
 * decoder is used where it has one (Safari); elsewhere one lazily started
 * worker (`heic-worker.ts`) decodes with libheif. Only loaded when someone
 * picks a HEIC photo.
 */
import { HEIC_JPEG_QUALITY } from '../../shared/camera/constants'
import type { PhotoMetadata } from '../../shared/metadata'
import { buildExif, type ExifFields } from '../engine/metadata/exif-build'
import { app1Segment, EXIF_IDENTIFIER, insertJpegSegments } from '../engine/metadata/segments'
import { photoMetadataFromCamera } from '../lib/camera-metadata'
import { convertedJpegName } from '../lib/converted-jpeg-name'
import { requestWorker } from '../lib/request-worker'
import type { HeicFailure, HeicWorkerRequest, HeicWorkerResponse } from './protocol'

/** A HEIC photo that could not be read; `failure` picks the message shown. */
export class HeicReadError extends Error {
  readonly failure: HeicFailure

  constructor(failure: HeicFailure, message: string) {
    super(message)
    this.name = 'HeicReadError'
    this.failure = failure
  }
}

const askWorker = requestWorker<HeicWorkerRequest, HeicWorkerResponse>(
  () => new Worker(new URL('heic-worker.ts', import.meta.url), { type: 'module' }),
  (id, message) => ({ id, kind: 'error', failure: 'failed', message }),
)

async function workerJpeg(file: File): Promise<Blob> {
  const response = await askWorker({ file })
  if (response.kind === 'error') throw new HeicReadError(response.failure, response.message)
  return response.jpeg
}

/** The browser's own decode, upright, as a JPEG; null where it cannot read HEIC. */
async function nativeJpeg(file: File): Promise<Blob | null> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    // Most browsers have no HEIC decoder; libheif takes over.
    return null
  }
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    const context = canvas.getContext('2d')
    if (context === null) throw new HeicReadError('failed', 'No 2D context for the HEIC image.')
    context.drawImage(bitmap, 0, 0)
    return await canvas.convertToBlob({ type: 'image/jpeg', quality: HEIC_JPEG_QUALITY })
  } finally {
    bitmap.close()
  }
}

const EXIF_DATE_TIME = /^(?<date>\d{4}):(?<month>\d{2}):(?<day>\d{2}) (?<time>\d{2}:\d{2}:\d{2})$/u

function text(fields: Record<string, unknown>, key: string): string | null {
  const value = fields[key]
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

function count(fields: Record<string, unknown>, key: string): number | null {
  const value = fields[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** `YYYY:MM:DD HH:MM:SS` plus an optional offset, as the Exif builder takes it. */
function captureTime(fields: Record<string, unknown>): string | null {
  const match = EXIF_DATE_TIME.exec(text(fields, 'DateTimeOriginal') ?? '')
  if (match?.groups === undefined) return null
  const { date, month, day, time } = match.groups
  return `${String(date)}-${String(month)}-${String(day)}T${String(time)}${text(fields, 'OffsetTimeOriginal') ?? ''}`
}

/** The camera fields of a HEIC photo; none when it carries no readable Exif. */
async function heicFields(file: File): Promise<ExifFields> {
  const { parse } = await import('exifr')
  let parsed: unknown
  try {
    parsed = await parse(file, {
      tiff: true,
      exif: true,
      gps: true,
      reviveValues: false,
      translateValues: false,
    })
  } catch {
    // Malformed Exif is treated as absent, as for any photo.
    parsed = null
  }
  const fields: Record<string, unknown> =
    typeof parsed === 'object' && parsed !== null ? { ...parsed } : {}
  const latitude = count(fields, 'latitude')
  const longitude = count(fields, 'longitude')
  return {
    make: text(fields, 'Make'),
    model: text(fields, 'Model'),
    // The decoders apply the container's rotation, so the JPEG is upright.
    orientation: null,
    artist: text(fields, 'Artist'),
    copyright: text(fields, 'Copyright'),
    captureTime: captureTime(fields),
    exposureTime: count(fields, 'ExposureTime'),
    fNumber: count(fields, 'FNumber'),
    iso: count(fields, 'ISO'),
    focalLength: count(fields, 'FocalLength'),
    lensModel: text(fields, 'LensModel'),
    gps: latitude === null || longitude === null ? null : { latitude, longitude },
  }
}

/** Camera fields for the text tokens and the metadata policy, without decoding the image. */
export async function readHeicMetadata(file: File): Promise<PhotoMetadata> {
  return photoMetadataFromCamera(await heicFields(file))
}

/** The HEIC photo as an upright JPEG `File` (same base name) carrying its camera Exif. */
export async function convertHeicFile(file: File): Promise<File> {
  const [jpeg, fields] = await Promise.all([
    (async () => (await nativeJpeg(file)) ?? (await workerJpeg(file)))(),
    heicFields(file),
  ])
  const withExif = insertJpegSegments(new Uint8Array(await jpeg.arrayBuffer()), [
    app1Segment(EXIF_IDENTIFIER, buildExif(fields)),
  ])
  return new File([Uint8Array.from(withExif)], convertedJpegName(file.name), {
    type: 'image/jpeg',
    lastModified: file.lastModified,
  })
}
