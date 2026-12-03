/**
 * Message protocol between the main thread and the watermark worker. Kept in
 * its own module so both sides share one definition and the worker file
 * stays free of main-thread imports.
 */
import type { WatermarkSpec } from '../../shared/watermark'
import type { EncodeOptions } from './encode'
import type { RawMetadata } from './metadata/segments'
import type { MarkOutcome, Transform } from './pipeline'

export interface FontResource {
  family: string
  weight: number
  /** Same-origin URL of a woff2 file. */
  url: string
}

/** One mark to draw, with the binary resources its spec needs. */
export interface MarkInput {
  spec: WatermarkSpec
  /** Required for `image` marks; transferred to the worker and closed there. */
  image?: ImageBitmap
  /** SVG path data (24×24 viewBox) for `icon` symbols. */
  iconPath?: string
  /** Seed for random placement; a stable per-photo value. */
  seed?: number
}

export interface ApplyMessage {
  type: 'apply'
  id: number
  /**
   * The photo. Previews send pixel data, which is copied rather than
   * transferred: transferring an ImageBitmap to a worker intermittently crashed
   * WebKit's Linux port (3 and 7 of 24 runs on 2026-12-03, none with pixel
   * data). Engines turn pixel data into a bitmap on their own thread.
   */
  source: ImageBitmap | ImageData
  /** Drawn in order; later marks paint over earlier ones. */
  marks: MarkInput[]
  fonts: FontResource[]
  output: EncodeOptions
  transform?: Transform
  /** Source Exif/XMP/density to write back per `output.metadata`; null strips. */
  metadata?: RawMetadata | null
}

export interface ApplyDoneMessage {
  type: 'done'
  id: number
  blob: Blob
  width: number
  height: number
  /** One entry per mark, in the order they were given. */
  marks: MarkOutcome[]
}

export interface ApplyFailedMessage {
  type: 'failed'
  id: number
  message: string
}

export type WorkerRequest = ApplyMessage
export type WorkerResponse = ApplyDoneMessage | ApplyFailedMessage
