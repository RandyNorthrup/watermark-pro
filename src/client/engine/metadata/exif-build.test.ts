import { parse } from 'exifr'
import { describe, expect, it } from 'vitest'

import { buildExif, exifDateTime, type ExifFields, exposureRational } from './exif-build'
import { readIfd0, removeLocation, setOrientation } from './exif-edit'
import { app1Segment, EXIF_IDENTIFIER } from './segments'

const NIKON: ExifFields = {
  make: 'NIKON CORPORATION',
  model: 'NIKON D850',
  orientation: 6,
  artist: 'Ada Example',
  copyright: '© 2026 Ada Example',
  captureTime: '2017-10-15T17:35:20+02:00',
  exposureTime: 0.00625,
  fNumber: 9,
  iso: 64,
  focalLength: 24.5,
  lensModel: 'AF-S NIKKOR 24-70mm f/2.8E ED VR',
  gps: { latitude: -33.8568, longitude: 151.2153 },
}

const EMPTY: ExifFields = {
  make: null,
  model: null,
  orientation: null,
  artist: null,
  copyright: null,
  captureTime: null,
  exposureTime: null,
  fNumber: null,
  iso: null,
  focalLength: null,
  lensModel: null,
  gps: null,
}

describe('buildExif', () => {
  it('writes camera, exposure, time and location that a standard parser reads back', async () => {
    const tiff = buildExif(NIKON)
    const parsed: Record<string, unknown> = await parse(tiff, { tiff: true, exif: true, gps: true })
    expect(parsed).toMatchObject({
      Make: 'NIKON CORPORATION',
      Model: 'NIKON D850',
      Orientation: 'Rotate 90 CW',
      Artist: 'Ada Example',
      ExposureTime: 0.00625,
      FNumber: 9,
      ISO: 64,
      FocalLength: 24.5,
      LensModel: 'AF-S NIKKOR 24-70mm f/2.8E ED VR',
      OffsetTimeOriginal: '+02:00',
    })
    expect(parsed['Copyright']).toBe('2026 Ada Example')
    expect(parsed['latitude']).toBeCloseTo(-33.8568, 4)
    expect(parsed['longitude']).toBeCloseTo(151.2153, 4)
  })

  it('stays within one JPEG APP1 segment and works with the existing editors', () => {
    const tiff = buildExif(NIKON)
    expect(app1Segment(EXIF_IDENTIFIER, tiff).length).toBeLessThan(1024)
    expect(readIfd0(tiff)).not.toBeNull()
    setOrientation(tiff, 1)
    removeLocation(tiff)
  })

  it('writes a valid empty IFD0 when nothing is known', async () => {
    const tiff = buildExif(EMPTY)
    expect(readIfd0(tiff)).not.toBeNull()
    await expect(parse(tiff, { tiff: true })).resolves.toBeUndefined()
  })

  it('writes shutter speeds as photographers read them', () => {
    expect(exposureRational(0.00625)).toEqual([1, 160])
    expect(exposureRational(1 / 8000)).toEqual([1, 8000])
    expect(exposureRational(2)).toEqual([2, 1])
    expect(exposureRational(0.3)).toEqual([3, 10])
  })

  it('converts the decoder time stamp to Exif form, keeping the offset', () => {
    expect(exifDateTime('2017-07-20T14:31:26.30')).toEqual({
      dateTime: '2017:07:20 14:31:26',
      offset: null,
    })
    expect(exifDateTime('2026-01-22T15:41:04.82-08:00')).toEqual({
      dateTime: '2026:01:22 15:41:04',
      offset: '-08:00',
    })
    expect(exifDateTime('yesterday')).toBeNull()
  })
})
