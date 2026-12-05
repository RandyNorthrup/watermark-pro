/**
 * Web Worker entry: decodes HEIC/HEIF photos with libheif (C++ compiled to
 * WASM, LGPL-3.0, loaded as its own file only when a HEIC photo is opened in a
 * browser that cannot decode it) and hands each on as a JPEG. Container
 * transforms (rotation, mirroring, crop) are applied by the decoder, so the
 * JPEG is already upright. Untrusted bytes are parsed only here.
 */
import libheif from 'libheif-js/libheif-wasm/libheif.js'
import libheifWasm from 'libheif-js/libheif-wasm/libheif.wasm?url'

import { HEIC_JPEG_QUALITY } from '../../shared/camera/constants'
import { sharedUntilRejected } from '../raw/shared-until-rejected'
import type { HeicFailure, HeicWorkerRequest, HeicWorkerResponse } from './protocol'

interface HeicWorkerScope {
  postMessage(message: HeicWorkerResponse): void
  addEventListener(
    type: 'message',
    listener: (event: MessageEvent<HeicWorkerRequest>) => void,
  ): void
}

/** The part of libheif's JavaScript wrapper this worker uses. */
interface DecodedImage {
  is_primary(): boolean
  get_width(): number
  get_height(): number
  display(target: ImageData, done: (result: ImageData | null) => void): void
  free(): void
}

interface Decoder {
  decode(bytes: Uint8Array): DecodedImage[]
}

const scope = self as unknown as HeicWorkerScope
const JPEG = 'image/jpeg'

class HeicDecodeError extends Error {
  readonly failure: HeicFailure

  constructor(failure: HeicFailure, message: string) {
    super(message)
    this.name = 'HeicDecodeError'
    this.failure = failure
  }
}

function isDecoder(value: unknown): value is Decoder {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'decode') === 'function'
  )
}

/** Loads the decoder once; a failed download is retried by the next request. */
const ensureDecoder = sharedUntilRejected(async (): Promise<() => Decoder> => {
  const response = await fetch(new URL(libheifWasm, globalThis.location.href))
  if (!response.ok) throw new HeicDecodeError('failed', 'The HEIC decoder could not be loaded.')
  const module: unknown = libheif({ wasmBinary: await response.arrayBuffer() })
  const HeifDecoder: unknown =
    typeof module === 'object' && module !== null ? Reflect.get(module, 'HeifDecoder') : null
  if (typeof HeifDecoder !== 'function') {
    throw new HeicDecodeError('failed', 'The HEIC decoder did not start.')
  }
  return () => {
    const decoder: unknown = Reflect.construct(HeifDecoder, [])
    if (!isDecoder(decoder)) throw new HeicDecodeError('failed', 'The HEIC decoder did not start.')
    return decoder
  }
})

function displayed(image: DecodedImage, target: ImageData): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    image.display(target, (result) => {
      if (result === null)
        reject(new HeicDecodeError('damaged', 'The HEIC image could not be decoded.'))
      else resolve(result)
    })
  })
}

async function convert(file: File): Promise<{ jpeg: Blob; width: number; height: number }> {
  const createDecoder = await ensureDecoder()
  let images: DecodedImage[]
  try {
    images = createDecoder().decode(new Uint8Array(await file.arrayBuffer()))
  } catch (error) {
    throw new HeicDecodeError('damaged', error instanceof Error ? error.message : String(error))
  }
  try {
    const image = images.find((candidate) => candidate.is_primary()) ?? images[0]
    if (image === undefined) throw new HeicDecodeError('damaged', 'The HEIC file holds no image.')
    const width = image.get_width()
    const height = image.get_height()
    const pixels = await displayed(image, new ImageData(width, height))
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d')
    if (context === null) throw new HeicDecodeError('failed', 'No 2D context for the HEIC image.')
    context.putImageData(pixels, 0, 0)
    const jpeg = await canvas.convertToBlob({ type: JPEG, quality: HEIC_JPEG_QUALITY })
    return { jpeg, width, height }
  } finally {
    for (const image of images) image.free()
  }
}

async function answer(message: HeicWorkerRequest): Promise<void> {
  try {
    scope.postMessage({ id: message.id, kind: 'converted', ...(await convert(message.file)) })
  } catch (error) {
    scope.postMessage({
      id: message.id,
      kind: 'error',
      failure: error instanceof HeicDecodeError ? error.failure : 'failed',
      message: error instanceof Error ? error.message : String(error),
    })
  }
}

scope.addEventListener('message', (event) => {
  void answer(event.data)
})
