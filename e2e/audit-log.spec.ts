import { randomUUID } from 'node:crypto'

import { createAuditAccount } from '../scripts/fixtures/audit-accounts.mjs'
import en from '../src/client/locales/en/common.json' with { type: 'json' }
import { AUDIT_POLICY, auditExportDocumentSchema } from '../src/shared/audit'
import { AUDIT_PAGE_SIZE } from '../src/shared/constants'
import { PREVIEW_ORIGIN } from './preview'
import { downloadBytes, expect, expectAccessible, prepareReturningUser, test } from './support'

/** More folders than one page holds, so "Load older entries" has something to load. */
const FOLDER_COUNT = AUDIT_PAGE_SIZE + 2

test('an owner pages through, filters and exports the workspace audit log', async ({ page }) => {
  // Fifty-odd fixture writes, two downloads and an accessibility scan.
  test.slow()
  const account = await createAuditAccount(PREVIEW_ORIGIN, 'Audit Log Owner')
  try {
    for (let index = 0; index < FOLDER_COUNT; index += 1) {
      const response = await account.context.post(`/api/orgs/${account.organizationId}/folders`, {
        data: {
          id: randomUUID(),
          kind: 'photo',
          name: `Audit folder ${String(index)}`,
          parentId: null,
        },
      })
      expect(response.ok()).toBe(true)
    }
    const state = await account.context.storageState()
    await page.context().addCookies(state.cookies)
  } finally {
    await account.context.dispose()
  }
  await prepareReturningUser(page)

  await page.goto('/app/audit')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.audit.heading)
  const table = page.getByRole('table')
  await expect(table.getByRole('row')).toHaveCount(AUDIT_PAGE_SIZE + 1)
  await expectAccessible(page)

  await page.getByRole('button', { name: en.audit.loadMore }).click()
  await expect(page.getByRole('button', { name: en.audit.loadMore })).toHaveCount(0)
  const rowCount = await table.getByRole('row').count()
  expect(rowCount).toBeGreaterThan(FOLDER_COUNT)

  await page.getByLabel(en.audit.filterAction).fill('folder.')
  await page.getByRole('button', { name: en.audit.applyFilters }).click()
  await expect(table.getByRole('row')).toHaveCount(AUDIT_PAGE_SIZE + 1)
  await expect(table.getByText('folder.created').first()).toBeVisible()

  const csvDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: en.audit.exportCsv }).click()
  const csv = await csvDownload
  expect(csv.suggestedFilename()).toMatch(/^lumafoil-audit-log-\d{4}-\d{2}-\d{2}\.csv$/)
  const csvBytes = await downloadBytes(csv)
  const csvText = csvBytes.toString('utf8')
  expect(csvText.startsWith('\u{FEFF}"createdAt","id","action"')).toBe(true)
  const csvLines = csvText.trimEnd().split('\r\n')
  // Header plus every folder; the filter leaves out the export's own row.
  expect(csvLines).toHaveLength(FOLDER_COUNT + 1)
  expect(csvLines.slice(1).every((line) => line.includes('"folder.created"'))).toBe(true)

  await page.getByRole('button', { name: en.audit.clearFilters }).click()
  const jsonDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: en.audit.exportJson }).click()
  const json = await jsonDownload
  expect(json.suggestedFilename()).toMatch(/^lumafoil-audit-log-\d{4}-\d{2}-\d{2}\.json$/)
  const jsonBytes = await downloadBytes(json)
  const document = auditExportDocumentSchema.parse(JSON.parse(jsonBytes.toString('utf8')))
  expect(document.filters).toEqual({})
  const actions = document.entries.map((entry) => entry.action)
  expect(actions.filter((action) => action === 'folder.created')).toHaveLength(FOLDER_COUNT)
  // Both exports are recorded; the newest entry is this JSON export itself.
  expect(actions.filter((action) => action === AUDIT_POLICY.exportAction)).toHaveLength(2)
  expect(actions[0]).toBe(AUDIT_POLICY.exportAction)

  await page.reload()
  await expect(table.getByText(AUDIT_POLICY.exportAction).first()).toBeVisible()
  await expectAccessible(page)
})
