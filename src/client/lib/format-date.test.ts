import { afterEach, describe, expect, it, vi } from 'vitest'

import type * as FormatDateModule from './format-date'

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

async function countDateTimeFormatCalls(
  run: (module: typeof FormatDateModule) => void,
): Promise<number> {
  const original = Intl.DateTimeFormat
  let constructed = 0
  Intl.DateTimeFormat = new Proxy(original, {
    construct(target, args: Parameters<typeof original>) {
      constructed += 1
      return new target(...args)
    },
  })
  try {
    const module = await import('./format-date')
    run(module)
    return constructed
  } finally {
    Intl.DateTimeFormat = original
  }
}

describe('date formatting', () => {
  it('formats English dates without constructing Intl.DateTimeFormat and matches it exactly', async () => {
    const actual: { dateTime: string; mediumDate: string; longDate: string }[] = []
    const constructed = await countDateTimeFormatCalls(
      ({ formatDateTime, formatLongDate, formatMediumDate }) => {
        document.documentElement.lang = 'en'
        for (const sample of SAMPLES) {
          actual.push({
            dateTime: formatDateTime(sample.getTime()),
            mediumDate: formatMediumDate(sample),
            longDate: formatLongDate(sample),
          })
        }
      },
    )
    expect(constructed).toBe(0)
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
  })

  it('lazily builds and reuses one formatter per style for other languages', async () => {
    const sample = SAMPLES[2]
    let fallbackDate = ''
    const constructed = await countDateTimeFormatCalls(
      ({ formatDateTime, formatLongDate, formatMediumDate }) => {
        document.documentElement.lang = 'fr'
        formatDateTime(sample)
        formatDateTime(sample)
        formatMediumDate(sample)
        formatLongDate(sample)
        formatLongDate(sample)
        document.documentElement.lang = ''
        fallbackDate = formatMediumDate(sample)
      },
    )
    expect(constructed).toBe(4)
    expect(fallbackDate).toBe(
      new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(sample),
    )
  })

  it('rejects invalid dates through the platform formatter', async () => {
    const { formatMediumDate } = await import('./format-date')
    document.documentElement.lang = 'en'
    expect(() => formatMediumDate(NaN)).toThrow(RangeError)
  })
})
