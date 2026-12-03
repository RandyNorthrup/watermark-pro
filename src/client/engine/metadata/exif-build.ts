/**
 * A compact, standard Exif block built from parsed camera fields. Camera RAW
 * files carry Exif with large maker notes (up to 200 kB in the samples tested),
 * which cannot fit a JPEG APP1 segment; the converted JPEG instead carries the
 * fields photographers rely on: camera, lens, exposure, capture time, location,
 * orientation, artist and copyright. Little-endian TIFF, as `RawMetadata.exif`
 * expects (the APP1 body after "Exif\0\0").
 */

export interface ExifFields {
  make: string | null
  model: string | null
  /** 1–8, applied by the browser when the image is decoded. */
  orientation: number | null
  artist: string | null
  copyright: string | null
  /** `YYYY-MM-DDTHH:MM:SS[.sss][±HH:MM]`, as the RAW decoder reports it. */
  captureTime: string | null
  /** Seconds. */
  exposureTime: number | null
  fNumber: number | null
  iso: number | null
  /** Millimetres. */
  focalLength: number | null
  lensModel: string | null
  gps: { latitude: number; longitude: number } | null
}

const TYPE = { byte: 1, ascii: 2, short: 3, long: 4, rational: 5 } as const
const TAG = {
  make: 0x01_0f,
  model: 0x01_10,
  orientation: 0x01_12,
  artist: 0x01_3b,
  copyright: 0x82_98,
  exifPointer: 0x87_69,
  gpsPointer: 0x88_25,
  exposureTime: 0x82_9a,
  fNumber: 0x82_9d,
  iso: 0x88_27,
  dateTimeOriginal: 0x90_03,
  offsetTimeOriginal: 0x90_11,
  focalLength: 0x92_0a,
  lensModel: 0xa4_34,
  gpsVersion: 0x00_00,
  gpsLatitudeRef: 0x00_01,
  gpsLatitude: 0x00_02,
  gpsLongitudeRef: 0x00_03,
  gpsLongitude: 0x00_04,
} as const
const TIFF_HEADER_BYTES = 8
const IFD_ENTRY_BYTES = 12
const IFD_COUNT_BYTES = 2
const IFD_NEXT_BYTES = 4
const INLINE_VALUE_BYTES = 4
const RATIONAL_BYTES = 8
const HUNDREDTHS = 100
const MICROS = 1_000_000
const MILLIS = 1000
const MINUTES_PER_DEGREE = 60
const SECONDS_PER_MINUTE = 60
/** A shutter speed written as 1/N when N is within this relative error. */
const RECIPROCAL_TOLERANCE = 0.01
const GPS_VERSION = [2, 3, 0, 0]
const MAX_SHORT = 0xff_ff
const CAPTURE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?<zone>[+-]\d{2}:\d{2}|Z)?$/u
/** `YYYY-MM-DD` and `YYYY-MM-DDTHH:MM:SS` lengths. */
const DATE_LENGTH = 10
const DATE_TIME_LENGTH = 19

interface Entry {
  tag: number
  type: number
  count: number
  value: Uint8Array
}

function littleEndian(size: number, write: (view: DataView) => void): Uint8Array {
  const bytes = new Uint8Array(size)
  write(new DataView(bytes.buffer))
  return bytes
}

function asciiEntry(tag: number, text: string): Entry {
  const printable = text.replaceAll(/[^ -~]/gu, '').trim()
  const value = new TextEncoder().encode(`${printable}\0`)
  return { tag, type: TYPE.ascii, count: value.length, value }
}

function shortEntry(tag: number, value: number): Entry {
  return {
    tag,
    type: TYPE.short,
    count: 1,
    value: littleEndian(2, (view) => view.setUint16(0, value, true)),
  }
}

function greatestCommonDivisor(first: number, second: number): number {
  let [a, b] = [first, second]
  while (b !== 0) [a, b] = [b, a % b]
  return a
}

function reduced(numerator: number, denominator: number): [number, number] {
  const divisor = greatestCommonDivisor(numerator, denominator)
  return divisor === 0 ? [numerator, denominator] : [numerator / divisor, denominator / divisor]
}

function rationalEntry(tag: number, pairs: readonly [number, number][]): Entry {
  return {
    tag,
    type: TYPE.rational,
    count: pairs.length,
    value: littleEndian(pairs.length * RATIONAL_BYTES, (view) => {
      for (const [index, [numerator, denominator]] of pairs.entries()) {
        view.setUint32(index * RATIONAL_BYTES, numerator, true)
        view.setUint32(index * RATIONAL_BYTES + INLINE_VALUE_BYTES, denominator, true)
      }
    }),
  }
}

/** 1/160 for 0.00625 s, 2 for 2 s, otherwise micro-second precision. */
export function exposureRational(seconds: number): [number, number] {
  const reciprocal = Math.round(1 / seconds)
  if (
    seconds < 1 &&
    reciprocal > 0 &&
    Math.abs(1 / reciprocal - seconds) / seconds < RECIPROCAL_TOLERANCE
  )
    return [1, reciprocal]
  return reduced(Math.round(seconds * MICROS), MICROS)
}

function hundredths(value: number): [number, number] {
  return reduced(Math.round(value * HUNDREDTHS), HUNDREDTHS)
}

function degreesMinutesSeconds(decimal: number): [number, number][] {
  const absolute = Math.abs(decimal)
  const degrees = Math.floor(absolute)
  const minutes = Math.floor((absolute - degrees) * MINUTES_PER_DEGREE)
  const seconds =
    (absolute - degrees - minutes / MINUTES_PER_DEGREE) * MINUTES_PER_DEGREE * SECONDS_PER_MINUTE
  return [
    [degrees, 1],
    [minutes, 1],
    [Math.round(seconds * MILLIS), MILLIS],
  ]
}

/** `2017:10:15 17:35:20` plus the offset, when the decoder reports one. */
export function exifDateTime(
  captureTime: string,
): { dateTime: string; offset: string | null } | null {
  const match = CAPTURE_TIME.exec(captureTime)
  if (match === null) return null
  const zone: string | undefined = match.groups?.['zone']
  const date = captureTime.slice(0, DATE_LENGTH).replaceAll('-', ':')
  const time = captureTime.slice(DATE_LENGTH + 1, DATE_TIME_LENGTH)
  let offset: string | null = null
  if (zone !== undefined) offset = zone === 'Z' ? '+00:00' : zone
  return { dateTime: `${date} ${time}`, offset }
}

function ifdBytes(entries: readonly Entry[]): number {
  const external = entries.reduce(
    (total, entry) => total + (entry.value.length > INLINE_VALUE_BYTES ? entry.value.length : 0),
    0,
  )
  return IFD_COUNT_BYTES + entries.length * IFD_ENTRY_BYTES + IFD_NEXT_BYTES + external
}

/** Writes one IFD at `start`, its out-of-line values right after it. */
function writeIfd(
  view: DataView,
  bytes: Uint8Array,
  start: number,
  entries: readonly Entry[],
): void {
  const sorted = entries.toSorted((first, second) => first.tag - second.tag)
  view.setUint16(start, sorted.length, true)
  let data = start + IFD_COUNT_BYTES + sorted.length * IFD_ENTRY_BYTES + IFD_NEXT_BYTES
  for (const [index, entry] of sorted.entries()) {
    const at = start + IFD_COUNT_BYTES + index * IFD_ENTRY_BYTES
    view.setUint16(at, entry.tag, true)
    view.setUint16(at + 2, entry.type, true)
    view.setUint32(at + 4, entry.count, true)
    if (entry.value.length <= INLINE_VALUE_BYTES) {
      bytes.set(entry.value, at + 8)
      continue
    }
    view.setUint32(at + 8, data, true)
    bytes.set(entry.value, data)
    data += entry.value.length
  }
  view.setUint32(start + IFD_COUNT_BYTES + sorted.length * IFD_ENTRY_BYTES, 0, true)
}

function exifEntries(fields: ExifFields): Entry[] {
  const entries: Entry[] = []
  if (fields.exposureTime !== null && fields.exposureTime > 0)
    entries.push(rationalEntry(TAG.exposureTime, [exposureRational(fields.exposureTime)]))
  if (fields.fNumber !== null && fields.fNumber > 0)
    entries.push(rationalEntry(TAG.fNumber, [hundredths(fields.fNumber)]))
  if (fields.iso !== null && fields.iso > 0) {
    const iso = Math.min(MAX_SHORT, Math.round(fields.iso))
    entries.push(shortEntry(TAG.iso, iso))
  }
  const taken = fields.captureTime === null ? null : exifDateTime(fields.captureTime)
  if (taken !== null) {
    entries.push(asciiEntry(TAG.dateTimeOriginal, taken.dateTime))
    if (taken.offset !== null) entries.push(asciiEntry(TAG.offsetTimeOriginal, taken.offset))
  }
  if (fields.focalLength !== null && fields.focalLength > 0)
    entries.push(rationalEntry(TAG.focalLength, [hundredths(fields.focalLength)]))
  if (fields.lensModel !== null && fields.lensModel.trim() !== '')
    entries.push(asciiEntry(TAG.lensModel, fields.lensModel))
  return entries
}

function gpsEntries(gps: NonNullable<ExifFields['gps']>): Entry[] {
  return [
    {
      tag: TAG.gpsVersion,
      type: TYPE.byte,
      count: GPS_VERSION.length,
      value: Uint8Array.from(GPS_VERSION),
    },
    asciiEntry(TAG.gpsLatitudeRef, gps.latitude < 0 ? 'S' : 'N'),
    rationalEntry(TAG.gpsLatitude, degreesMinutesSeconds(gps.latitude)),
    asciiEntry(TAG.gpsLongitudeRef, gps.longitude < 0 ? 'W' : 'E'),
    rationalEntry(TAG.gpsLongitude, degreesMinutesSeconds(gps.longitude)),
  ]
}

function pointerEntry(tag: number): Entry {
  return { tag, type: TYPE.long, count: 1, value: new Uint8Array(INLINE_VALUE_BYTES) }
}

/** The Exif TIFF payload for these fields; IFD0 always exists, sub-IFDs only when needed. */
export function buildExif(fields: ExifFields): Uint8Array {
  const root: Entry[] = []
  if (fields.make !== null && fields.make.trim() !== '')
    root.push(asciiEntry(TAG.make, fields.make))
  if (fields.model !== null && fields.model.trim() !== '')
    root.push(asciiEntry(TAG.model, fields.model))
  if (fields.orientation !== null) root.push(shortEntry(TAG.orientation, fields.orientation))
  if (fields.artist !== null && fields.artist.trim() !== '')
    root.push(asciiEntry(TAG.artist, fields.artist))
  if (fields.copyright !== null && fields.copyright.trim() !== '')
    root.push(asciiEntry(TAG.copyright, fields.copyright))
  const exif = exifEntries(fields)
  const gps = fields.gps === null ? [] : gpsEntries(fields.gps)
  const exifPointer = exif.length > 0 ? pointerEntry(TAG.exifPointer) : null
  const gpsPointer = gps.length > 0 ? pointerEntry(TAG.gpsPointer) : null
  if (exifPointer !== null) root.push(exifPointer)
  if (gpsPointer !== null) root.push(gpsPointer)

  const exifStart = TIFF_HEADER_BYTES + ifdBytes(root)
  const gpsStart = exifStart + (exif.length > 0 ? ifdBytes(exif) : 0)
  const total = gpsStart + (gps.length > 0 ? ifdBytes(gps) : 0)
  if (exifPointer !== null)
    exifPointer.value = littleEndian(INLINE_VALUE_BYTES, (view) =>
      view.setUint32(0, exifStart, true),
    )
  if (gpsPointer !== null)
    gpsPointer.value = littleEndian(INLINE_VALUE_BYTES, (view) => view.setUint32(0, gpsStart, true))

  const bytes = new Uint8Array(total)
  const view = new DataView(bytes.buffer)
  bytes.set([0x49, 0x49, 0x2a, 0x00], 0)
  view.setUint32(4, TIFF_HEADER_BYTES, true)
  writeIfd(view, bytes, TIFF_HEADER_BYTES, root)
  if (exif.length > 0) writeIfd(view, bytes, exifStart, exif)
  if (gps.length > 0) writeIfd(view, bytes, gpsStart, gps)
  return bytes
}
