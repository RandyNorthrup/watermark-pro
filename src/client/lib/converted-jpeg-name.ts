/** Camera RAW and HEIC photos continue as JPEGs made on the device. */
const EXTENSION_PATTERN = /\.[^./\\]+$/u

/** The name a converted photo keeps: same base name, JPEG extension. */
export function convertedJpegName(name: string): string {
  return `${name.replace(EXTENSION_PATTERN, '')}.jpg`
}
