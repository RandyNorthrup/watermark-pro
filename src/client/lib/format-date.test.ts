import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.resetModules()
  document.documentElement.lang = 'en'
})

const SAMPLES = [
  new Date(2026, 0, 1, 0, 5),
  new Date(2026, 6, 4, 12, 0),
  new Date(2026, 10, 7, 15, 30),
  new Date(2026, 11, 31, 23, 59),
] as const

describe('date formatting', () => {
  it('formats English dates without constructing Intl.DateTimeFormat and matches it exactly', async () => {
    const original = Intl.DateTimeFormat
    const count = { constructed: 0 }
    Intl.DateTimeFormat = new Proxy(original, {
      construct(target, args: Parameters<typeof original>) {
        count.constructed += 1
        return new target(...args)
      },
    })
    try {
      const { formatDateTime, formatLongDate, formatMediumDate } = await import('./format-date')
      document.documentElement.lang = 'en'
      const actual = SAMPLES.map((sample) => ({
        dateTime: formatDateTime(sample.getTime()),
        mediumDate: formatMediumDate(sample),
        longDate: formatLongDate(sample),
      }))
      expect(count.constructed).toBe(0)
      Intl.DateTimeFormat = original
      for (const [index, sample] of SAMPLES.entries()) {
        expect(actual[index]).toEqual({
          dateTime: new Intl.DateTimeFormat('en', {
            dateStyle: 'medium',
            timeStyle: 'short',
          }).format(sample),
          mediumDate: new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(sample),
          longDate: new Intl.DateTimeFormat('en', { dateStyle: 'long' }).format(sample),
        })
      }
    } finally {
      Intl.DateTimeFormat = original
    }
  })

  it('lazily builds and reuses one formatter per style for other languages', async () => {
    const original = Intl.DateTimeFormat
    const count = { constructed: 0 }
    Intl.DateTimeFormat = new Proxy(original, {
      construct(target, args: Parameters<typeof original>) {
        count.constructed += 1
        return new target(...args)
      },
    })
    try {
      const { formatDateTime, formatLongDate, formatMediumDate } = await import('./format-date')
      expect(count.constructed).toBe(0)

      document.documentElement.lang = 'fr'
      const sample = SAMPLES[2]
      formatDateTime(sample)
      formatDateTime(sample)
      formatMediumDate(sample)
      formatLongDate(sample)
      formatLongDate(sample)
      expect(count.constructed).toBe(3)
      document.documentElement.lang = ''
      expect(formatMediumDate(sample)).toBe(
        new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(sample),
      )
    } finally {
      Intl.DateTimeFormat = original
    }
  })

  it('rejects invalid dates through the platform formatter', async () => {
    const { formatMediumDate } = await import('./format-date')
    document.documentElement.lang = 'en'
    expect(() => formatMediumDate(NaN)).toThrow(RangeError)
  })
})
