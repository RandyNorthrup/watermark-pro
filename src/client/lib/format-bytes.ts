import { BYTES_PER_MEGABYTE } from '../../shared/constants'
import { appLocale } from './app-locale'

const BYTES_PER_KILOBYTE = 1024
const BYTES_PER_GIGABYTE = BYTES_PER_KILOBYTE * BYTES_PER_MEGABYTE
const GROUP_FROM_FOUR_DIGITS = 4
const GROUP_FROM_FIVE_DIGITS = 5

type SizeUnit = 'gigabyte' | 'megabyte' | 'kilobyte'

interface ByteLocaleSpec {
  readonly decimal: string
  readonly group: string
  readonly minGroupDigits: number
  readonly units: Readonly<Record<SizeUnit, string>>
}

const ENGLISH_BYTES: ByteLocaleSpec = {
  decimal: '.',
  group: ',',
  minGroupDigits: GROUP_FROM_FOUR_DIGITS,
  units: { kilobyte: ' kB', megabyte: ' MB', gigabyte: ' GB' },
}

const EUROPEAN_DOT_GROUP_BYTES: ByteLocaleSpec = {
  decimal: ',',
  group: '.',
  minGroupDigits: GROUP_FROM_FOUR_DIGITS,
  units: { kilobyte: ' kB', megabyte: ' MB', gigabyte: ' GB' },
}

const EUROPEAN_FIVE_DIGIT_GROUP_BYTES: ByteLocaleSpec = {
  decimal: ',',
  group: '.',
  minGroupDigits: GROUP_FROM_FIVE_DIGITS,
  units: { kilobyte: ' kB', megabyte: ' MB', gigabyte: ' GB' },
}

/**
 * Exact short-unit formats matching `Intl.NumberFormat(..., { style: 'unit', unitDisplay: 'short' })`
 * for every language the app ships in (`SUPPORTED_LOCALES`). Constructing the
 * first `Intl.NumberFormat` in a cold renderer loads ICU locale tables on the
 * main thread (~20–40 ms unthrottled, 80–160 ms at mobile throttling on the
 * Gallery pages; production-readiness §1a). Unknown locales fall back to cached
 * `Intl.NumberFormat`.
 */
const LOCALE_BYTE_SPECS: Readonly<Record<string, ByteLocaleSpec>> = {
  en: ENGLISH_BYTES,
  es: EUROPEAN_FIVE_DIGIT_GROUP_BYTES,
  de: {
    decimal: ',',
    group: '.',
    minGroupDigits: GROUP_FROM_FOUR_DIGITS,
    units: { kilobyte: ' kB', megabyte: ' MB', gigabyte: '\u{00A0}GB' },
  },
  fr: {
    decimal: ',',
    group: '\u{202F}',
    minGroupDigits: GROUP_FROM_FOUR_DIGITS,
    units: { kilobyte: '\u{202F}ko', megabyte: '\u{202F}Mo', gigabyte: '\u{202F}Go' },
  },
  it: EUROPEAN_FIVE_DIGIT_GROUP_BYTES,
  'pt-BR': EUROPEAN_DOT_GROUP_BYTES,
  nl: EUROPEAN_DOT_GROUP_BYTES,
  ja: {
    decimal: '.',
    group: ',',
    minGroupDigits: GROUP_FROM_FOUR_DIGITS,
    units: { kilobyte: ' KB', megabyte: ' MB', gigabyte: ' GB' },
  },
  ko: {
    decimal: '.',
    group: ',',
    minGroupDigits: GROUP_FROM_FOUR_DIGITS,
    units: { kilobyte: 'kB', megabyte: 'MB', gigabyte: 'GB' },
  },
  'zh-Hans': ENGLISH_BYTES,
  ru: {
    decimal: ',',
    group: '\u{00A0}',
    minGroupDigits: GROUP_FROM_FOUR_DIGITS,
    units: { kilobyte: ' кБ', megabyte: ' МБ', gigabyte: ' ГБ' },
  },
  ar: {
    decimal: '.',
    group: ',',
    minGroupDigits: GROUP_FROM_FOUR_DIGITS,
    units: { kilobyte: ' كيلوبايت', megabyte: ' م.ب', gigabyte: ' غ.ب' },
  },
}

const formatters = new Map<string, Intl.NumberFormat>()

function formatWithSpec(
  value: number,
  unit: SizeUnit,
  digits: number,
  spec: ByteLocaleSpec,
): string {
  const fixed = value.toFixed(digits)
  const dot = fixed.indexOf('.')
  const whole = dot === -1 ? fixed : fixed.slice(0, dot)
  const grouped =
    whole.length >= spec.minGroupDigits
      ? whole.replaceAll(/\B(?=(\d{3})+(?!\d))/gu, () => spec.group)
      : whole
  const formattedNumber = dot === -1 ? grouped : `${grouped}${spec.decimal}${fixed.slice(dot + 1)}`
  return `${formattedNumber}${spec.units[unit]}`
}

function unitFormat(value: number, unit: SizeUnit, digits: number): string {
  const locale = appLocale()
  const spec = locale === undefined ? undefined : LOCALE_BYTE_SPECS[locale]
  if (spec !== undefined) {
    return formatWithSpec(value, unit, digits, spec)
  }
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
