/**
 * The page side of camera RAW support: one lazily started worker
 * (`raw-worker.ts`) reads RAW files, and this module turns its answers into
 * what the rest of the app already handles: a JPEG `File` carrying a compact
 * standard Exif block, and `PhotoMetadata` for the text tokens. Only loaded
 * when someone actually picks a RAW file.
 */
import type { PhotoMetadata } from '../../shared/metadata'
import { buildExif, type ExifFields } from '../engine/metadata/exif-build'
import { app1Segment, EXIF_IDENTIFIER, insertJpegSegments } from '../engine/metadata/segments'
import type { RawFailure, RawWorkerRequest, RawWorkerResponse } from './protocol'
import { convertedRawName } from './raw-files'

/** A RAW file that could not be read; `failure` picks the message shown. */
export class RawReadError extends Error {
  readonly failure: RawFailure

  constructor(failure: RawFailure, message: string) {
    super(message)
    this.name = 'RawReadError'
    this.failure = failure
  }
}

type Pending = (response: RawWorkerResponse) => void
type Request = { kind: 'metadata'; file: File } | { kind: 'convert'; file: File; isTouch: boolean }

const state: { worker: Worker | null; nextId: number } = { worker: null, nextId: 0 }
const pending = new Map<number, Pending>()

function rawWorker(): Worker {
  if (state.worker !== null) return state.worker
  const worker = new Worker(new URL('raw-worker.ts', import.meta.url), { type: 'module' })
  worker.addEventListener('message', (event: MessageEvent<RawWorkerResponse>) => {
    const resolve = pending.get(event.data.id)
    pending.delete(event.data.id)
    resolve?.(event.data)
  })
  worker.addEventListener('error', (event) => {
    // A crashed worker (for example out of memory) fails every waiting request
    // and is replaced on the next one.
    state.worker = null
    for (const [id, resolve] of pending) {
      resolve({ id, kind: 'error', failure: 'failed', message: event.message })
    }
    pending.clear()
  })
  state.worker = worker
  return worker
}

async function ask(request: Request): Promise<Exclude<RawWorkerResponse, { kind: 'error' }>> {
  state.nextId += 1
  const message: RawWorkerRequest = { id: state.nextId, ...request }
  const response = await new Promise<RawWorkerResponse>((resolve) => {
    pending.set(message.id, resolve)
    rawWorker().postMessage(message)
  })
  if (response.kind === 'error') throw new RawReadError(response.failure, response.message)
  return response
}

function photoMetadataOf(fields: ExifFields): PhotoMetadata {
  const { make, model } = fields
  const camera =
    model !== null &&
    make !== null &&
    !model.toLowerCase().startsWith(make.toLowerCase().split(' ', 1)[0] ?? '')
      ? `${make} ${model}`
      : (model ?? make)
  const takenAt = fields.captureTime === null ? null : new Date(fields.captureTime)
  return {
    takenAt: takenAt !== null && Number.isNaN(takenAt.getTime()) ? null : takenAt,
    camera,
    lens: fields.lensModel,
    iso: fields.iso,
    aperture: fields.fNumber,
    shutter: fields.exposureTime,
    focalLength: fields.focalLength,
    location: fields.gps,
    orientation: fields.orientation,
    density: null,
    exif: buildExif(fields),
    xmp: null,
  }
}

/** Camera fields for the text tokens and the metadata policy, without decoding the image. */
export async function readRawMetadata(file: File): Promise<PhotoMetadata> {
  const response = await ask({ kind: 'metadata', file })
  return photoMetadataOf(response.fields)
}

/** The RAW photo as a JPEG `File` (same base name) carrying its camera Exif. */
export async function convertRawFile(file: File): Promise<File> {
  const response = await ask({ kind: 'convert', file, isTouch: navigator.maxTouchPoints > 0 })
  if (response.kind !== 'converted') throw new RawReadError('failed', 'Unexpected RAW response.')
  const jpeg = new Uint8Array(await response.jpeg.arrayBuffer())
  const withExif = insertJpegSegments(jpeg, [
    app1Segment(EXIF_IDENTIFIER, buildExif(response.fields)),
  ])
  return new File([Uint8Array.from(withExif)], convertedRawName(file.name), {
    type: 'image/jpeg',
    lastModified: file.lastModified,
  })
}
