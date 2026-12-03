import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ACCOUNT_LOCALE_SESSION_KEY } from '../../shared/locales'
import { shellSessionSchema } from '../../shared/shell-cache'
import { applyAccountLocale } from './account-locale'

const setLocale = vi.hoisted(() =>
  vi.fn(async (_locale: string) => {
    await Promise.resolve()
  }),
)
vi.mock('../i18n', () => ({ setLocale }))

function sessionFor(sessionId: string, locale: unknown) {
  return shellSessionSchema.parse({
    user: { id: 'user-1', name: 'Ada', email: 'ada@example.com', emailVerified: true, locale },
    session: { id: sessionId, userId: 'user-1' },
  })
}

beforeEach(() => {
  localStorage.clear()
})
afterEach(() => {
  setLocale.mockClear()
})

describe('account locale at sign-in', () => {
  it('applies the saved language the first time a session is seen', async () => {
    await expect(applyAccountLocale(sessionFor('session-a', 'fr'), 'en')).resolves.toBe('fr')
    expect(setLocale).toHaveBeenCalledWith('fr')
    expect(localStorage.getItem(ACCOUNT_LOCALE_SESSION_KEY)).toBe('session-a')
  })

  it('never reapplies to the same session, so a later local choice stands', async () => {
    await applyAccountLocale(sessionFor('session-a', 'fr'), 'en')
    setLocale.mockClear()
    await expect(applyAccountLocale(sessionFor('session-a', 'fr'), 'de')).resolves.toBeNull()
    expect(setLocale).not.toHaveBeenCalled()
  })

  it('applies again for a new sign-in on the same device', async () => {
    await applyAccountLocale(sessionFor('session-a', 'fr'), 'en')
    await expect(applyAccountLocale(sessionFor('session-b', 'ar'), 'fr')).resolves.toBe('ar')
    expect(setLocale).toHaveBeenLastCalledWith('ar')
  })

  it('retries on the next load when the saved language could not be loaded', async () => {
    const offline = new Error('Failed to fetch the French catalogue')
    setLocale.mockRejectedValueOnce(offline)
    await expect(applyAccountLocale(sessionFor('session-a', 'fr'), 'en')).rejects.toBe(offline)
    expect(localStorage.getItem(ACCOUNT_LOCALE_SESSION_KEY)).toBeNull()
    await expect(applyAccountLocale(sessionFor('session-a', 'fr'), 'en')).resolves.toBe('fr')
    expect(localStorage.getItem(ACCOUNT_LOCALE_SESSION_KEY)).toBe('session-a')
  })

  it('leaves the language alone when nothing is saved or it already matches', async () => {
    await expect(applyAccountLocale(sessionFor('session-a', null), 'en')).resolves.toBeNull()
    await expect(applyAccountLocale(sessionFor('session-b', 'de'), 'de')).resolves.toBeNull()
    expect(setLocale).not.toHaveBeenCalled()
    // A matching language still counts as applied: a later local choice stands.
    expect(localStorage.getItem(ACCOUNT_LOCALE_SESSION_KEY)).toBe('session-b')
  })

  it('keeps the saved locale in the session and refuses free text', () => {
    expect(sessionFor('session-a', 'pt-BR').user.locale).toBe('pt-BR')
    expect(() => sessionFor('session-a', 'klingon')).toThrow()
  })
})
