/** Messages between the page and the HEIC worker (`heic-worker.ts`). */

export interface HeicWorkerRequest {
  id: number
  file: File
}

/** Why a HEIC photo could not be read, for the message the person sees. */
export type HeicFailure = 'damaged' | 'failed'

export type HeicWorkerResponse =
  | {
      id: number
      kind: 'converted'
      /** A JPEG without Exif; the page adds a compact block from the original's fields. */
      jpeg: Blob
      width: number
      height: number
    }
  | { id: number; kind: 'error'; failure: HeicFailure; message: string }
