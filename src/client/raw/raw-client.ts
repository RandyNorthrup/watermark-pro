/**
 * The page side of camera RAW support: one lazily started worker
 * (`raw-worker.ts`) reads RAW files, and this module turns its answers into
 * what the rest of the app already handles: a JPEG `File` carrying a compact
 * standard Exif block, and `PhotoMetadata` for the text tokens. Only loaded
 * when someone actually picks a RAW file.
 */
import type { PhotoMetadata } from '../../shared/metadata'
import { buildExif } from '../engine/metadata/exif-build'
import { app1Segment, EXIF_IDENTIFIER, insertJpegSegments } from '../engine/metadata/segments'
import { photoMetadataFromCamera } from '../lib/camera-metadata'
import { convertedJpegName } from '../lib/converted-jpeg-name'
import { requestWorker } from '../lib/request-worker'
import type { RawFailure, RawWorkerRequest, RawWorkerResponse } from './protocol'

/** A RAW file that could not be read; `failure` picks the message shown. */
export class RawReadError extends Error {
  readonly failure: RawFailure

  constructor(failure: RawFailure, message: string) {
    super(message)
    this.name = 'RawReadError'
    this.failure = failure
  }
}

const askWorker = requestWorker<RawWorkerRequest, RawWorkerResponse>(
  () => new Worker(new URL('raw-worker.ts', import.meta.url), { type: 'module' }),
  (id, message) => ({ id, kind: 'error', failure: 'failed', message }),
)

async function ask(
  request: Parameters<typeof askWorker>[0],
): Promise<Exclude<RawWorkerResponse, { kind: 'error' }>> {
  const response = await askWorker(request)
  if (response.kind === 'error') throw new RawReadError(response.failure, response.message)
  return response
}

/** Camera fields for the text tokens and the metadata policy, without decoding the image. */
export async function readRawMetadata(file: File): Promise<PhotoMetadata> {
  const response = await ask({ kind: 'metadata', file })
  return photoMetadataFromCamera(response.fields)
}

/** The RAW photo as a JPEG `File` (same base name) carrying its camera Exif. */
export async function convertRawFile(file: File): Promise<File> {
  const response = await ask({ kind: 'convert', file, isTouch: navigator.maxTouchPoints > 0 })
  if (response.kind !== 'converted') throw new RawReadError('failed', 'Unexpected RAW response.')
  const jpeg = new Uint8Array(await response.jpeg.arrayBuffer())
  const withExif = insertJpegSegments(jpeg, [
    app1Segment(EXIF_IDENTIFIER, buildExif(response.fields)),
  ])
  return new File([Uint8Array.from(withExif)], convertedJpegName(file.name), {
    type: 'image/jpeg',
    lastModified: file.lastModified,
  })
}
