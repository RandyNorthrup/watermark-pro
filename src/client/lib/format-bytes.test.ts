import { afterEach, describe, expect, it, vi } from 'vitest'

import { LOCALE_CODES } from '../../shared/locales'

afterEach(() => {
  vi.resetModules()
  document.documentElement.lang = 'en'
})

const SAMPLES = [
  0,
  2048,
  1023 * 1024,
  1.5 * 1024 * 1024,
  12.5 * 1024 * 1024,
  1.25 * 1024 * 1024 * 1024,
  1234.56 * 1024 * 1024 * 1024,
  12_345.67 * 1024 * 1024 * 1024,
] as const

function platformFormat(bytes: number, locale: string): string {
  const kb = 1024
  const mb = kb * 1024
  const gb = mb * 1024
  let value: number
  let unit: 'kilobyte' | 'megabyte' | 'gigabyte'
  let digits: number
  if (bytes >= gb) {
    value = bytes / gb
    unit = 'gigabyte'
    digits = 2
  } else if (bytes >= mb) {
    value = bytes / mb
    unit = 'megabyte'
    digits = 1
  } else {
    value = Math.round(bytes / kb)
    unit = 'kilobyte'
    digits = 0
  }
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

async function countNumberFormatCalls(
  run: (formatBytes: (bytes: number) => string) => void,
): Promise<number> {
  const original = Intl.NumberFormat
  let constructed = 0
  Intl.NumberFormat = new Proxy(original, {
    construct(target, args: Parameters<typeof original>) {
      constructed += 1
      return new target(...args)
    },
  })
  try {
    const { formatBytes } = await import('./format-bytes')
    run(formatBytes)
    return constructed
  } finally {
    Intl.NumberFormat = original
  }
}

describe('formatBytes', () => {
  it('matches Intl.NumberFormat for every shipped language without constructing Intl.NumberFormat', async () => {
    const actual: Record<string, string[]> = {}
    const constructed = await countNumberFormatCalls((formatBytes) => {
      for (const locale of LOCALE_CODES) {
        document.documentElement.lang = locale
        actual[locale] = SAMPLES.map((bytes) => formatBytes(bytes))
      }
    })
    expect(constructed).toBe(0)
    for (const locale of LOCALE_CODES) {
      expect(actual[locale]).toEqual(SAMPLES.map((bytes) => platformFormat(bytes, locale)))
    }
  })

  it('falls back to one cached Intl.NumberFormat per unit for unshipped locales', async () => {
    let svKb = ''
    let svMb = ''
    const constructed = await countNumberFormatCalls((formatBytes) => {
      document.documentElement.lang = 'sv'
      svKb = formatBytes(2048)
      formatBytes(4096)
      svMb = formatBytes(1.5 * 1024 * 1024)
      document.documentElement.lang = ''
      formatBytes(2048)
    })
    expect(constructed).toBe(3)
    expect(svKb).toBe(platformFormat(2048, 'sv'))
    expect(svMb).toBe(platformFormat(1.5 * 1024 * 1024, 'sv'))
  })
})
