/**
 * Date formatting in the interface language, shared by every list view.
 *
 * Constructing the first `Intl.DateTimeFormat` in a cold renderer loads ICU
 * locale and time-zone tables on the main thread (~20–31 ms unthrottled,
 * 80–123 ms at mobile throttling on the Library and Account pages;
 * production-readiness §1a). English (`lang="en"`) formats directly from the
 * Date's local wall-clock fields, matching `Intl.DateTimeFormat('en', ...)`
 * without touching ICU; other locales lazily build and cache one formatter
 * per style and language.
 */
import { appLocale } from './app-locale'

const HOURS_PER_HALF_DAY = 12
const MINUTE_PAD_WIDTH = 2

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

const LONG_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

const FORMATS = {
  dateTime: { dateStyle: 'medium', timeStyle: 'short' },
  mediumDate: { dateStyle: 'medium' },
  longDate: { dateStyle: 'long' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>

type DateFormat = keyof typeof FORMATS

/** Per format and interface language, so a language switch never reuses the old one. */
const formatters = new Map<string, Intl.DateTimeFormat>()

function formatEnglishDate(format: DateFormat, value: Date): string {
  const monthIndex = value.getMonth()
  const day = String(value.getDate())
  const year = String(value.getFullYear())
  if (format === 'longDate') {
    return `${String(LONG_MONTHS[monthIndex])} ${day}, ${year}`
  }
  const datePart = `${String(SHORT_MONTHS[monthIndex])} ${day}, ${year}`
  if (format === 'mediumDate') {
    return datePart
  }
  const hours = value.getHours()
  const hour12 = hours % HOURS_PER_HALF_DAY || HOURS_PER_HALF_DAY
  const minutes = String(value.getMinutes()).padStart(MINUTE_PAD_WIDTH, '0')
  const meridiem = hours < HOURS_PER_HALF_DAY ? 'AM' : 'PM'
  return `${datePart}, ${String(hour12)}:${minutes} ${meridiem}`
}

function formatWith(format: DateFormat, date: Date | number, localeOverride?: string): string {
  const locale = localeOverride ?? appLocale()
  if (locale === 'en') {
    const parsed = date instanceof Date ? date : new Date(date)
    if (!Number.isNaN(parsed.getTime())) {
      return formatEnglishDate(format, parsed)
    }
  }
  const key = `${format}|${locale ?? ''}`
  const existing = formatters.get(key)
  if (existing !== undefined) return existing.format(date)
  const formatter = new Intl.DateTimeFormat(locale, FORMATS[format])
  formatters.set(key, formatter)
  return formatter.format(date)
}

/** Date and time, as list rows show them. */
export function formatDateTime(date: Date | number, locale?: string): string {
  return formatWith('dateTime', date, locale)
}

/** A medium-length date without the time. */
export function formatMediumDate(date: Date | number): string {
  return formatWith('mediumDate', date)
}

/** A long-form date without the time. */
export function formatLongDate(date: Date | number): string {
  return formatWith('longDate', date)
}
