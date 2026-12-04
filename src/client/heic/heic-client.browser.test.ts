/**
 * HEIC photos through the real libheif worker in Chromium (which has no HEIC
 * decoder of its own). The fixture is a 96x64 left-to-right blue-to-red
 * gradient made with macOS `sips`, tagged by exiftool with Apple camera Exif,
 * a capture time with offset and GPS.
 */
import { parse as parseExif } from 'exifr'
import { describe, expect, it } from 'vitest'

import { pixelAt } from '../test-support/pixel-at'
import { convertHeicFile, HeicReadError, readHeicMetadata } from './heic-client'
import fixtureUrl from './test-support/gradient-camera.heic?url'

const WIDTH = 96
const HEIGHT = 64

async function fixture(): Promise<File> {
  const response = await fetch(fixtureUrl)
  const bytes = await response.arrayBuffer()
  return new File([bytes], 'IMG_4521.HEIC', { type: '', lastModified: 1_700_000_000_000 })
}

describe('HEIC photos', () => {
  it('needs libheif here: this browser cannot decode HEIC itself', async () => {
    await expect(createImageBitmap(await fixture())).rejects.toThrow()
  })

  it('converts to an upright JPEG with the same name and the original pixels', async () => {
    const converted = await convertHeicFile(await fixture())
    expect(converted.name).toBe('IMG_4521.jpg')
    expect(converted.type).toBe('image/jpeg')
    expect(converted.lastModified).toBe(1_700_000_000_000)
    const bitmap = await createImageBitmap(converted)
    expect([bitmap.width, bitmap.height]).toEqual([WIDTH, HEIGHT])
    const [leftRed = 0, , leftBlue = 0] = await pixelAt(converted, 2, HEIGHT / 2)
    const [rightRed = 0, , rightBlue = 0] = await pixelAt(converted, WIDTH - 3, HEIGHT / 2)
    expect(leftBlue).toBeGreaterThan(leftRed + 150)
    expect(rightRed).toBeGreaterThan(rightBlue + 150)
  })

  it('carries the camera Exif into the JPEG and into the text-token fields', async () => {
    const file = await fixture()
    const exif: unknown = await parseExif(await convertHeicFile(file), { gps: true })
    expect(exif).toMatchObject({
      Make: 'Apple',
      Model: 'iPhone 15 Pro',
      ISO: 125,
      FNumber: 1.8,
      LensModel: 'iPhone 15 Pro back camera 6.86mm f/1.78',
    })
    expect(exif).toHaveProperty('latitude', expect.closeTo(40.4462, 3))
    const metadata = await readHeicMetadata(file)
    expect(metadata.camera).toBe('Apple iPhone 15 Pro')
    expect(metadata.iso).toBe(125)
    expect(metadata.takenAt?.toISOString()).toBe('2026-07-04T16:30:00.000Z')
    expect(metadata.location).toEqual({ latitude: 40.4462, longitude: -79.9822 })
  })

  it('reports a damaged HEIC file as damaged', async () => {
    const original = await fixture()
    const bytes = new Uint8Array(await original.arrayBuffer())
    const broken = new File([bytes.slice(0, 200)], 'broken.heic', { type: 'image/heic' })
    await expect(convertHeicFile(broken)).rejects.toSatisfy(
      (error: unknown) => error instanceof HeicReadError && error.failure === 'damaged',
    )
  })
})
