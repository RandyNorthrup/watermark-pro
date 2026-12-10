import { guidanceClaimResponseSchema } from '../src/shared/guidance'
import { PREVIEW_ORIGIN } from './preview'
import {
  expect,
  expectAccessible,
  latestLinkFor,
  navigateTo,
  nextGuidanceClaim,
  signUpAndVerify,
  test,
} from './support'

/** Wide screens show the full persistent desktop sidebar; phones keep their native-sized sheet. */
test('shows the full desktop sidebar and right-hand editing toolboxes across tools', async ({
  page,
  request,
}, testInfo) => {
  await signUpAndVerify(page, request, {
    name: 'Navigation Owner',
    email: `navigation-${crypto.randomUUID()}@example.test`,
    password: 'synthetic navigation passphrase',
  })
  const sidebar = page.locator('[data-workspace-navigation]')
  const sheetTrigger = page.getByRole('button', { name: 'Menu', exact: true })
  await expect
    .poll(async () => (await sidebar.isVisible()) || (await sheetTrigger.isVisible()))
    .toBe(true)
  const viewport = page.viewportSize()
  if (viewport === null) throw new Error('Navigation layout proof requires a fixed viewport')
  // The shell and its navigation paint before the editor's tool code arrives
  // ("Loading tools", PLAN.md §5.5); wait for the toolbox before measuring.
  await expect(page.locator('[data-toolbox-scroll]')).toBeAttached()
  const columns = await page.evaluate<string>(
    `(() => {
      const toolbox = document.querySelector('[data-toolbox-scroll]');
      const grid = toolbox?.parentElement?.parentElement;
      if (!grid) throw new Error('Image toolbox grid must render');
      return getComputedStyle(grid).gridTemplateColumns;
    })()`,
  )
  if (columns.split(' ').length > 1) {
    const toolbox = await page.locator('[data-toolbox-scroll]').boundingBox()
    const canvas = await page.getByRole('region', { name: 'Canvas', exact: true }).boundingBox()
    if (toolbox === null || canvas === null) throw new Error('Image toolbox and canvas must render')
    expect(toolbox.x).toBeGreaterThanOrEqual(canvas.x + canvas.width)
  }
  await page.screenshot({ path: testInfo.outputPath('right-image-toolbox.png'), fullPage: false })
  if (await sidebar.isVisible()) {
    const bounds = await sidebar.boundingBox()
    const canvas = await page.getByRole('region', { name: 'Canvas', exact: true }).boundingBox()
    if (bounds === null || canvas === null)
      throw new Error('Expected visible sidebar and canvas bounds')
    expect(bounds.width).toBeGreaterThanOrEqual(200)
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(canvas.x)
    const navigation = sidebar.getByRole('navigation', { name: 'Primary', exact: true })
    await expect(navigation.getByRole('link')).toHaveCount(6)
    await expect(navigation.getByRole('link', { name: 'Videos', exact: true })).toBeVisible()
    await expect(
      sidebar.getByRole('button', { name: /Switch workspace|Choose a workspace/ }),
    ).toBeVisible()
    await expectAccessible(page)
    await sidebar.getByRole('button', { name: 'Collapse sidebar', exact: true }).click()
    await expect(sidebar).toBeHidden()
    const expandButton = page.getByRole('button', { name: 'Expand sidebar', exact: true })
    await expect(expandButton).toBeVisible()
    await expandButton.click()
    await expect(sidebar).toBeVisible()
    await navigation.getByRole('link', { name: 'Watermark Library', exact: true }).click()
    await expect(page).toHaveURL(/\/app\/library$/)
    await expect(navigation).toBeVisible()
  } else {
    await sheetTrigger.click()
    const sheet = page.getByRole('dialog', { name: 'Menu', exact: true })
    await expect(sheet.getByRole('link', { name: 'Videos', exact: true })).toBeVisible()
    await expectAccessible(page)
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
  }
  await navigateTo(page, 'Videos')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Videos')
  // The heading paints before the tool's code arrives (PLAN.md §5.5); wait for
  // the workspace itself before measuring its layout.
  await expect(page.locator('.studio-workspace')).toBeVisible()
  await expectAccessible(page)
  const studioColumns = await page.evaluate<string>(
    `(() => {
      const workspace = document.querySelector('.studio-workspace');
      if (!workspace) throw new Error('Video workspace must render');
      return getComputedStyle(workspace).gridTemplateColumns;
    })()`,
  )
  if (studioColumns.split(' ').length > 1) {
    const toolbox = await page.locator('.studio-inspector').boundingBox()
    const viewer = await page.locator('.studio-viewer').boundingBox()
    if (toolbox === null || viewer === null) throw new Error('Video toolbox and viewer must render')
    expect(toolbox.x).toBeGreaterThanOrEqual(viewer.x + viewer.width)
  }
  await page.screenshot({ path: testInfo.outputPath('right-video-toolbox.png'), fullPage: false })
  await navigateTo(page, 'Documents')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Documents')
  await expect(page.locator('[data-toolbox-scroll]')).toBeVisible()
  const documentColumns = await page.evaluate<string>(
    `(() => {
      const toolbox = document.querySelector('[data-toolbox-scroll]');
      const workspace = toolbox?.parentElement?.parentElement;
      if (!workspace) throw new Error('Document toolbox grid must render');
      return getComputedStyle(workspace).gridTemplateColumns;
    })()`,
  )
  if (documentColumns.split(' ').length > 1) {
    const toolbox = await page.locator('[data-toolbox-scroll]').boundingBox()
    const reader = await page
      .locator('[data-toolbox-scroll]')
      .locator('..')
      .locator('..')
      .locator(':scope > :first-child')
      .boundingBox()
    if (toolbox === null || reader === null)
      throw new Error('Document toolbox and reader must render')
    expect(toolbox.x).toBeGreaterThanOrEqual(reader.x + reader.width)
  }
  await expectAccessible(page)
  await page.screenshot({
    path: testInfo.outputPath('right-document-toolbox.png'),
    fullPage: false,
  })
})

test('the tour invitation leaves the phone tab bar uncovered and usable', async ({
  page,
  request,
}) => {
  // A new account's first page offers the tour; the fixtures elsewhere decline
  // it, this one keeps it open and checks it against the bottom navigation.
  const person = {
    name: 'Tour Owner',
    email: `tour-${crypto.randomUUID()}@example.test`,
    password: 'synthetic tour passphrase',
  }
  const signup = await page.request.post('/api/auth/sign-up/email', {
    headers: { origin: PREVIEW_ORIGIN },
    data: { ...person, callbackURL: '/app' },
  })
  expect(signup.status()).toBe(200)
  const verifyPath = await latestLinkFor(request, person.email, '/api/auth/verify-email')
  const claim = nextGuidanceClaim(page)
  await page.goto(verifyPath)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Images')
  const claimResponse = await claim
  expect(guidanceClaimResponseSchema.parse(await claimResponse.json()).claimed).toBe(true)
  const invitation = page.getByRole('dialog', { name: 'Take A Quick Tour?', exact: true })
  await expect(invitation).toBeVisible()
  const tabBar = page.getByRole('navigation', { name: 'Tools' })
  if (!(await tabBar.isVisible())) return
  const card = await invitation.boundingBox()
  const bar = await tabBar.boundingBox()
  if (card === null || bar === null) throw new Error('Invitation and tab bar must render')
  expect(card.y + card.height).toBeLessThanOrEqual(bar.y)
  await tabBar.getByRole('link', { name: 'Watermark Library', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Watermark Library')
})
