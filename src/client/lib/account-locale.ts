/**
 * The account's saved interface language follows the user to every device
 * (M18): the first time a signed-in session is seen here, its saved locale
 * replaces the browser's guess. Later choices on this device are saved to the
 * account by the language menu, so the account copy is never applied twice to
 * the same session and cannot undo them.
 */
import { ACCOUNT_LOCALE_SESSION_KEY, type Locale } from '../../shared/locales'
import type { ShellSession } from '../../shared/shell-cache'
import { setLocale } from '../i18n'

function appliedSession(): string | null {
  try {
    return localStorage.getItem(ACCOUNT_LOCALE_SESSION_KEY)
  } catch {
    // Without storage every load counts as new; the account copy is the latest choice anyway.
    return null
  }
}

function rememberSession(sessionId: string): void {
  try {
    localStorage.setItem(ACCOUNT_LOCALE_SESSION_KEY, sessionId)
  } catch {
    // A private window may refuse storage; see appliedSession.
  }
}

/**
 * Applies the saved locale once per session; resolves with the locale applied,
 * or null. The session is remembered only once the language is in place, so a
 * catalogue download that fails (offline at sign-in) is retried on the next
 * load instead of being skipped for the rest of the session.
 */
export async function applyAccountLocale(
  session: ShellSession,
  current: string,
): Promise<Locale | null> {
  const saved = session.user.locale
  if (saved === undefined || saved === null || appliedSession() === session.session.id) return null
  if (saved === current) {
    rememberSession(session.session.id)
    return null
  }
  await setLocale(saved)
  rememberSession(session.session.id)
  return saved
}
