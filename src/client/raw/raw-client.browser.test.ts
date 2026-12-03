/**
 * Runs in Chromium: the real RAW worker and FlashRaw WASM convert synthetic
 * DNG files (see test-support/dng.ts) through both paths, the camera's
 * embedded preview and a decode of the sensor data.
 */
import { describe, expect, it } from 'vitest'

import { readPhotoMetadata } from '../lib/photo-metadata'
import { convertRawFile, RawReadError, readRawMetadata } from './raw-client'
import { buildDng } from './test-support/dng'

const WIDTH = 64
const HEIGHT = 48
const CAMERA = {
  make: 'Lumafoil',
  model: 'Test Camera',
  dateTimeOriginal: '2026:12:02 10:20:30',
  iso: 400,
} as const

function dngFile(bytes: Uint8Array, name = 'IMG_0001.DNG'): File {
  return new File([Uint8Array.from(bytes)], name, { lastModified: 1_700_000_000_000 })
}

const PREVIEW_RED = '#c00000'

async function pixelAt(file: File, x: number, y: number): Promise<number[]> {
  const bitmap = await createImageBitmap(file)
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const context = canvas.getContext('2d')
  if (context === null) throw new Error('No 2D context.')
  context.drawImage(bitmap, 0, 0)
  return [...context.getImageData(x, y, 1, 1).data.slice(0, 3)]
}

/** The camera's embedded preview: a solid red JPEG, unlike the decoded gradient. */
async function previewJpeg(width = WIDTH, height = HEIGHT): Promise<Uint8Array> {
  const canvas = new OffscreenCanvas(width, height)
  const context = canvas.getContext('2d')
  if (context === null) throw new Error('No 2D context.')
  context.fillStyle = PREVIEW_RED
  context.fillRect(0, 0, width, height)
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 1 })
  return new Uint8Array(await blob.arrayBuffer())
}

/** A decode of the synthetic mosaic: full size, dark on the left, bright on the right. */
async function expectDecodedGradient(converted: File): Promise<void> {
  const bitmap = await createImageBitmap(converted)
  expect([bitmap.width, bitmap.height]).toEqual([WIDTH, HEIGHT])
  const [left = 0] = await pixelAt(converted, 2, HEIGHT / 2)
  const [right] = await pixelAt(converted, WIDTH - 3, HEIGHT / 2)
  expect(right).toBeGreaterThan(left + 100)
}

describe('camera RAW conversion', () => {
  it('decodes the sensor data when there is no full-size preview', async () => {
    const converted = await convertRawFile(
      dngFile(buildDng({ width: WIDTH, height: HEIGHT, ...CAMERA })),
    )
    expect(converted.name).toBe('IMG_0001.jpg')
    expect(converted.type).toBe('image/jpeg')
    expect(converted.lastModified).toBe(1_700_000_000_000)
    await expectDecodedGradient(converted)
  })

  it("uses the camera's own preview when it is full size", async () => {
    const preview = { bytes: await previewJpeg(), width: WIDTH, height: HEIGHT }
    const converted = await convertRawFile(
      dngFile(buildDng({ width: WIDTH, height: HEIGHT, previewJpeg: preview, ...CAMERA })),
    )
    const [red, green, blue] = await pixelAt(converted, WIDTH / 2, HEIGHT / 2)
    expect(red).toBeGreaterThan(150)
    expect(green).toBeLessThan(60)
    expect(blue).toBeLessThan(60)
  })

  it('decodes the sensor data when the preview is too small (as on Sony cameras)', async () => {
    const preview = {
      bytes: await previewJpeg(WIDTH / 2, HEIGHT / 2),
      width: WIDTH / 2,
      height: HEIGHT / 2,
    }
    const converted = await convertRawFile(
      dngFile(buildDng({ width: WIDTH, height: HEIGHT, previewJpeg: preview, ...CAMERA })),
    )
    await expectDecodedGradient(converted)
  })

  it('carries the camera fields into the JPEG for tokens and the metadata policy', async () => {
    const raw = dngFile(buildDng({ width: WIDTH, height: HEIGHT, ...CAMERA }))
    const direct = await readRawMetadata(raw)
    expect(direct).toMatchObject({ camera: 'Lumafoil Test Camera', iso: 400 })
    expect(direct.takenAt?.getFullYear()).toBe(2026)
    expect(direct.exif).not.toBeNull()

    const fromJpeg = await readPhotoMetadata(await convertRawFile(raw))
    expect(fromJpeg).toMatchObject({ camera: 'Lumafoil Test Camera', iso: 400 })
    expect(fromJpeg.exif).not.toBeNull()
  })

  it('reports a file that is not really RAW as unreadable', async () => {
    const fake = dngFile(new TextEncoder().encode('not a camera file at all'), 'fake.cr2')
    await expect(convertRawFile(fake)).rejects.toBeInstanceOf(RawReadError)
  })
})
