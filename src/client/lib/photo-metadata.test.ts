import { describe, expect, it, vi } from 'vitest'

import { METADATA_HEAD_BYTES } from '../../shared/constants'
import { insertPngChunks, xmpItxtData } from '../engine/metadata/segments'
import { buildExifTiff, jpegContainer, minimalPng } from '../test-support/exif-fixtures'
import { readPhotoMetadata } from './photo-metadata'

/**
 * A full camera fixture: make/model, lens, the exposure triangle, a capture
 * date, a GPS position and a 300 dpi density, wrapped in a metadata-only JPEG
 * that exifr parses.
 */
function cameraJpeg(): File {
  const tiff = buildExifTiff({
    make: 'Canon',
    model: 'Canon EOS R6',
    lens: 'RF24-70mm F2.8 L IS USM',
    iso: 400,
    exposureTime: [1, 250],
    fNumber: [28, 10],
    focalLength: [50, 1],
    dateTimeOriginal: '2026:07:15 14:30:00',
    xResolution: 300,
    yResolution: 300,
    orientation: 6,
    gps: {
      latitude: [51, 30, 27],
      longitude: [0, 7, 40],
      latitudeRef: 'N',
      longitudeRef: 'W',
    },
  })
  const jpeg = jpegContainer({ tiff, density: { x: 300, y: 300, unit: 'inch' } })
  return new File([jpeg] as BlobPart[], 'photo.jpg', { type: 'image/jpeg' })
}

describe('readPhotoMetadata', () => {
  it('reads camera, exposure, capture date, GPS and density from a JPEG', async () => {
    const metadata = await readPhotoMetadata(cameraJpeg())
    expect(metadata.camera).toBe('Canon EOS R6')
    expect(metadata.lens).toBe('RF24-70mm F2.8 L IS USM')
    expect(metadata.iso).toBe(400)
    expect(metadata.aperture).toBeCloseTo(2.8, 2)
    expect(metadata.shutter).toBeCloseTo(1 / 250, 5)
    expect(metadata.focalLength).toBe(50)
    expect(metadata.takenAt).toBeInstanceOf(Date)
    expect(metadata.orientation).toBe(6)
    expect(metadata.location?.latitude).toBeCloseTo(51.5075, 3)
    expect(metadata.location?.longitude).toBeCloseTo(-0.1278, 3)
    expect(metadata.density).toEqual({ x: 300, y: 300, unit: 'inch' })
    expect(metadata.exif).not.toBeNull()
  })

  it('reads only the head of a large photo, where its metadata is', async () => {
    const head = new Uint8Array(await cameraJpeg().arrayBuffer())
    // A camera-sized file: the metadata segments, then megabytes of image data.
    const large = new File(
      [head, new Uint8Array(4 * METADATA_HEAD_BYTES)] as BlobPart[],
      'big.jpg',
      {
        type: 'image/jpeg',
      },
    )
    const whole = vi.spyOn(large, 'arrayBuffer')
    const slice = vi.spyOn(large, 'slice')
    const metadata = await readPhotoMetadata(large)
    expect(metadata.camera).toBe('Canon EOS R6')
    expect(metadata.iso).toBe(400)
    expect(metadata.exif).not.toBeNull()
    expect(whole).not.toHaveBeenCalled()
    expect(slice).toHaveBeenCalledWith(0, METADATA_HEAD_BYTES)
  })

  it('reads a whole PNG, whose metadata may follow megabytes of other chunks', async () => {
    const xmp = new TextEncoder().encode('<x:xmpmeta xmlns:x="adobe:ns:meta/"></x:xmpmeta>')
    const png = insertPngChunks(minimalPng(), [
      // A private ancillary chunk standing in for large image data before the XMP.
      { type: 'prVt', data: new Uint8Array(2 * METADATA_HEAD_BYTES) },
      { type: 'iTXt', data: xmpItxtData(xmp) },
    ])
    const file = new File([png] as BlobPart[], 'late.png', { type: 'image/png' })
    const metadata = await readPhotoMetadata(file)
    expect([...(metadata.xmp ?? [])]).toEqual([...xmp])
  })

  it('joins make and model when the model does not repeat the make', async () => {
    const tiff = buildExifTiff({ make: 'NIKON CORPORATION', model: 'D850' })
    const file = new File([jpegContainer({ tiff })] as BlobPart[], 'n.jpg', { type: 'image/jpeg' })
    const metadata = await readPhotoMetadata(file)
    expect(metadata.camera).toBe('NIKON CORPORATION D850')
    expect(metadata.location).toBeNull()
  })

  it('uses the model alone when there is no make', async () => {
    const tiff = buildExifTiff({ model: 'D850' })
    const file = new File([jpegContainer({ tiff })] as BlobPart[], 'm.jpg', { type: 'image/jpeg' })
    const metadata = await readPhotoMetadata(file)
    expect(metadata.camera).toBe('D850')
  })

  it('returns all-null fields for a file with no EXIF', async () => {
    const plain = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], 'plain.jpg', {
      type: 'image/jpeg',
    })
    const metadata = await readPhotoMetadata(plain)
    expect(metadata.camera).toBeNull()
    expect(metadata.location).toBeNull()
    expect(metadata.exif).toBeNull()
  })
})
