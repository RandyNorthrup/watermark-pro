import i18next from 'i18next'
import { afterEach, describe, expect, it } from 'vitest'

import { LOCALE_COOKIE, LOCALE_STORAGE_KEY } from '../../shared/locales'
import { writeLocaleCookie } from './detect'
import { adoptCookieLocale, setLocale } from './index'

afterEach(async () => {
  await setLocale('en')
  localStorage.clear()
  document.cookie = `${LOCALE_COOKIE}=; Max-Age=0; Path=/`
})

describe('a language chosen on the no-script landing', () => {
  it('is adopted after paint when this device has no saved choice', async () => {
    localStorage.clear()
    writeLocaleCookie('fr')
    await expect(adoptCookieLocale()).resolves.toBe('fr')
    expect(i18next.language).toBe('fr')
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('fr')
  })

  it('never overrides a choice saved on this device', async () => {
    await setLocale('de')
    writeLocaleCookie('fr')
    await expect(adoptCookieLocale()).resolves.toBeNull()
    expect(i18next.language).toBe('de')
  })

  it('does nothing without a cookie or when it already matches', async () => {
    localStorage.clear()
    await expect(adoptCookieLocale()).resolves.toBeNull()
    writeLocaleCookie('en')
    await expect(adoptCookieLocale()).resolves.toBeNull()
    expect(i18next.language).toBe('en')
  })
})
