import { afterEach, describe, expect, it } from 'vitest'

import { resolveTextTokens } from '../../shared/watermark'
import { formatBytes } from './format-bytes'
import { formatMediumDate } from './format-date'

const JULY_FOURTH = new Date(Date.UTC(2026, 6, 4, 12))

afterEach(() => {
  document.documentElement.lang = 'en'
})

describe('formatting follows the interface language', () => {
  it('writes sizes with the language’s decimal mark', () => {
    document.documentElement.lang = 'en'
    expect(formatBytes(1.5 * 1024 * 1024)).toBe('1.5 MB')
    document.documentElement.lang = 'de'
    expect(formatBytes(1.5 * 1024 * 1024)).toBe('1,5 MB')
    expect(formatBytes(2048)).toBe('2 kB')
  })

  it('writes dates in the chosen language, not the browser’s', () => {
    document.documentElement.lang = 'en'
    expect(formatMediumDate(JULY_FOURTH)).toMatch(/Jul/u)
    document.documentElement.lang = 'fr'
    expect(formatMediumDate(JULY_FOURTH)).toMatch(/juil/u)
  })

  it('stamps {date} in the given language', () => {
    const context = { date: JULY_FOURTH, fileName: 'photo' }
    expect(resolveTextTokens('{date}', { ...context, locale: 'fr' })).toMatch(/juil/u)
    expect(resolveTextTokens('{date}', { ...context, locale: 'en' })).toMatch(/Jul/u)
  })
})
