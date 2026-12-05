/** Recognising HEIC/HEIF photos at admission, by extension or reported type. */
import { HEIC_EXTENSIONS, HEIC_MIME_TYPES } from '../../shared/camera/constants'

const HEIC_PATTERN = new RegExp(String.raw`\.(?:${HEIC_EXTENSIONS.join('|')})$`, 'iu')
const HEIC_TYPES: ReadonlySet<string> = new Set(HEIC_MIME_TYPES)

/** Whether a file is a HEIC/HEIF photo; browsers often report no type for them. */
export function isHeicFile(file: Pick<File, 'name' | 'type'>): boolean {
  return HEIC_TYPES.has(file.type) || HEIC_PATTERN.test(file.name)
}

/** The `accept` list entries for file pickers. */
export const HEIC_ACCEPT = [
  ...HEIC_EXTENSIONS.map((extension) => `.${extension}`),
  ...HEIC_MIME_TYPES,
].join(',')
