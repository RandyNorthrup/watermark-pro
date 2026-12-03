import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.resetModules()
  document.documentElement.lang = 'en'
})

it('builds one formatter per unit and language, then reuses it for every row', async () => {
  const original = Intl.NumberFormat
  const count = { constructed: 0 }
  Intl.NumberFormat = new Proxy(original, {
    construct(target, args: Parameters<typeof original>) {
      count.constructed += 1
      return new target(...args)
    },
  })
  try {
    const { formatBytes } = await import('./format-bytes')
    document.documentElement.lang = 'en'
    for (const bytes of [2048, 4096, 1.5 * 1024 * 1024, 3 * 1024 * 1024]) formatBytes(bytes)
    expect(count.constructed).toBe(2)
    document.documentElement.lang = 'de'
    expect(formatBytes(1.5 * 1024 * 1024)).toBe('1,5 MB')
    expect(count.constructed).toBe(3)
  } finally {
    Intl.NumberFormat = original
  }
})
