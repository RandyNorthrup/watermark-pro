/**
 * Failures a person reads carry a catalogue key, not a sentence, so the page
 * words them in the interface language when it shows them (`describeError`).
 * The English `message` remains for logs, reports and tests.
 */
import i18next, { type ParseKeys, t } from 'i18next'

import { DEFAULT_LOCALE } from '../../shared/locales'

export type MessageKey = ParseKeys
export type MessageParams = Readonly<Record<string, string | number>>

/** The catalogue text for `key` in the current interface language. */
export function translateMessage(key: MessageKey, params: MessageParams = {}): string {
  return t(key, params)
}

/**
 * The English catalogue text for `key`, for logs, reports and tests. Before the
 * catalogue loads (a failure during boot) the key itself still names the failure.
 */
export function englishMessage(key: MessageKey, params: MessageParams = {}): string {
  // i18next initialises with the English catalogue already in its resources.
  return i18next.isInitialized ? t(key, { ...params, lng: DEFAULT_LOCALE }) : key
}

export class UserFacingError extends Error {
  override readonly name = 'UserFacingError'
  readonly key: MessageKey
  readonly params: MessageParams

  constructor(key: MessageKey, options: { params?: MessageParams; cause?: unknown } = {}) {
    const params = options.params ?? {}
    super(englishMessage(key, params), 'cause' in options ? { cause: options.cause } : undefined)
    this.key = key
    this.params = params
  }
}
