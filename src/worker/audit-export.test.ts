import { describe, expect, it, vi } from 'vitest'

import { auditExportDocumentSchema, auditExportFileName } from '../shared/audit'
import type { AuditRecord, AuditRecordPage } from './audit'
import { auditExportStream, csvField } from './audit-export'

const record = (id: string): AuditRecord => ({
  id,
  createdAt: new Date(Date.UTC(2026, 11, 4, 12)),
  action: 'photo.uploaded',
  targetType: 'photo',
})

describe('csvField', () => {
  it.each([
    ['=1+1', `"'=1+1"`],
    ['+1', `"'+1"`],
    ['-1', `"'-1"`],
    ['@cmd', `"'@cmd"`],
    ['\t=1', `"'\t=1"`],
    ['\r=1', `"'\r=1"`],
  ])('neutralises the formula trigger in %j', (value, expected) => {
    expect(csvField(value)).toBe(expected)
  })

  it.each([
    ['plain', '"plain"'],
    ['', '""'],
    ['a "b" c', '"a ""b"" c"'],
    ['one,two', '"one,two"'],
    ['line\nbreak', '"line\nbreak"'],
    ['Zoë 写真 🎉', '"Zoë 写真 🎉"'],
    [' =not first', '" =not first"'],
    ['1-2', '"1-2"'],
  ])('quotes %j without altering it', (value, expected) => {
    expect(csvField(value)).toBe(expected)
  })
})

describe('auditExportFileName', () => {
  it('dates the file by the UTC export day', () => {
    const at = new Date(Date.UTC(2026, 11, 4, 23, 59))
    expect(auditExportFileName('csv', at)).toBe('lumafoil-audit-log-2026-12-04.csv')
    expect(auditExportFileName('json', at)).toBe('lumafoil-audit-log-2026-12-04.json')
  })
})

describe('auditExportStream', () => {
  const options = {
    organizationId: 'workspace',
    exportedAt: new Date(Date.UTC(2026, 11, 4)),
    filters: {},
  }

  it('reads one batch per pull and passes each batch end as the next cursor', async () => {
    const pages: AuditRecordPage[] = [
      { records: [record('c'), record('b')], next: { createdAt: new Date(1), id: 'b' } },
      { records: [record('a')], next: null },
    ]
    const load = vi.fn((_after: unknown) =>
      Promise.resolve(pages.shift() ?? { records: [], next: null }),
    )
    const text = await new Response(auditExportStream({ ...options, format: 'json', load })).text()
    expect(load.mock.calls.map(([after]) => after)).toEqual([
      undefined,
      { createdAt: new Date(1), id: 'b' },
    ])
    const document = auditExportDocumentSchema.parse(JSON.parse(text))
    expect(document.entries.map((entry) => entry.id)).toEqual(['c', 'b', 'a'])
    expect(document).toMatchObject({ organizationId: 'workspace', filters: {} })
  })

  it('aborts the body instead of ending it early when a batch cannot be read', async () => {
    const load = vi
      .fn<(after: unknown) => Promise<AuditRecordPage>>()
      .mockResolvedValueOnce({ records: [record('b')], next: { createdAt: new Date(1), id: 'b' } })
      .mockRejectedValueOnce(new Error('D1 unavailable'))
    const body = new Response(auditExportStream({ ...options, format: 'csv', load }))
    await expect(body.text()).rejects.toThrow('D1 unavailable')
  })
})
