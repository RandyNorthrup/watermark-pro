import { beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'

import {
  AUDIT_POLICY,
  auditExportDocumentSchema,
  auditPageSchema,
  type AuditPage,
} from '../../shared/audit'
import { API_ERROR_CODE, AUDIT_PAGE_SIZE, HTTP_STATUS } from '../../shared/constants'
import type { AuditRecord } from '../audit'
import {
  errorCodeOf,
  expireCredentialProof,
  joinAsMember,
  signUpOwner,
  TestClient,
} from '../test-support/client'
import { responseStatus } from '../test-support/response'
import { createTestHarness, type TestHarness } from '../test-support/test-app'

const owner = { name: 'Ada Auditor', email: 'ada@example.test', password: 'auditors long password' }
const people = {
  admin: { name: 'Abe Admin', email: 'abe@example.test', password: 'admins long password!' },
  member: { name: 'Mo Member', email: 'mo@example.test', password: 'members long password' },
  stranger: { name: 'Sol Stranger', email: 'sol@example.test', password: 'strangers password 1' },
}
const BASE_TIME = Date.UTC(2026, 10, 1)

let harness: TestHarness
let ownerClient: TestClient
let organizationId: string

beforeEach(async () => {
  harness = createTestHarness()
  const created = await signUpOwner(harness, owner, { name: 'Audit Studio', slug: 'audit-studio' })
  ownerClient = created.client
  organizationId = created.organizationId
})

function path(suffix = '') {
  return `/api/orgs/${organizationId}/audit${suffix}`
}

/**
 * Seeds rows straight into the store. Every third row shares its
 * millisecond with the previous ones, so the id tie-break is exercised.
 */
function seed(count: number, overrides: Partial<AuditRecord> = {}, workspace = organizationId) {
  for (let index = 0; index < count; index += 1)
    harness.audit.records.push({
      id: crypto.randomUUID(),
      organizationId: workspace,
      createdAt: new Date(BASE_TIME + Math.floor(index / 3)),
      action: 'photo.uploaded',
      targetType: 'photo',
      ...overrides,
    })
}

/** createdAt DESC, then id DESC in binary order, as the API documents. */
function newestFirst(left: AuditRecord, right: AuditRecord): number {
  const byTime = right.createdAt.getTime() - left.createdAt.getTime()
  if (byTime !== 0 || left.id === right.id) return byTime
  return left.id < right.id ? 1 : -1
}

/** The store's rows for this workspace in the documented order. */
function expectedOrder(): string[] {
  return harness.audit.records
    .filter((record) => record.organizationId === organizationId)
    .toSorted(newestFirst)
    .map((record) => record.id)
}

async function page(client: TestClient, query = ''): Promise<AuditPage> {
  const response = await client.get(path(query))
  expect(response.status).toBe(HTTP_STATUS.ok)
  return auditPageSchema.parse(await response.json())
}

async function allPages(client: TestClient, filters = ''): Promise<AuditPage[]> {
  const pages = [await page(client, filters === '' ? '' : `?${filters}`)]
  for (let next = pages.at(-1)?.nextCursor; next !== null && next !== undefined;) {
    const params = new URLSearchParams(filters)
    params.set('cursor', next)
    const current = await page(client, `?${params.toString()}`)
    pages.push(current)
    next = current.nextCursor
  }
  return pages
}

function exportRequest(client: TestClient, body: unknown) {
  return client.post(path('/export'), body)
}

async function listStatus(client: TestClient): Promise<number> {
  return await responseStatus(client.get(path()))
}

async function exportStatus(client: TestClient, format: string): Promise<number> {
  return await responseStatus(exportRequest(client, { format }))
}

/** RFC 4180 reader for the assertions: quoted fields, doubled quotes, CRLF records. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let isQuoted = false
  for (let index = 0; index < text.length; index += 1) {
    const character = text.charAt(index)
    if (isQuoted) {
      if (character === '"' && text.charAt(index + 1) === '"') {
        field += '"'
        index += 1
      } else if (character === '"') isQuoted = false
      else field += character
    } else if (character === '"') isQuoted = true
    else if (character === ',') {
      row.push(field)
      field = ''
    } else if (character === '\r' && text.charAt(index + 1) === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
      index += 1
    } else throw new Error(`Unquoted character ${character} at ${String(index)}`)
  }
  expect(field).toBe('')
  expect(row).toEqual([])
  return rows
}

describe('workspace audit paging', () => {
  it('walks every row once, newest first with an id tie-break, across page boundaries', async () => {
    seed(AUDIT_PAGE_SIZE * 2 + 3)
    seed(5, {}, 'another-workspace')
    const pages = await allPages(ownerClient)
    expect(pages.map((current) => current.entries.length)).toEqual([
      AUDIT_PAGE_SIZE,
      AUDIT_PAGE_SIZE,
      // 3 seeded rows plus the `organization.created` row from sign-up.
      4,
    ])
    expect(pages.at(-1)?.nextCursor).toBeNull()
    const ids = pages.flatMap((current) => current.entries.map((entry) => entry.id))
    expect(ids).toEqual(expectedOrder())
    expect(new Set(ids).size).toBe(ids.length)
    expect(
      pages.flatMap((current) => current.entries.map((entry) => entry.organizationId)),
    ).toEqual(ids.map(() => organizationId))
  })

  it('ends on a full page without an empty extra page, and continues once a row is added', async () => {
    seed(AUDIT_PAGE_SIZE - 1)
    const full = await page(ownerClient)
    expect(full.entries).toHaveLength(AUDIT_PAGE_SIZE)
    expect(full.nextCursor).toBeNull()

    seed(1, { createdAt: new Date(BASE_TIME - 1) })
    const first = await page(ownerClient)
    expect(first.entries).toHaveLength(AUDIT_PAGE_SIZE)
    if (first.nextCursor === null) throw new Error('Expected a second page')
    const second = await page(ownerClient, `?cursor=${first.nextCursor}`)
    expect(second.entries).toHaveLength(1)
    expect(second.nextCursor).toBeNull()
  })

  it('keeps a cursor stable while newer rows are appended ahead of it', async () => {
    seed(AUDIT_PAGE_SIZE + 2)
    const first = await page(ownerClient)
    if (first.nextCursor === null) throw new Error('Expected a second page')
    seed(4, { createdAt: new Date(BASE_TIME + AUDIT_PAGE_SIZE * 2), action: 'share.created' })
    const second = await page(ownerClient, `?cursor=${first.nextCursor}`)
    const seen = new Set(first.entries.map((entry) => entry.id))
    expect(second.entries.some((entry) => seen.has(entry.id))).toBe(false)
    expect(second.entries.some((entry) => entry.action === 'share.created')).toBe(false)
    expect([...first.entries, ...second.entries]).toHaveLength(AUDIT_PAGE_SIZE + 3)
  })

  it('filters by action prefix and an inclusive-exclusive time range', async () => {
    seed(3, { action: 'share.created', targetType: 'share' })
    seed(2, { action: 'share.revoked', targetType: 'share', createdAt: new Date(BASE_TIME + 10) })
    seed(2, { action: 'photo.deleted', createdAt: new Date(BASE_TIME + 20) })

    const shares = await page(ownerClient, '?action=SHARE.')
    expect(
      shares.entries
        .map((entry) => entry.action)
        .toSorted((left, right) => left.localeCompare(right)),
    ).toEqual(['share.created', 'share.created', 'share.created', 'share.revoked', 'share.revoked'])
    const from = new Date(BASE_TIME + 10).toISOString()
    const before = new Date(BASE_TIME + 20).toISOString()
    const ranged = await page(ownerClient, `?from=${from}&before=${before}`)
    expect(ranged.entries.map((entry) => entry.action)).toEqual(['share.revoked', 'share.revoked'])
    const nothing = await page(ownerClient, '?action=member.')
    expect(nothing).toEqual({ entries: [], nextCursor: null })
  })

  it.each([
    ['a cursor the server did not issue', '?cursor=not-a-cursor'],
    ['a cursor with a forged position', `?cursor=${btoa('{"t":-1,"i":"x"}').replaceAll('=', '')}`],
    ['a cursor outside the alphabet', '?cursor=abc%2Fdef'],
    ['an empty range', `?from=2026-11-02T00:00:00.000Z&before=2026-11-01T00:00:00.000Z`],
    ['a date that is not ISO', '?from=yesterday'],
    ['an action with spaces', '?action=photo%20uploaded'],
    ['an over-long action', `?action=${'a'.repeat(AUDIT_POLICY.actionFilterMaxLength + 1)}`],
  ])('rejects %s', async (_, query) => {
    const response = await ownerClient.get(path(query))
    expect(response.status).toBe(HTTP_STATUS.badRequest)
    expect(await errorCodeOf(response)).toBe(API_ERROR_CODE.validation)
  })
})

async function expectDenied(client: TestClient) {
  const listed = await client.get(path())
  expect(listed.status).toBe(HTTP_STATUS.forbidden)
  expect(await errorCodeOf(listed)).toBe(API_ERROR_CODE.forbidden)
  const exported = await exportRequest(client, { format: 'csv' })
  expect(exported.status).toBe(HTTP_STATUS.forbidden)
  expect(await errorCodeOf(exported)).toBe(API_ERROR_CODE.forbidden)
}

const memberSchema = z.object({ id: z.string(), user: z.object({ email: z.string() }) })
const membersSchema = z.object({ members: z.array(memberSchema) })

function byText(left: string, right: string): number {
  return left.localeCompare(right)
}

async function changeRole(email: string, role: string) {
  const listed = await ownerClient.get(
    `/api/auth/organization/list-members?organizationId=${organizationId}`,
  )
  const { members } = membersSchema.parse(await listed.json())
  const memberId = members.find((member) => member.user.email === email)?.id
  const updated = await ownerClient.post('/api/auth/organization/update-member-role', {
    memberId,
    role,
    organizationId,
  })
  expect(updated.status).toBe(HTTP_STATUS.ok)
}

describe('audit access by role', () => {
  it('lets owners and admins page and export; editors, viewers, outsiders and anonymous users cannot', async () => {
    const admin = await joinAsMember(harness, ownerClient, organizationId, people.admin, 'admin')
    const member = await joinAsMember(harness, ownerClient, organizationId, people.member, 'viewer')
    const stranger = new TestClient(harness.app, harness.env)
    await stranger.signUpAndVerify(harness.mailbox, people.stranger)
    const anonymous = new TestClient(harness.app, harness.env)

    for (const client of [ownerClient, admin]) {
      expect(await listStatus(client)).toBe(HTTP_STATUS.ok)
      expect(await exportStatus(client, 'json')).toBe(HTTP_STATUS.ok)
    }
    await expectDenied(member)
    await changeRole(people.member.email, 'editor')
    await expectDenied(member)
    await expectDenied(stranger)
    expect(await listStatus(anonymous)).toBe(HTTP_STATUS.unauthorized)
    expect(await exportStatus(anonymous, 'csv')).toBe(HTTP_STATUS.unauthorized)
    const exporters = harness.audit.records
      .filter((record) => record.action === AUDIT_POLICY.exportAction)
      .map((record) => record.actorName ?? '')
    expect(exporters.toSorted(byText)).toEqual([owner.name, people.admin.name].toSorted(byText))
  })
})

describe('audit export', () => {
  it('streams an injection-safe, RFC 4180 CSV of every matching row, dated and uncached', async () => {
    seed(AUDIT_POLICY.exportBatchSize + 7)
    const hostile = [
      [
        '=HYPERLINK("https://evil.example","click")',
        '+1-555-0100\nsecond line, with comma',
        { note: 'a "quoted", text\nline' },
      ],
      ['-2+3', '@SUM(A1:A2)', { name: 'Zoë 写真 🎉' }],
      ['\tTab first', '\rReturn first', { plain: true }],
    ] as const
    for (const [index, [actorName, targetId, metadata]] of hostile.entries())
      harness.audit.records.push({
        id: `hostile-${String(index)}`,
        organizationId,
        createdAt: new Date(BASE_TIME + AUDIT_POLICY.exportBatchSize + index),
        action: 'member.role_updated',
        targetType: 'member',
        actorName,
        targetId,
        metadata,
      })

    const response = await exportRequest(ownerClient, { format: 'csv' })
    expect(response.status).toBe(HTTP_STATUS.ok)
    expect(response.headers.get('content-type')).toBe(AUDIT_POLICY.mediaTypes.csv)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('content-disposition')).toMatch(
      /^attachment; filename="lumafoil-audit-log-\d{4}-\d{2}-\d{2}\.csv"$/,
    )
    const bytes = new Uint8Array(await response.arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    const rows = parseCsv(new TextDecoder().decode(bytes))
    expect(rows[0]).toEqual([...AUDIT_POLICY.csvColumns])
    const body = rows.slice(1)
    // The export row is appended before streaming starts, so it is the newest row.
    expect(body[0]?.[2]).toBe(AUDIT_POLICY.exportAction)
    expect(body.map((row) => row[1])).toEqual(expectedOrder())

    const byId = new Map(body.map((row) => [row[1], row]))
    expect(byId.get('hostile-0')?.slice(4)).toEqual([
      `'=HYPERLINK("https://evil.example","click")`,
      'member',
      "'+1-555-0100\nsecond line, with comma",
      '{"note":"a \\"quoted\\", text\\nline"}',
    ])
    expect(byId.get('hostile-1')?.slice(4)).toEqual([
      "'-2+3",
      'member',
      "'@SUM(A1:A2)",
      '{"name":"Zoë 写真 🎉"}',
    ])
    expect(byId.get('hostile-2')?.slice(4)).toEqual([
      "'\tTab first",
      'member',
      "'\rReturn first",
      '{"plain":true}',
    ])
    // A negative control: ordinary values are neither prefixed nor altered.
    expect(body.find((row) => row[2] === 'organization.created')?.[4]).toBe(owner.name)
  })

  it('streams a JSON document with the filters, newest first, and records the export', async () => {
    seed(4, { action: 'share.created', targetType: 'share' })
    seed(3)
    const response = await exportRequest(ownerClient, { format: 'json', action: 'share.' })
    expect(response.status).toBe(HTTP_STATUS.ok)
    expect(response.headers.get('content-type')).toBe(AUDIT_POLICY.mediaTypes.json)
    expect(response.headers.get('content-disposition')).toMatch(
      /^attachment; filename="lumafoil-audit-log-\d{4}-\d{2}-\d{2}\.json"$/,
    )
    const document = auditExportDocumentSchema.parse(await response.json())
    expect(document.organizationId).toBe(organizationId)
    expect(document.filters).toEqual({ action: 'share.' })
    expect(document.entries.map((entry) => entry.action)).toEqual(
      Array.from({ length: 4 }, () => 'share.created'),
    )
    expect(Date.parse(document.exportedAt)).toBeLessThanOrEqual(Date.now())
    const recorded = harness.audit.records.filter(
      (record) => record.action === AUDIT_POLICY.exportAction,
    )
    expect(recorded).toEqual([
      expect.objectContaining({
        organizationId,
        actorName: owner.name,
        targetType: AUDIT_POLICY.exportTargetType,
        targetId: organizationId,
        metadata: { format: 'json', action: 'share.' },
      }),
    ])
  })

  it('writes a valid empty document when nothing matches', async () => {
    const response = await exportRequest(ownerClient, { format: 'json', action: 'nothing.' })
    const empty = auditExportDocumentSchema.parse(await response.json())
    expect(empty.entries).toEqual([])
    const csv = await exportRequest(ownerClient, { format: 'csv', action: 'nothing.' })
    const csvText = await csv.text()
    expect(parseCsv(csvText.replace(/^\u{FEFF}/u, ''))).toEqual([[...AUDIT_POLICY.csvColumns]])
  })

  it.each([
    ['an unknown format', { format: 'xlsx' }],
    ['a missing format', {}],
    ['an unexpected field', { format: 'csv', limit: 5 }],
    [
      'an empty range',
      { format: 'csv', from: '2026-11-02T00:00:00Z', before: '2026-11-01T00:00:00Z' },
    ],
  ])('rejects %s without recording an export', async (_, body) => {
    const response = await exportRequest(ownerClient, body)
    expect(response.status).toBe(HTTP_STATUS.badRequest)
    expect(
      harness.audit.records.some((record) => record.action === AUDIT_POLICY.exportAction),
    ).toBe(false)
  })

  it('requires recent credential proof and records nothing when it is missing', async () => {
    await expireCredentialProof(harness.services, ownerClient)

    expect(await listStatus(ownerClient)).toBe(HTTP_STATUS.ok)
    const stale = await exportRequest(ownerClient, { format: 'csv' })
    expect(stale.status).toBe(HTTP_STATUS.forbidden)
    expect(await errorCodeOf(stale)).toBe(API_ERROR_CODE.recentAuthenticationRequired)
    expect(
      harness.audit.records.some((record) => record.action === AUDIT_POLICY.exportAction),
    ).toBe(false)

    await ownerClient.signIn(owner)
    expect(await exportStatus(ownerClient, 'csv')).toBe(HTTP_STATUS.ok)
  })
})
