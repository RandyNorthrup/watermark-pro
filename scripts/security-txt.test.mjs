/** The published security.txt (RFC 9116) stays valid: required fields, HTTPS, and a live expiry. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const DAY_MS = 86_400_000
/** RFC 9116 recommends less than a year; renew well before the date passes. */
const MAX_DAYS_AHEAD = 366
const RENEW_WITHIN_DAYS = 30
const text = readFileSync('public/.well-known/security.txt', 'utf8')
const fields = text
  .split('\n')
  .filter((line) => line.trim() !== '' && !line.startsWith('#'))
  .map((line) => {
    const separator = line.indexOf(':')
    return [line.slice(0, separator), line.slice(separator + 1).trim()]
  })

test('names a contact, an expiry, a canonical URL and the policy', () => {
  const names = new Set(fields.map(([name]) => name))
  for (const required of ['Contact', 'Expires', 'Canonical', 'Policy'])
    assert.ok(names.has(required), required)
  for (const [name, value] of fields)
    if (name !== 'Expires' && name !== 'Preferred-Languages')
      assert.match(value, /^(https:\/\/|mailto:)/u, `${name} must be https or mailto`)
})

test('expires within a year and not within the next month (renew it before then)', () => {
  const expires = Date.parse(fields.find(([name]) => name === 'Expires')?.[1] ?? '')
  assert.ok(Number.isFinite(expires), 'Expires must be an ISO date')
  assert.ok(expires - Date.now() < MAX_DAYS_AHEAD * DAY_MS, 'Expires is more than a year ahead')
  assert.ok(
    expires - Date.now() > RENEW_WITHIN_DAYS * DAY_MS,
    'security.txt expires within 30 days: update Expires in public/.well-known/security.txt',
  )
})
