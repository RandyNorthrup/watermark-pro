import { describe, expect, it, vi } from 'vitest'

async function withObservedSegmenter<T>(
  run: (constructed: ReturnType<typeof vi.fn>) => Promise<T>,
): Promise<T> {
  const Original = Intl.Segmenter
  const constructed = vi.fn()
  const Observed = new Proxy(Original, {
    construct(target, args: ConstructorParameters<typeof Intl.Segmenter>, newTarget) {
      constructed(...args)
      return Reflect.construct(target, args, newTarget) as Intl.Segmenter
    },
  })
  Reflect.set(Intl, 'Segmenter', Observed)
  try {
    return await run(constructed)
  } finally {
    Reflect.set(Intl, 'Segmenter', Original)
  }
}

describe('clustersOf', () => {
  it('splits simple Latin lines without constructing Intl.Segmenter and matches it across U+0020..U+02FF', async () => {
    const native = new Intl.Segmenter('und', { granularity: 'grapheme' })
    vi.resetModules()
    await withObservedSegmenter(async (constructed) => {
      const { clustersOf } = await import('./text-layout')
      const title = '© Acme Studio 2026'
      expect(clustersOf(title)).toEqual(
        Array.from({ length: title.length }, (_, index) => title.charAt(index)),
      )
      for (let code = 0x20; code <= 0x02_ff; code += 1) {
        const sample = `a${String.fromCodePoint(code)}b`
        const expected = [...native.segment(sample)].map((entry) => entry.segment)
        expect(clustersOf(sample)).toEqual(expected)
      }
      expect(constructed).not.toHaveBeenCalled()
    })
  })

  it('delegates combining marks and combined emoji to Intl.Segmenter', async () => {
    vi.resetModules()
    await withObservedSegmenter(async (constructed) => {
      const { clustersOf } = await import('./text-layout')
      // Combining acute accent and a regional-indicator flag stay intact.
      expect(clustersOf('e\u{301}')).toEqual(['e\u{301}'])
      expect(clustersOf('🇬🇧!')).toEqual(['🇬🇧', '!'])
      expect(constructed).toHaveBeenCalledOnce()
    })
  })
})
