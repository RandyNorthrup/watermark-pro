import { BYTES_PER_MEGABYTE } from '../../shared/constants'
import { appLocale } from './app-locale'

const BYTES_PER_KILOBYTE = 1024
const BYTES_PER_GIGABYTE = BYTES_PER_KILOBYTE * BYTES_PER_MEGABYTE

function unitFormat(
  value: number,
  unit: 'gigabyte' | 'megabyte' | 'kilobyte',
  digits: number,
): string {
  return new Intl.NumberFormat(appLocale(), {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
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
