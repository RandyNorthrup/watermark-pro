import { BYTES_PER_MEGABYTE } from '../../shared/constants'
import { appLocale } from './app-locale'

const BYTES_PER_KILOBYTE = 1024
const BYTES_PER_GIGABYTE = BYTES_PER_KILOBYTE * BYTES_PER_MEGABYTE

type SizeUnit = 'gigabyte' | 'megabyte' | 'kilobyte'

/**
 * One formatter per unit, precision and interface language. Building an
 * `Intl.NumberFormat` loads locale data; lists format a size per row, and a new
 * formatter per call cost the Gallery details view tens of milliseconds.
 */
const formatters = new Map<string, Intl.NumberFormat>()

function unitFormat(value: number, unit: SizeUnit, digits: number): string {
  const locale = appLocale()
  const key = `${unit}|${String(digits)}|${locale ?? ''}`
  let formatter = formatters.get(key)
  if (formatter === undefined) {
    formatter = new Intl.NumberFormat(locale, {
      style: 'unit',
      unit,
      unitDisplay: 'short',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })
    formatters.set(key, formatter)
  }
  return formatter.format(value)
}

/**
 * Human-readable size in the interface language: kB below a megabyte, MB below
 * a gigabyte, GB above (binary multiples, as before).
 */
export function formatBytes(bytes: number): string {
  if (bytes >= BYTES_PER_GIGABYTE) return unitFormat(bytes / BYTES_PER_GIGABYTE, 'gigabyte', 2)
  if (bytes >= BYTES_PER_MEGABYTE) return unitFormat(bytes / BYTES_PER_MEGABYTE, 'megabyte', 1)
  return unitFormat(Math.round(bytes / BYTES_PER_KILOBYTE), 'kilobyte', 0)
}
