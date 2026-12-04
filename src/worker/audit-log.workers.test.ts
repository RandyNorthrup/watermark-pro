/**
 * Real D1: migration 0026 makes `audit_log` append-only in the database, and
 * the store's keyset paging and action filter behave as the Node tests assume.
 */
import { env } from 'cloudflare:workers'

import { eq, sql } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'

import { AUDIT_POLICY, auditExportDocumentSchema } from '../shared/audit'
import { HTTP_STATUS } from '../shared/constants'
import { createDrizzleAuditStore } from './db/audit-store'
import { auditLog } from './db/schema'
import { createApp } from './index'
import { getServices } from './services'
import { TestClient } from './test-support/client'

const WORKSPACE = 'append-only-workspace'
const AT = new Date(Date.UTC(2026, 11, 4))

describe('audit_log is append-only in D1', () => {
  const { db } = getServices(env)
  const store = createDrizzleAuditStore(db)

  beforeAll(async () => {
    await store.append({
      organizationId: WORKSPACE,
      actorName: 'Original actor',
      action: 'photo.uploaded',
      targetType: 'photo',
      targetId: 'photo-1',
      metadata: { name: 'kept' },
    })
  })

  async function rows() {
    return await db.select().from(auditLog).where(eq(auditLog.organizationId, WORKSPACE))
  }

  it('still accepts inserts through the store and through raw SQL', async () => {
    await env.DB.prepare(
      'INSERT INTO audit_log (id, organization_id, action, target_type, created_at) VALUES (?, ?, ?, ?, ?)',
    )
      .bind('raw-insert', WORKSPACE, 'photo.deleted', 'photo', AT.getTime())
      .run()
    const actions = await rows()
    expect(
      actions.map((row) => row.action).toSorted((left, right) => left.localeCompare(right)),
    ).toEqual(['photo.deleted', 'photo.uploaded'])
  })

  it('refuses UPDATE, whether through drizzle or raw SQL, and leaves the row unchanged', async () => {
    await expect(
      db
        .update(auditLog)
        .set({ actorName: 'Rewritten' })
        .where(eq(auditLog.organizationId, WORKSPACE)),
    ).rejects.toThrow(/append-only/)
    await expect(
      env.DB.prepare('UPDATE audit_log SET created_at = 0 WHERE organization_id = ?')
        .bind(WORKSPACE)
        .run(),
    ).rejects.toThrow(/append-only/)
    const current = await rows()
    expect(current.map((row) => row.actorName)).toContain('Original actor')
    expect(current.map((row) => row.actorName)).not.toContain('Rewritten')
    expect(current.every((row) => row.createdAt.getTime() > 0)).toBe(true)
  })

  it('refuses DELETE of one row and of the whole table', async () => {
    await expect(db.delete(auditLog).where(eq(auditLog.organizationId, WORKSPACE))).rejects.toThrow(
      /append-only/,
    )
    await expect(env.DB.prepare('DELETE FROM audit_log').run()).rejects.toThrow(/append-only/)
    expect(await rows()).toHaveLength(2)
  })

  it('names both triggers so an operator can find them', async () => {
    const triggers = await db.all<{ name: string }>(
      sql`SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'audit_log' ORDER BY name`,
    )
    expect(triggers.map((trigger) => trigger.name)).toEqual([
      'audit_log_no_delete',
      'audit_log_no_update',
    ])
  })
})

describe('audit export in workerd', () => {
  it('streams every row from D1 and records the export', async () => {
    const services = getServices(env)
    if (services.devMailbox === undefined)
      throw new Error('workers tests expect EMAIL_PROVIDER=console')
    const client = new TestClient(createApp(), env)
    await client.signUpAndVerify(services.devMailbox, {
      name: 'Export Owner',
      email: 'export-owner@example.test',
      password: 'an export owner passphrase',
    })
    const organizationId = await client.createOrganization('Export Studio', 'export-studio')
    const response = await client.post(`/api/orgs/${organizationId}/audit/export`, {
      format: 'json',
    })
    expect(response.status).toBe(HTTP_STATUS.ok)
    const document = auditExportDocumentSchema.parse(await response.json())
    // workerd's clock only moves on I/O, so the two rows may share a millisecond.
    expect(
      document.entries
        .map((entry) => entry.action)
        .toSorted((left, right) => left.localeCompare(right)),
    ).toEqual(
      [AUDIT_POLICY.exportAction, 'organization.created'].toSorted((left, right) =>
        left.localeCompare(right),
      ),
    )
    expect(document.organizationId).toBe(organizationId)
  })
})

describe('D1 audit paging', () => {
  const PAGED = 'paged-workspace'
  const { db } = getServices(env)
  const store = createDrizzleAuditStore(db)

  beforeAll(async () => {
    // Five rows share one millisecond, so only the id tie-break orders them.
    const values = ['a', 'b', 'c', 'd', 'e'].map((suffix) => ({
      id: `tie-${suffix}`,
      organizationId: PAGED,
      action: 'workspace_access.added',
      targetType: 'workspace_access',
      createdAt: AT,
    }))
    await db.insert(auditLog).values([
      ...values,
      // `_` is a LIKE wildcard; an unescaped filter would match this row too.
      {
        id: 'decoy',
        organizationId: PAGED,
        action: 'workspaceXaccess.added',
        targetType: 'x',
        createdAt: AT,
      },
      {
        id: 'older',
        organizationId: PAGED,
        action: 'photo.uploaded',
        targetType: 'photo',
        createdAt: new Date(AT.getTime() - 1),
      },
      {
        id: 'elsewhere',
        organizationId: 'other',
        action: 'workspace_access.added',
        targetType: 'x',
        createdAt: AT,
      },
    ])
  })

  it('pages through ties by id without skipping or repeating a row', async () => {
    const seen: string[] = []
    let after: Awaited<ReturnType<typeof store.listForOrganization>>['next'] = null
    do {
      const page = await store.listForOrganization(PAGED, { limit: 2, after: after ?? undefined })
      seen.push(...page.records.map((record) => record.id))
      after = page.next
    } while (after !== null)
    expect(seen).toEqual(['tie-e', 'tie-d', 'tie-c', 'tie-b', 'tie-a', 'decoy', 'older'])
  })

  it('treats the action filter as a literal prefix and applies the time bounds', async () => {
    const filtered = await store.listForOrganization(PAGED, {
      limit: 10,
      action: 'workspace_access.',
    })
    expect(filtered.records.map((record) => record.id)).toEqual([
      'tie-e',
      'tie-d',
      'tie-c',
      'tie-b',
      'tie-a',
    ])
    const bounded = await store.listForOrganization(PAGED, {
      limit: 10,
      from: new Date(AT.getTime() - 1),
      before: AT,
    })
    expect(bounded.records.map((record) => record.id)).toEqual(['older'])
  })
})
