/**
 * Hardening that has no screen of its own: Better Auth endpoints that would
 * hand a sign-in provider's tokens to the browser are switched off, and names
 * chosen by people cannot inject lines or reorder text in an email.
 */
import { describe, expect, it } from 'vitest'

import { EMAIL_DISPLAY_NAME_MAX_LENGTH } from '../../shared/constants'
import { TestClient } from '../test-support/client'
import { responseStatus } from '../test-support/response'
import { createTestHarness } from '../test-support/test-app'
import { emailDisplayName, siteInvitationEmail } from './templates'

const PERSON = {
  name: 'Hana Hardening',
  email: 'hardening@example.test',
  password: 'a hardening fixture passphrase',
}

describe('provider token endpoints', () => {
  it.each(['/api/auth/get-access-token', '/api/auth/refresh-token'])(
    'answers 404 for %s, even for a signed-in account',
    async (path) => {
      const harness = createTestHarness()
      const client = new TestClient(harness.app, harness.env)
      await client.signUpAndVerify(harness.mailbox, PERSON)
      expect(await responseStatus(client.post(path, { providerId: 'google' }))).toBe(404)
    },
  )
})

describe('names in email', () => {
  it('removes line breaks, controls and bidirectional overrides', () => {
    expect(emailDisplayName('Mallory\r\nBcc: victim@example.test')).toBe(
      'Mallory Bcc: victim@example.test',
    )
    expect(emailDisplayName('Ann\0 \u{7}Lee')).toBe('Ann Lee')
    expect(emailDisplayName('invoice\u{202E}fdp.exe')).toBe('invoicefdp.exe')
    expect(emailDisplayName('  Café   Team 🎨 ')).toBe('Café Team 🎨')
  })

  it('shortens very long names', () => {
    const long = 'x'.repeat(EMAIL_DISPLAY_NAME_MAX_LENGTH + 20)
    const shown = emailDisplayName(long)
    expect(shown).toHaveLength(EMAIL_DISPLAY_NAME_MAX_LENGTH)
    expect(shown.endsWith('…')).toBe(true)
  })

  it('keeps an injected header out of the subject and body', () => {
    const message = siteInvitationEmail(
      'guest@example.test',
      'Eve\r\nBcc: everyone@example.test',
      'https://example.test/i',
    )
    expect(message.subject).not.toMatch(/[\r\n]/)
    expect(message.text.split('\n', 1)[0]).toContain('Eve Bcc: everyone@example.test invited you')
  })
})
