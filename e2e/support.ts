/**
 * Helpers shared by the end-to-end specs: mailbox polling for verification
 * and invitation links, sign-up, and the axe accessibility assertion.
 */
import { deflateSync } from 'node:zlib'

import { AxeBuilder } from '@axe-core/playwright'
import {
  type APIRequestContext,
  type CDPSession,
  type Download,
  expect,
  type Page,
  type Request,
  type Response,
  test as base,
  type TestInfo,
} from '@playwright/test'

import { GUIDANCE_TOPICS, guidanceClaimResponseSchema } from '../src/shared/guidance'
import { shellOrganizationSchema, shellSessionSchema } from '../src/shared/shell-cache'
import { PREVIEW_ORIGIN } from './preview'

export { expect } from '@playwright/test'

/** Save the current sample as PNG through the same online/offline editor action. */
export async function saveSampleImage(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Save Image' }).click()
  await page.getByRole('combobox', { name: 'Format' }).click()
  await page.getByRole('option', { name: 'PNG' }).click()
  await page.getByRole('button', { name: 'Save To Watermarked Images' }).click()
  await expect(
    page.getByText(/Saved sample-photo-watermarked\.png to Watermarked Images\./),
  ).toBeVisible()
}

/**
 * Navigates to `url`, retrying on WebKit's intermittent "Frame load
 * interrupted": on the iPhone/iPad projects the client-side load of a route
 * that resolves immediately (the accept-invitation route runs a session query
 * and an invitation loader) sometimes aborts the document load even when
 * waiting only for the navigation to commit. A re-navigation clears it; a
 * genuine failure still surfaces after the last attempt.
 */
export async function gotoRetrying(page: Page, url: string): Promise<void> {
  const MAX_ATTEMPTS = 3
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      await page.goto(url, { waitUntil: 'commit' })
      return
    } catch (error) {
      if (attempt === MAX_ATTEMPTS) {
        throw error
      }
    }
  }
}

/** Octets of the documentation range each test's address is drawn from. */
const ADDRESS_PREFIX = '203.0.113'
const OCTET_RANGE = 256

/** A stable, distinct client address per test, from a hash of its id. */
function addressFor(testInfo: TestInfo): string {
  let hash = 0
  for (const char of testInfo.testId) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0
  }
  const octet = (hash + testInfo.repeatEachIndex) % OCTET_RANGE
  return `${ADDRESS_PREFIX}.${String(octet)}`
}

/**
 * Every journey gets its own client address, as it would with real users on
 * real devices. The Worker rate-limits credential attempts per address
 * (PLAN.md 5.4); four device projects signing up in parallel from one
 * address would trip that limit, and the limiter itself is proven by
 * `auth-flow.workers.test.ts` against the real binding.
 */
export const test = base.extend({
  context: async ({ context }, provide, testInfo) => {
    await context.setExtraHTTPHeaders({ 'cf-connecting-ip': addressFor(testInfo) })
    await provide(context)
  },
})

export interface Person {
  name: string
  email: string
  password: string
}

interface MailboxMessage {
  to: string
  subject: string
  text: string
}

export async function latestLinkFor(
  request: APIRequestContext,
  to: string,
  fragment: string,
): Promise<string> {
  await expect
    .poll(async () => {
      const response = await request.get('/api/dev/mailbox')
      const { messages } = (await response.json()) as { messages: MailboxMessage[] }
      const match = messages.find((message) => message.to === to && message.text.includes(fragment))
      return match?.text.match(/https?:\/\/\S+/g)?.find((url) => url.includes(fragment)) ?? null
    })
    .not.toBeNull()
  const response = await request.get('/api/dev/mailbox')
  const { messages } = (await response.json()) as { messages: MailboxMessage[] }
  const match = messages.find((message) => message.to === to && message.text.includes(fragment))
  const url = match?.text
    .match(/https?:\/\/\S+/g)
    ?.find((candidate) => candidate.includes(fragment))
  if (url === undefined) {
    throw new Error(`no link with ${fragment} for ${to}`)
  }
  const parsed = new URL(url)
  return `${parsed.pathname}${parsed.search}`
}

const SIDEBAR_SELECTOR = '[data-workspace-navigation]'

/**
 * Follows a primary navigation link. Wide layouts expand a radial menu;
 * phones show the four tools in the tab bar and the rest behind
 * the "Menu" sheet, so the helper opens that when it has to.
 */
export async function navigateTo(page: Page, label: string) {
  const access = page.getByRole('dialog', { name: 'Manage Access' })
  if (await access.isVisible())
    await access.getByRole('button', { name: 'Close', exact: true }).click()
  const sidebar = page.getByRole('navigation', { name: 'Primary', exact: true })
  const adminSidebar = page.getByRole('navigation', {
    name: 'Administration sections',
    exact: true,
  })
  const tabBar = page.getByRole('navigation', { name: 'Tools' })
  // The collapsed button stays mounted; its destinations exist only while open.
  await page.locator(SIDEBAR_SELECTOR).waitFor({ state: 'attached' })
  for (const container of [sidebar, adminSidebar, tabBar]) {
    const link = container.getByRole('link', { name: label, exact: true })
    if (await link.isVisible()) {
      await link.click()
      return
    }
  }
  const radial = page.getByRole('button', { name: 'Open navigation', exact: true })
  if (await radial.isVisible()) {
    await radial.click()
    // Overlays load on first use; wait for the opened rail before reading it.
    await sidebar.or(adminSidebar).waitFor()
    for (const container of [sidebar, adminSidebar]) {
      const target = container.getByRole('link', { name: label, exact: true })
      if (await target.isVisible()) {
        await target.click()
        return
      }
    }
    await page.keyboard.press('Escape')
  }
  const accountMenu = page.getByRole('button', { name: /^Account menu for / })
  await accountMenu.click()
  await page.getByRole('menu').waitFor()
  const accountDestination = page.getByRole('menuitem', {
    name: label === 'Members' ? 'Manage Access' : label,
    exact: true,
  })
  if ((await accountDestination.count()) > 0) {
    await accountDestination.click()
    return
  }
  await page.keyboard.press('Escape')
  const menu = page.getByRole('button', { name: 'Menu', exact: true })
  if (await menu.isVisible()) {
    await menu.click()
    const dialog = page.getByRole('dialog', { name: 'Menu' })
    await dialog.getByRole('link', { name: label, exact: true }).click()
    await expect(dialog).toHaveCount(0)
    return
  }
  // Desktop account routes intentionally replace workspace tools with a
  // contextual rail. Return through the role-appropriate workspace link, then
  // use the fresh workspace rail for the requested tool.
  await radial.click()
  const back = page.getByRole('link', { name: /^(Images|Overview|Account settings)$/ }).first()
  await back.click()
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  const workspaceTarget = page
    .getByRole('navigation', { name: 'Primary', exact: true })
    .getByRole('link', { name: label, exact: true })
  await expect(workspaceTarget).toBeVisible()
  await workspaceTarget.click()
}

/** Asserts a destination is absent from the navigation, opening the phone menu when needed. */
export async function expectNoNavLink(page: Page, label: string) {
  await page.locator(SIDEBAR_SELECTOR).waitFor({ state: 'attached' })
  const radial = page.getByRole('button', { name: 'Open navigation', exact: true })
  const isRadial = await radial.isVisible()
  if (isRadial) {
    await radial.click()
    // Absence is only meaningful once the opened rail has rendered.
    await page
      .getByRole('navigation', { name: 'Primary', exact: true })
      .or(page.getByRole('navigation', { name: 'Administration sections', exact: true }))
      .waitFor()
  }
  const menu = page.getByRole('button', { name: 'Menu', exact: true })
  const isPhoneMenu = await menu.isVisible()
  if (isPhoneMenu) {
    await menu.click()
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
  }
  await expect(page.getByRole('link', { name: label, exact: true })).toHaveCount(0)
  if (isPhoneMenu) {
    await page.getByRole('button', { name: 'Close menu' }).click()
    await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0)
  }
  if (isRadial) await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /^Account menu for / }).click()
  await page.getByRole('menu').waitFor()
  await expect(page.getByRole('menuitem', { name: label, exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
}

/**
 * axe with zero violations, and no sideways scrolling (WCAG 1.4.10 reflow):
 * a page wider than its viewport puts tap targets off-screen on a phone,
 * which is how a long nowrap preset description broke the Android tab bar.
 */
/**
 * Waits for finite CSS animations and transitions to finish. axe measures
 * colours as rendered, so text caught mid fade-in (for example the navigation
 * items, which fade from opacity 0) reads as low contrast although its resting
 * colours pass. Infinite animations (spinners) are left running.
 */
async function settleAnimations(page: Page) {
  // A string, like the other in-page checks here: e2e code has no DOM types.
  await page.evaluate<undefined>(
    'Promise.all(document.getAnimations()' +
      '.filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)' +
      '.map((animation) => animation.finished.catch(() => animation))).then(() => undefined)',
  )
}

export async function expectAccessible(page: Page) {
  await settleAnimations(page)
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
  const overflow = await page.evaluate<number>(
    'document.documentElement.scrollWidth - document.documentElement.clientWidth',
  )
  expect(overflow, 'page must not scroll horizontally').toBeLessThanOrEqual(0)
}

export async function signUpAndVerify(page: Page, request: APIRequestContext, person: Person) {
  // Only the local console-mailbox environment permits fixture bootstrapping.
  // Production admission and the actual invitation UI have dedicated journeys.
  const signup = await page.request.post('/api/auth/sign-up/email', {
    headers: { origin: PREVIEW_ORIGIN },
    data: { ...person, callbackURL: '/app' },
  })
  expect(signup.status()).toBe(200)
  await page.goto(`/check-email?email=${encodeURIComponent(person.email)}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Check your inbox')
  await expectAccessible(page)

  const verifyPath = await latestLinkFor(request, person.email, '/api/auth/verify-email')
  const pageClaims = watchGuidanceClaims(page)
  await page.goto(verifyPath)
  // Every verified account starts in a separate personal workspace.
  await expect(page).toHaveURL(/\/app\/editor\/?$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Images')
  // Verification creates an unproved session. These established-user fixtures
  // explicitly present their password before exercising sensitive features.
  const signedIn = await page.request.post('/api/auth/sign-in/email', {
    headers: { origin: PREVIEW_ORIGIN },
    data: { email: person.email, password: person.password },
  })
  expect(signedIn.status()).toBe(200)
  await prepareReturningUser(page, pageClaims)
}

/** The endpoint through which a page, or a fixture, claims a guidance topic. */
const GUIDANCE_CLAIM_PATH = '/api/me/guidance/claim'

function isGuidanceClaim(request: Request): boolean {
  return request.method() === 'POST' && new URL(request.url()).pathname === GUIDANCE_CLAIM_PATH
}

/**
 * The page's next own guidance claim, for a page certain to make one (a new
 * account's first app page offering its tour).
 */
export function nextGuidanceClaim(page: Page): Promise<Response> {
  return page.waitForResponse((response) => isGuidanceClaim(response.request()))
}

/** The page's own guidance claims, recorded as they are sent; start before navigating. */
export interface GuidanceClaimWatch {
  readonly sent: Request[]
  stop: () => void
}

export function watchGuidanceClaims(page: Page): GuidanceClaimWatch {
  const sent: Request[] = []
  const record = (request: Request) => {
    if (isGuidanceClaim(request)) sent.push(request)
  }
  page.on('request', record)
  return { sent, stop: () => page.off('request', record) }
}

/**
 * Existing feature journeys use experienced users; capture-guidance proves the opt-in tour.
 *
 * `pageClaims` records the open page's own claims of the tour offer. A claim
 * the page sent before these fixture claims finished may have won the offer;
 * then its invitation opens (one background render later) and is declined
 * through the real UI. A claim sent afterwards finds the offer taken, and a
 * page that never claims (its shell still loading) shows nothing. Without a
 * record, only an invitation already on screen is declined.
 */
export async function prepareReturningUser(
  page: Page,
  pageClaims?: GuidanceClaimWatch,
): Promise<void> {
  for (const topic of GUIDANCE_TOPICS) {
    const response = await page.request.post(GUIDANCE_CLAIM_PATH, {
      headers: { origin: PREVIEW_ORIGIN },
      data: { topic },
    })
    expect(response.status()).toBe(200)
  }
  const dismiss = page.getByRole('button', { name: 'No Thanks', exact: true })
  if (pageClaims === undefined) {
    if (await dismiss.isVisible()) await dismiss.click()
    return
  }
  pageClaims.stop()
  for (const request of pageClaims.sent) {
    const response = await request.response()
    if (response === null) continue
    const offer = guidanceClaimResponseSchema.parse(await response.json())
    if (offer.claimed) {
      await dismiss.click()
      await expect(dismiss).toHaveCount(0)
      return
    }
  }
}

async function organizationSwitcher(page: Page) {
  const switcher = page.getByRole('button', { name: /^Workspace: .+\. Switch workspace$/ })
  if (!(await switcher.isVisible())) {
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
  }
  await expect(switcher).toBeVisible()
  return switcher
}

async function closeMobileMenu(page: Page): Promise<void> {
  const close = page.getByRole('button', { name: 'Close menu', exact: true })
  if (!(await close.isVisible())) {
    return
  }

  await close.click()
  await expect(page.getByRole('dialog', { name: 'Menu', exact: true })).toHaveCount(0)
}

/** Verify visible selection against the server session, account and actual membership. */
export async function expectActiveWorkspace(page: Page, person: Person, expectedWorkspace: string) {
  await expect(
    page.getByRole('button', { name: `Account menu for ${person.name}`, exact: true }),
  ).toBeVisible()
  const switcher = await organizationSwitcher(page)
  await expect(switcher).toHaveText(expectedWorkspace)
  await closeMobileMenu(page)
  const sessionResponse = await page.request.get('/api/auth/get-session')
  expect(sessionResponse.status()).toBe(200)
  const session = shellSessionSchema.parse(await sessionResponse.json())
  expect(session.user).toMatchObject({
    name: person.name,
    email: person.email,
    emailVerified: true,
  })
  const organizationResponse = await page.request.get(
    '/api/auth/organization/get-full-organization',
  )
  expect(organizationResponse.status()).toBe(200)
  const organization = shellOrganizationSchema.parse(await organizationResponse.json())
  expect(organization.name).toBe(expectedWorkspace)
  expect(organization.id).toBe(session.session.activeOrganizationId)
  const member = organization.members.find((candidate) => candidate.userId === session.user.id)
  if (member === undefined)
    throw new Error('The signed-in account has no active workspace membership.')
  expect(member).toMatchObject({
    organizationId: organization.id,
    userId: session.user.id,
    user: { id: session.user.id, name: person.name, email: person.email },
  })
  return { session, organization, member }
}

/** Fresh login starts privately; collaboration is selected explicitly through the rendered switcher. */
export async function signIn(
  page: Page,
  person: Person,
  expectedWorkspace: string,
  { expectsSiteOverview = false }: { expectsSiteOverview?: boolean } = {},
) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(person.email)
  await page.getByLabel('Password').fill(person.password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(expectsSiteOverview ? /\/app\/?$/ : /\/app\/editor\/?$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    expectsSiteOverview ? 'Overview' : 'Images',
  )
  const personal = await expectActiveWorkspace(page, person, 'My workspace')
  expect(personal.member.role).toBe('owner')
  await prepareReturningUser(page)
  if (expectedWorkspace === 'My workspace') return
  const switcher = await organizationSwitcher(page)
  await switcher.click()
  await page.getByRole('menuitem', { name: expectedWorkspace, exact: true }).click()
  await expect(switcher).toHaveText(expectedWorkspace)
  await closeMobileMenu(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Images')
  const selected = await expectActiveWorkspace(page, person, expectedWorkspace)
  expect(selected.organization.id).not.toBe(personal.organization.id)
}

/** Sign up, verify, and create an organization; standard users return to the editor. */
export async function createWorkspace(
  page: Page,
  request: APIRequestContext,
  person: Person,
  organizationName: string,
) {
  await signUpAndVerify(page, request, person)
  await gotoRetrying(page, '/app/organizations/new')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('New workspace')
  await page.getByLabel('Name').fill(organizationName)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await expect(page).toHaveURL(/\/app\/editor\/?$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Images')
  const workspace = await expectActiveWorkspace(page, person, organizationName)
  expect(workspace.member.role).toBe('owner')
}

function crc32(bytes: Uint8Array): number {
  let crc = ~0
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xed_b8_83_20 & -(crc & 1))
    }
  }
  return ~crc >>> 0
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const typeBytes = Buffer.from(type, 'ascii')
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])))
  return Buffer.concat([length, typeBytes, data, crc])
}

/**
 * A flat-colour 8-bit RGB PNG assembled in Node, so specs can upload real
 * image bytes that both the Worker's signature sniffing and the browser's
 * decoder accept.
 */
export function pngFixture(width: number, height: number, rgb: [number, number, number]): Buffer {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 2, 0, 0, 0], 8) // bit depth 8, colour type 2 (RGB), no interlace
  const row = Buffer.concat([
    Buffer.from([0]),
    Buffer.from(Array.from({ length: width }, () => rgb).flat()),
  ])
  const raw = Buffer.concat(Array.from({ length: height }, () => row))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', new Uint8Array(0)),
  ])
}

/** Collects a Playwright download into memory. */
/** Opens Save Image, picks a format, and downloads the editor's export. */
export async function downloadEditorExport(
  page: Page,
  format: 'PNG' | 'JPEG' | 'WebP',
): Promise<Download> {
  await page.getByRole('button', { name: 'Save Image' }).click()
  await page.getByRole('combobox', { name: 'Format' }).click()
  await page.getByRole('option', { name: format }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download' }).click()
  return await downloadPromise
}

export async function downloadBytes(download: Download): Promise<Buffer> {
  const stream = await download.createReadStream()
  const chunks: Uint8Array[] = []
  for await (const piece of stream) {
    chunks.push(new Uint8Array(piece as Uint8Array))
  }
  return Buffer.concat(chunks)
}

/** Width and height from a PNG's IHDR chunk. */
export function pngSize(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return { width: view.getUint32(16), height: view.getUint32(20) }
}

/**
 * Chromium's virtual WebAuthn authenticator: a platform authenticator that
 * verifies the user, so passkey ceremonies complete without a person. A
 * Chrome DevTools Protocol feature, so Chromium only.
 */
export async function virtualAuthenticator(
  page: Page,
): Promise<{ session: CDPSession; id: string }> {
  const session = await page.context().newCDPSession(page)
  await session.send('WebAuthn.enable')
  const { authenticatorId } = await session.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
  return { session, id: authenticatorId }
}
