import { describe, expect, it } from 'vitest'

import { MAX_CURSOR_LENGTH } from '../shared/constants'
import { decodeAuditCursor, encodeAuditCursor, hashIp } from './audit'

/** base64url, so each case reaches the decoder rather than failing the alphabet check. */
function unpadded(text: string): string {
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

describe('hashIp', () => {
  it('is deterministic per secret and does not reveal the address', async () => {
    const first = await hashIp('203.0.113.9', 'secret-a')
    const second = await hashIp('203.0.113.9', 'secret-a')
    const otherSecret = await hashIp('203.0.113.9', 'secret-b')
    const otherIp = await hashIp('203.0.113.10', 'secret-a')

    expect(first).toBe(second)
    expect(first).toMatch(/^[0-9a-f]{64}$/)
    expect(first).not.toBe(otherSecret)
    expect(first).not.toBe(otherIp)
    expect(first).not.toContain('203')
  })
})

describe('audit cursor', () => {
  it('round-trips a position as an opaque URL-safe token within the cursor limit', () => {
    const position = { createdAt: new Date(1_796_402_021_934), id: crypto.randomUUID() }
    const cursor = encodeAuditCursor(position)
    expect(cursor).toMatch(/^[\w-]+$/)
    expect(cursor).not.toContain(position.id)
    expect(cursor.length).toBeLessThanOrEqual(MAX_CURSOR_LENGTH)
    expect(decodeAuditCursor(cursor)).toEqual(position)
    const unicode = { createdAt: new Date(0), id: 'ü-写真' }
    expect(decodeAuditCursor(encodeAuditCursor(unicode))).toEqual(unicode)
  })

  it.each([
    ['plain text', 'not a cursor'],
    ['standard base64 padding', 'eyJ0IjoxfQ=='],
    ['base64 that is not JSON', 'bm90IGpzb24'],
    ['JSON of the wrong shape', unpadded('{"t":"1","i":"x"}')],
    ['a negative time', unpadded('{"t":-5,"i":"x"}')],
    ['an empty id', unpadded('{"t":5,"i":""}')],
    ['bytes that are not UTF-8', unpadded(String.fromCodePoint(0xff, 0xfe))],
  ])('rejects %s', (_, cursor) => {
    expect(decodeAuditCursor(cursor)).toBeNull()
  })
})
