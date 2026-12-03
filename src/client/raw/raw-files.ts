/** Recognising camera RAW files at admission, by extension (see RAW_EXTENSIONS). */
import { RAW_EXTENSIONS } from '../../shared/constants'

const RAW_PATTERN = new RegExp(String.raw`\.(?:${RAW_EXTENSIONS.join('|')})$`, 'iu')
const EXTENSION_PATTERN = /\.[^./\\]+$/u

/** Whether a file is a camera RAW image by its name. */
export function isRawFile(file: Pick<File, 'name'>): boolean {
  return RAW_PATTERN.test(file.name)
}

/** The `accept` list entries for file pickers. */
export const RAW_ACCEPT = RAW_EXTENSIONS.map((extension) => `.${extension}`).join(',')

/** The name a converted RAW keeps: same base name, JPEG extension. */
export function convertedRawName(name: string): string {
  return `${name.replace(EXTENSION_PATTERN, '')}.jpg`
}
