/** Camera fields parsed from a RAW or HEIC photo, as the app's photo metadata. */
import type { PhotoMetadata } from '../../shared/metadata'
import { buildExif, type ExifFields } from '../engine/metadata/exif-build'

/** "Make Model", dropping Make when Model already begins with its first word. */
function cameraName(make: string | null, model: string | null): string | null {
  if (model === null || make === null) return model ?? make
  return model.toLowerCase().startsWith(make.toLowerCase().split(' ', 1)[0] ?? '')
    ? model
    : `${make} ${model}`
}

export function photoMetadataFromCamera(fields: ExifFields): PhotoMetadata {
  const takenAt = fields.captureTime === null ? null : new Date(fields.captureTime)
  return {
    takenAt: takenAt !== null && Number.isNaN(takenAt.getTime()) ? null : takenAt,
    camera: cameraName(fields.make, fields.model),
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
