/**
 * Date formatting in the interface language, shared by every list view. Each formatter is
 * created on first use: building one loads locale and time-zone data, which
 * cost a phone tens of milliseconds while a page's code evaluated, even on
 * pages that never show a date (PLAN.md §5.5).
 */
import { appLocale } from './app-locale'

const FORMATS = {
  dateTime: { dateStyle: 'medium', timeStyle: 'short' },
  mediumDate: { dateStyle: 'medium' },
  longDate: { dateStyle: 'long' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>

type DateFormat = keyof typeof FORMATS

/** Per format and interface language, so a language switch never reuses the old one. */
const formatters = new Map<string, Intl.DateTimeFormat>()

function formatWith(format: DateFormat, date: Date | number): string {
  const locale = appLocale()
  const key = `${format}|${locale ?? ''}`
  const existing = formatters.get(key)
  if (existing !== undefined) return existing.format(date)
  const formatter = new Intl.DateTimeFormat(locale, FORMATS[format])
  formatters.set(key, formatter)
  return formatter.format(date)
}

/** Date and time, as list rows show them. */
export function formatDateTime(date: Date | number): string {
  return formatWith('dateTime', date)
}

/** A medium-length date without the time. */
export function formatMediumDate(date: Date | number): string {
  return formatWith('mediumDate', date)
}

/** A long-form date without the time. */
export function formatLongDate(date: Date | number): string {
  return formatWith('longDate', date)
}
