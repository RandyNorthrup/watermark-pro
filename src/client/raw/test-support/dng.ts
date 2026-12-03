/**
 * Builds a tiny, valid DNG for tests: an uncompressed 16-bit RGGB sensor
 * mosaic with the colour and level tags a decoder needs, camera fields, and
 * optionally a JPEG preview the size of the image (the layout cameras use:
 * the preview in IFD0, the sensor data in a SubIFD). Real camera files are
 * 25–60 MB, too large to commit.
 */

interface Tag {
  tag: number
  type: number
  count: number
  value: Uint8Array
}

const TYPE = { byte: 1, ascii: 2, short: 3, long: 4, rational: 5, srational: 10 } as const
const INLINE = 4
const HEADER = 8
const ENTRY = 12

function bytesOf(size: number, write: (view: DataView) => void): Uint8Array {
  const bytes = new Uint8Array(size)
  write(new DataView(bytes.buffer))
  return bytes
}

const short = (tag: number, ...values: number[]): Tag => ({
  tag,
  type: TYPE.short,
  count: values.length,
  value: bytesOf(values.length * 2, (view) => {
    for (const [index, value] of values.entries()) view.setUint16(index * 2, value, true)
  }),
})
const long = (tag: number, ...values: number[]): Tag => ({
  tag,
  type: TYPE.long,
  count: values.length,
  value: bytesOf(values.length * 4, (view) => {
    for (const [index, value] of values.entries()) view.setUint32(index * 4, value, true)
  }),
})
const byte = (tag: number, ...values: number[]): Tag => ({
  tag,
  type: TYPE.byte,
  count: values.length,
  value: Uint8Array.from(values),
})
const ascii = (tag: number, text: string): Tag => {
  const value = new TextEncoder().encode(`${text}\0`)
  return { tag, type: TYPE.ascii, count: value.length, value }
}
const rational = (tag: number, type: number, ...pairs: [number, number][]): Tag => ({
  tag,
  type,
  count: pairs.length,
  value: bytesOf(pairs.length * 8, (view) => {
    for (const [index, [numerator, denominator]] of pairs.entries()) {
      if (type === TYPE.srational) view.setInt32(index * 8, numerator, true)
      else view.setUint32(index * 8, numerator, true)
      view.setUint32(index * 8 + 4, denominator, true)
    }
  }),
})

function ifdSize(tags: readonly Tag[]): number {
  const external = tags.reduce(
    (total, tag) => total + (tag.value.length > INLINE ? tag.value.length : 0),
    0,
  )
  return 2 + tags.length * ENTRY + 4 + external
}

function writeIfd(view: DataView, bytes: Uint8Array, start: number, tags: readonly Tag[]): void {
  const sorted = tags.toSorted((first, second) => first.tag - second.tag)
  view.setUint16(start, sorted.length, true)
  let data = start + 2 + sorted.length * ENTRY + 4
  for (const [index, tag] of sorted.entries()) {
    const at = start + 2 + index * ENTRY
    view.setUint16(at, tag.tag, true)
    view.setUint16(at + 2, tag.type, true)
    view.setUint32(at + 4, tag.count, true)
    if (tag.value.length <= INLINE) {
      bytes.set(tag.value, at + 8)
      continue
    }
    view.setUint32(at + 8, data, true)
    bytes.set(tag.value, data)
    data += tag.value.length
  }
  view.setUint32(start + 2 + sorted.length * ENTRY, 0, true)
}

export interface DngOptions {
  width: number
  height: number
  /** A JPEG of the same image, stored as the camera's preview. */
  previewJpeg?: { bytes: Uint8Array; width: number; height: number }
  make?: string
  model?: string
  /** Exif date-time, `YYYY:MM:DD HH:MM:SS`. */
  dateTimeOriginal?: string
  iso?: number
}

/** A gradient mosaic: left-to-right brightness, so a decode is visibly non-empty. */
function mosaic(width: number, height: number): Uint8Array {
  return bytesOf(width * height * 2, (view) => {
    for (let y = 0; y < height; y += 1)
      for (let x = 0; x < width; x += 1)
        view.setUint16((y * width + x) * 2, Math.round((x / (width - 1)) * 60_000) + 1000, true)
  })
}

export function buildDng(options: DngOptions): Uint8Array {
  const { width, height, previewJpeg } = options
  const sensor = mosaic(width, height)
  const camera: Tag[] = [
    ascii(0x01_0f, options.make ?? 'Lumafoil'),
    ascii(0x01_10, options.model ?? 'Test Camera'),
    short(0x01_12, 1),
    byte(0xc6_12, 1, 4, 0, 0),
    ascii(0xc6_14, `${options.make ?? 'Lumafoil'} ${options.model ?? 'Test Camera'}`),
    rational(
      0xc6_21,
      TYPE.srational,
      [10_000, 10_000],
      [0, 10_000],
      [0, 10_000],
      [0, 10_000],
      [10_000, 10_000],
      [0, 10_000],
      [0, 10_000],
      [0, 10_000],
      [10_000, 10_000],
    ),
    short(0xc6_5a, 21),
    rational(0xc6_28, TYPE.rational, [1, 1], [1, 1], [1, 1]),
  ]
  const raw = (offset: number): Tag[] => [
    long(0x00_fe, 0),
    long(0x01_00, width),
    long(0x01_01, height),
    short(0x01_02, 16),
    short(0x01_03, 1),
    short(0x01_06, 32_803),
    long(0x01_11, offset),
    short(0x01_15, 1),
    long(0x01_16, height),
    long(0x01_17, sensor.length),
    short(0x01_1c, 1),
    short(0x82_8d, 2, 2),
    byte(0x82_8e, 0, 1, 1, 2),
    short(0xc6_1a, 0),
    long(0xc6_1d, 65_535),
  ]
  const exif = (): Tag[] => [
    ...(options.dateTimeOriginal === undefined ? [] : [ascii(0x90_03, options.dateTimeOriginal)]),
    ...(options.iso === undefined ? [] : [short(0x88_27, options.iso)]),
  ]
  const preview = (offset: number): Tag[] =>
    previewJpeg === undefined
      ? []
      : [
          long(0x00_fe, 1),
          long(0x01_00, previewJpeg.width),
          long(0x01_01, previewJpeg.height),
          short(0x01_02, 8, 8, 8),
          short(0x01_03, 7),
          short(0x01_06, 6),
          long(0x01_11, offset),
          short(0x01_15, 3),
          long(0x01_16, previewJpeg.height),
          long(0x01_17, previewJpeg.bytes.length),
        ]

  // Sizes do not depend on offset values, so lay out once with placeholders.
  const pointer = (tag: number) => long(tag, 0)
  const exifTags = exif()
  const root =
    previewJpeg === undefined
      ? [...raw(0), ...camera, ...(exifTags.length > 0 ? [pointer(0x87_69)] : [])]
      : [
          ...preview(0),
          ...camera,
          pointer(0x01_4a),
          ...(exifTags.length > 0 ? [pointer(0x87_69)] : []),
        ]
  const subIfd = previewJpeg === undefined ? [] : raw(0)
  const rootStart = HEADER
  const subStart = rootStart + ifdSize(root)
  const exifStart = subStart + (subIfd.length > 0 ? ifdSize(subIfd) : 0)
  const sensorStart = exifStart + (exifTags.length > 0 ? ifdSize(exifTags) : 0)
  const previewStart = sensorStart + sensor.length
  const total = previewStart + (previewJpeg?.bytes.length ?? 0)

  const finalRoot =
    previewJpeg === undefined
      ? [...raw(sensorStart), ...camera, ...(exifTags.length > 0 ? [long(0x87_69, exifStart)] : [])]
      : [
          ...preview(previewStart),
          ...camera,
          long(0x01_4a, subStart),
          ...(exifTags.length > 0 ? [long(0x87_69, exifStart)] : []),
        ]
  const bytes = new Uint8Array(total)
  const view = new DataView(bytes.buffer)
  bytes.set([0x49, 0x49, 0x2a, 0x00], 0)
  view.setUint32(4, rootStart, true)
  writeIfd(view, bytes, rootStart, finalRoot)
  if (previewJpeg !== undefined) writeIfd(view, bytes, subStart, raw(sensorStart))
  if (exifTags.length > 0) writeIfd(view, bytes, exifStart, exifTags)
  bytes.set(sensor, sensorStart)
  if (previewJpeg !== undefined) bytes.set(previewJpeg.bytes, previewStart)
  return bytes
}
