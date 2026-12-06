import { createAuditAccount } from '../scripts/fixtures/audit-accounts.mjs'
import en from '../src/client/locales/en/common.json' with { type: 'json' }
import { PREVIEW_ORIGIN } from './preview'
import { expect, expectAccessible, prepareReturningUser, test } from './support'

test('API & Agents page renders MCP setup snippets, serves OpenAPI 3.1, and passes axe', async ({
  page,
}) => {
  const account = await createAuditAccount(PREVIEW_ORIGIN, 'API Access Tester')
  try {
    const state = await account.context.storageState()
    await page.context().addCookies(state.cookies)
  } finally {
    await account.context.dispose()
  }
  await prepareReturningUser(page)

  await page.goto('/app/api-access')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.apiAccess.heading)
  await expect(page.getByText(en.apiAccess.mcpPrivacyNote)).toBeVisible()

  // With the owner-only release switch closed by default, outside users see the closed notice.
  await expect(page.getByText(en.apiAccess.closedNotice)).toBeVisible()
  await expect(page.getByRole('button', { name: en.apiAccess.createAction })).toHaveCount(0)

  // Customizing the allowed directory and switching MCP host tabs updates the snippet live.
  const allowedDirInput = page.getByLabel(en.apiAccess.allowedDirLabel)
  await allowedDirInput.fill('/Users/studio/ClientShoots')
  await page.getByRole('tab', { name: en.apiAccess.hosts['claude-code'] }).click()
  await expect(page.locator('pre code')).toContainText('claude mcp add lumafoil')
  await expect(page.locator('pre code')).toContainText('/Users/studio/ClientShoots')

  await page.getByRole('tab', { name: en.apiAccess.hosts.codex }).click()
  await expect(page.locator('pre code')).toContainText('[mcp_servers.lumafoil]')

  // The OpenAPI 3.1 specification endpoint responds with valid JSON without auth.
  const openApiResponse = await page.request.get('/api/v1/openapi.json')
  expect(openApiResponse.ok()).toBe(true)
  const spec = (await openApiResponse.json()) as {
    openapi?: string
    paths?: Record<string, unknown>
  }
  expect(spec.openapi).toBe('3.1.0')
  expect(spec.paths?.['/workspace']).toBeDefined()

  await expectAccessible(page)
})
