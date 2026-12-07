import { describe, expect, it, vi } from 'vitest'

import { sourceCatalogues } from './source-catalogues'

const SAMPLE_COUNTS = [0, 1, 2, 3, 5, 11, 21, 100, 1.5, -1] as const
const SIMPLE_LOCALES = ['en', 'de', 'nl', 'ja', 'ko', 'zh-Hans'] as const

function pluralSuffix(resolver: unknown, locale: string, count: number): string {
  if (
    typeof resolver !== 'object' ||
    resolver === null ||
    !('getSuffix' in resolver) ||
    typeof resolver.getSuffix !== 'function'
  ) {
    throw new TypeError('Expected i18next pluralResolver.getSuffix')
  }
  const suffix: unknown = (resolver.getSuffix as (lng: string, n: number) => unknown)(locale, count)
  if (typeof suffix !== 'string') throw new TypeError('Expected string plural suffix')
  return suffix.replace(/^_/, '')
}

async function withObservedPluralRules<T>(
  run: (constructed: ReturnType<typeof vi.fn>) => Promise<T>,
): Promise<T> {
  const Original = Intl.PluralRules
  const constructed = vi.fn()
  const Observed = new Proxy(Original, {
    construct(target, args: ConstructorParameters<typeof Intl.PluralRules>, newTarget) {
      constructed(...args)
      return Reflect.construct(target, args, newTarget) as Intl.PluralRules
    },
  })
  Reflect.set(Intl, 'PluralRules', Observed)
  try {
    return await run(constructed)
  } finally {
    Reflect.set(Intl, 'PluralRules', Original)
  }
}

describe('seeded i18next cardinal plural rules', () => {
  it('matches Intl.PluralRules for simple-plural locales without constructing Intl.PluralRules', async () => {
    const expected = new Map<string, string[]>()
    for (const locale of SIMPLE_LOCALES) {
      const native = new Intl.PluralRules(locale, { type: 'cardinal' })
      expected.set(
        locale,
        SAMPLE_COUNTS.map((count) => native.select(count)),
      )
    }

    vi.resetModules()
    await withObservedPluralRules(async (constructed) => {
      const { default: i18next } = await import('i18next')
      const { initI18n } = await import('./index')
      await initI18n({ catalogues: sourceCatalogues })
      for (const locale of SIMPLE_LOCALES) {
        await i18next.changeLanguage(locale)
        const actual = SAMPLE_COUNTS.map((count) =>
          pluralSuffix(i18next.services.pluralResolver, locale, count),
        )
        expect(actual).toEqual(expected.get(locale))
        // Exercise real translation lookup with a counted key.
        expect(i18next.t('offline.pending', { count: 1 })).toBeTruthy()
        expect(i18next.t('offline.pending', { count: 2 })).toBeTruthy()
      }
      expect(constructed).not.toHaveBeenCalled()
    })
  })

  it('still delegates complex-plural locales like Arabic to Intl.PluralRules', async () => {
    vi.resetModules()
    await withObservedPluralRules(async (constructed) => {
      const { default: i18next } = await import('i18next')
      const { initI18n } = await import('./index')
      await initI18n({ catalogues: sourceCatalogues })
      await i18next.changeLanguage('ar')
      expect(i18next.t('offline.pending', { count: 2 })).toBeTruthy()
      expect(constructed).toHaveBeenCalledWith('ar', { type: 'cardinal' })
    })
  })
})
