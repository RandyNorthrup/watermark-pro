/**
 * The interface language for `Intl` formatting. `i18n/index.ts` writes it to
 * `<html lang>` on every language change, so plain modules can follow the
 * chosen language without importing the i18next runtime; undefined (the
 * browser's own default) only outside a document.
 */
export function appLocale(): string | undefined {
  if (typeof document === 'undefined') return undefined
  const { lang } = document.documentElement
  return lang === '' ? undefined : lang
}
