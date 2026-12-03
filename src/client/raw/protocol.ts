/** Messages between the page and the RAW worker (`raw-worker.ts`). */
import type { ExifFields } from '../engine/metadata/exif-build'

export type RawWorkerRequest =
  | { id: number; kind: 'metadata'; file: File }
  /** `isTouch` asks for half-size decodes of very large frames (see RAW_CONVERSION). */
  | { id: number; kind: 'convert'; file: File; isTouch: boolean }

/** Why a RAW file could not be read, for the message the person sees. */
export type RawFailure = 'unsupported' | 'damaged' | 'memory' | 'failed'

export type RawWorkerResponse =
  | { id: number; kind: 'metadata'; fields: ExifFields }
  | {
      id: number
      kind: 'converted'
      fields: ExifFields
      /** A JPEG without Exif; the page adds a compact block built from `fields`. */
      jpeg: Blob
      width: number
      height: number
      /** The camera's embedded preview, or a decode of the sensor data. */
      source: 'preview' | 'decode'
    }
  | { id: number; kind: 'error'; failure: RawFailure; message: string }
