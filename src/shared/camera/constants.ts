/** Camera RAW and HEIC input, loaded with the photo decoders only. */
/**
 * Camera RAW files the editor and Bulk accept. They are decoded on the device
 * (FlashRaw, WASM, in a worker) and handed on as a JPEG: the camera's own
 * embedded preview when it is full size, otherwise a decode of the sensor data.
 * Browsers report no reliable MIME type for RAW, so admission goes by extension
 * and the decoder validates the bytes.
 */
export const RAW_EXTENSIONS = [
  '3fr',
  'arw',
  'cr2',
  'cr3',
  'crw',
  'dcr',
  'dng',
  'erf',
  'fff',
  'iiq',
  'kdc',
  'mef',
  'mos',
  'mrw',
  'nef',
  'nrw',
  'orf',
  'pef',
  'raf',
  'rw2',
  'sr2',
  'srf',
  'srw',
  'x3f',
] as const
export const RAW_CONVERSION = {
  /** The embedded preview is used when it covers this share of the image on both sides. */
  previewMinCoverage: 0.9,
  /** Quality of the JPEG a decoded RAW frame is handed on as. */
  decodedJpegQuality: 0.95,
  /** Touch devices decode frames above this many pixels at half size to stay within memory. */
  touchFullDecodeMaxPixels: 24_000_000,
} as const
/**
 * HEIC/HEIF photos (iPhone and many Android cameras). The editor and Bulk
 * receive them as a JPEG made on the device: by the browser's own decoder
 * where it has one (Safari), otherwise by libheif (WASM, in a worker).
 */
export const HEIC_EXTENSIONS = ['heic', 'heif'] as const
export const HEIC_MIME_TYPES = ['image/heic', 'image/heif'] as const
/** Quality of the JPEG a decoded HEIC photo is handed on as. */
export const HEIC_JPEG_QUALITY = 0.95
