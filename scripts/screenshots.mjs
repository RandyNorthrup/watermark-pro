#!/usr/bin/env node
/**
 * Visual verification record for UI milestones. Captures the public and
 * authenticated screens in light and dark themes from a running preview
 * server (see scripts/lighthouse.mjs for the same session bootstrap) into
 * docs/screenshots/<milestone>/<profile>/.
 *
 *   node scripts/screenshots.mjs <milestone> [desktop|phone|tablet|all]
 *
 * `desktop` is a 1440×900 Chromium window; `phone` is an iPhone 14 and
 * `tablet` an iPad Mini, both in WebKit with touch, so the record shows what
 * Safari users see. `android` uses Pixel 7 Chromium. `all` captures all four.
 * Every profile covers English/Arabic, light/dark, and per-capture axe/reflow checks.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { AxeBuilder } from '@axe-core/playwright'
import { chromium, devices, expect, webkit } from '@playwright/test'

import { GUIDANCE_TOPICS } from '../src/shared/guidance.ts'
import {
  createAuditAccount,
  createAuditReset,
  fixtureJson,
  fixtureLink,
} from './fixtures/audit-accounts.mjs'
import {
  auditLabel,
  AUDIT_SURFACES,
  PUBLIC_SURFACES,
  reserveCapture,
  WORKSPACE_SURFACES,
} from './lib/audit-surfaces.mjs'
import { waitForLink } from './lib/dev-mailbox.mjs'
import { trackPageRequests } from './lib/request-ledger.mjs'
import { ensureTestSiteOwner, TEST_SITE_OWNER } from './lib/test-site-owner.ts'

const BASE_URL = process.env.APP_URL ?? 'http://localhost:5273'
const MILESTONE = process.argv[2] ?? 'm1'
const PROFILE_ARGUMENT = process.argv[3] ?? 'all'
const LOCALES = ['en', 'ar']
const LOCALE_NAMES = { en: 'English', ar: 'العربية' }
const CATALOGUES = Object.fromEntries(
  await Promise.all(
    LOCALES.map(async (locale) => [
      locale,
      JSON.parse(
        await readFile(
          new URL(`../src/client/locales/${locale}/common.json`, import.meta.url),
          'utf8',
        ),
      ),
    ]),
  ),
)
if (!/^[a-z][a-z0-9-]*$/.test(MILESTONE))
  throw new Error('Use a milestone name without path separators.')
const CAPTURES = new Map()
const VISUAL_READY_TIMEOUT_MS = 30_000
const NAVIGATION_QUIET_MS = 500
const MAX_FAILED_REQUEST_DIAGNOSTICS = 50
const MAX_CONSOLE_ERROR_DIAGNOSTICS = 20
/** Playwright refuses a screenshot larger than this many device pixels on either side. */
const MAX_SCREENSHOT_PIXELS = 32_767
const ERROR_CLASS_NAME = /^(?:[A-Z][A-Za-z]{0,40})?(?:Error|Exception)$/u
/** A stack frame's script URL with its line and column. */
const STACK_FRAME_URL = /https?:\/\/[^\s)]+/u
const MAX_DIAGNOSTIC_TEXT_LENGTH = 300
const NAVIGATION_STATE = new WeakMap()
/** The page each profile is currently driving, so a failure can record what that page shows. */
const ACTIVE_PAGES = new Map()
const SAVED_PHOTO_NAME = 'sample-photo-watermarked.png'
const PROFILES = {
  desktop: { browser: chromium, options: { viewport: { width: 1440, height: 900 } } },
  phone: { browser: webkit, options: devices['iPhone 14'] },
  tablet: { browser: webkit, options: devices['iPad Mini'] },
  android: { browser: chromium, options: devices['Pixel 7'] },
}
const PUBLIC_PAGES = PUBLIC_SURFACES.map(({ id, route }) => [id, route])
const AUTHENTICATED_PAGES = WORKSPACE_SURFACES.filter(({ id }) => id !== 'dashboard').map(
  ({ id, route }) => [id, route],
)
const REQUIRED_SURFACES = new Set([
  ...AUDIT_SURFACES.map(({ id }) => id),
  'language-menu',
  'share-dialog',
  'manage-links',
  ...['presets', 'watermark', 'saved', 'crop', 'adjust', 'resize', 'export'].map(
    (tab) => `editor-${tab}`,
  ),
  ...['users', 'organizations', 'audit', 'health', 'clientErrors'].map((tab) => `admin-${tab}`),
])

const profileNames =
  PROFILE_ARGUMENT === 'all' ? Object.keys(PROFILES) : PROFILE_ARGUMENT.split(',')
for (const name of profileNames) {
  if (!Object.hasOwn(PROFILES, name)) {
    throw new Error(`unknown profile ${name}; use desktop, phone, tablet, android or all`)
  }
}

function label(locale, key) {
  return auditLabel(CATALOGUES[locale], key)
}

function diagnosticUrl(value) {
  const url = new URL(value, BASE_URL)
  if (!['http:', 'https:'].includes(url.protocol)) return `${url.protocol}<non-network>`
  const pathname = url.pathname
    .replace(/\/api\/orgs\/[^/]+/u, '/api/orgs/:workspace')
    .replace(/(\/(?:api\/)?share|\/workspace-invitation|\/accept-invitation)\/[^/]+/u, '$1/:token')
    .replace(/(\/api\/me\/workspace-invitations|\/api\/auth\/reset-password)\/[^/]+/u, '$1/:token')
  return `${url.origin}${pathname}`
}

function diagnosticMessage(value) {
  return value.replaceAll(/https?:\/{1,2}[^\s"']+/gu, (url) => diagnosticUrl(url))
}

/** URLs pass through `diagnosticUrl`: no query string, workspace id or bearer token leaves the run. */
function navigationEvidence(state) {
  const now = Date.now()
  const requests = state.requests.snapshot()
  const describe = (request) => ({
    url: request.url,
    method: request.method,
    resourceType: request.resourceType,
    sameOrigin: request.sameOrigin,
    requestCategory: request.requestCategory,
    ownerFrame: request.ownerFrame,
    responseStatus: request.responseStatus,
    pendingForMs: now - Date.parse(request.at),
  })
  return {
    phase: state.phase,
    currentSurfaceId: state.currentSurfaceId,
    nextSurfaceId: state.nextSurfaceId,
    lastCaptureId: state.lastCaptureId,
    quietForMs: now - state.lastActivity,
    pendingRequests: requests.open.map((request) => describe(request)),
    // Loads whose worker the browser already destroyed (`request-ledger.mjs`).
    abandonedWorkerScripts: requests.abandoned.map((request) => describe(request)),
    failedRequests: state.failedRequests.map((request) => ({
      url: request.url,
      method: request.method,
      resourceType: request.resourceType,
      sameOrigin: request.sameOrigin,
      requestCategory: request.requestCategory,
      aborted: request.error?.includes('ERR_ABORTED') === true,
      error: request.error,
      startedAt: request.at,
      failedAt: request.completedAt,
    })),
    lastNavigation: state.navigation,
    consoleErrors: state.consoleErrors,
    // Chromium's own report of each failed page load (`request-ledger.mjs`).
    browserFailures: state.browserFailures,
    // Cross-document navigations the page itself requested, and the offline
    // service worker's own failed requests in this browser context.
    navigationRequests: state.navigationRequests,
    serviceWorkerFailures: state.serviceWorkerFailures,
    browserErrors: state.browserErrors.map((error) => ({
      // A class name such as `NotFoundError` names the failure without its message.
      name: ERROR_CLASS_NAME.test(error.name) ? error.name : 'unknown-error',
      source: error.source,
      phase: error.phase,
      captureId: error.captureId,
    })),
  }
}

/**
 * Writes the evidence beside the captures (uploaded with them) and repeats it in
 * the job log, which is all a failed CI run is guaranteed to keep.
 */
async function recordEvidence(outputDir, filename, evidence) {
  console.error(`Screenshot evidence ${filename}: ${JSON.stringify(evidence)}`)
  await writeFile(path.join(outputDir, filename), JSON.stringify(evidence, null, 2))
}

/** A previous document must finish its requests, including language saves, before hard navigation. */
async function settleBeforeNavigation(page, destination) {
  const state = NAVIGATION_STATE.get(page)
  if (state === undefined) throw new Error('Screenshot navigation tracking is not installed')
  state.phase = 'pre-navigation-settle'
  state.currentSurfaceId =
    WORKSPACE_SURFACES.find((surface) => surface.route === new URL(page.url()).pathname)?.id ??
    'other'
  state.nextSurfaceId =
    WORKSPACE_SURFACES.find((surface) => surface.route === new URL(destination, BASE_URL).pathname)
      ?.id ?? 'other'
  if (page.url() !== 'about:blank') {
    try {
      await expect
        .poll(
          () =>
            state.requests.snapshot().open.length === 0 &&
            Date.now() - state.lastActivity >= NAVIGATION_QUIET_MS,
          { timeout: VISUAL_READY_TIMEOUT_MS },
        )
        .toBe(true)
    } catch (error) {
      await recordEvidence(
        state.outputDir,
        `failed-navigation-${state.colorScheme}.json`,
        navigationEvidence(state),
      )
      throw new Error('Requests did not settle before screenshot navigation', { cause: error })
    }
  }
  state.navigation = {
    at: new Date().toISOString(),
    from: diagnosticUrl(page.url()),
    to: diagnosticUrl(destination),
  }
  const abandoned = state.requests.snapshot().abandoned.length
  if (abandoned > state.reportedAbandoned) {
    // Logged so CI shows how often the worker-load accounting decides a settle.
    console.info(
      `${state.profileName}/${state.colorScheme}: ${String(abandoned)} worker script load(s) ended with their worker before ${state.navigation.to}`,
    )
    state.reportedAbandoned = abandoned
  }
  state.phase = 'surface-actions'
}

async function gotoPage(page, destination, options) {
  await settleBeforeNavigation(page, destination)
  return await page.goto(destination, options)
}

async function reloadPage(page, options) {
  await settleBeforeNavigation(page, page.url())
  return await page.reload(options)
}

async function chooseLocale(page, locale) {
  const current = await page.locator('html').getAttribute('lang')
  if (current !== locale) {
    await page
      .getByRole('button', { name: label(current, 'language.menuLabel'), exact: true })
      .click()
    await page.getByRole('menuitem', { name: LOCALE_NAMES[locale], exact: true }).click()
  }
  await expect(page.locator('html')).toHaveAttribute('lang', locale)
  await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr')
}

/** Returning-user surfaces are separate from the dedicated first-use guide proof. */
async function prepareReturningUser(context) {
  for (const topic of GUIDANCE_TOPICS)
    await fixtureJson(
      await context.post(`${BASE_URL}/api/me/guidance/claim`, {
        headers: { origin: BASE_URL },
        data: { topic },
      }),
    )
}

/**
 * Tool pages paint their heading before the tool's code arrives
 * (`tool-suspense.tsx`); a capture is of the tool, never of its loading view.
 */
async function toolsLoaded(page, locale) {
  await expect(
    page.getByRole('status', { name: label(locale, 'shell.loadingTools'), exact: true }),
  ).toHaveCount(0, { timeout: VISUAL_READY_TIMEOUT_MS })
}

/** The editor's tool panels commit one render after its tabs (`AfterFirstCommit`). */
async function editorReady(page, locale) {
  const selected = page
    .getByRole('tablist', { name: label(locale, 'editor.toolsLabel'), exact: true })
    .getByRole('tab', { selected: true })
  const panel = await selected.getAttribute('aria-controls')
  if (panel === null) throw new Error('The selected editor tool names no panel')
  await page.locator(`[id="${panel}"]`).waitFor()
}

/**
 * Captures the whole page. A page taller than Playwright's screenshot limit (the
 * privacy notice on a 3x phone) is captured in consecutive slices, `<name>.png`,
 * `<name>-part2.png` and so on, so no part of it goes unrecorded. Returns the
 * number of files written.
 */
async function captureFullPage(page, file) {
  const { height, width, scale } = await page.evaluate(
    '({ height: document.documentElement.scrollHeight, width: document.documentElement.scrollWidth, scale: devicePixelRatio })',
  )
  const sliceHeight = Math.floor(MAX_SCREENSHOT_PIXELS / scale)
  if (height <= sliceHeight) {
    await page.screenshot({ path: file, fullPage: true })
    return 1
  }
  const base = file.replace(/\.png$/u, '')
  let parts = 0
  for (let top = 0; top < height; top += sliceHeight) {
    parts += 1
    await page.screenshot({
      path: parts === 1 ? file : `${base}-part${String(parts)}.png`,
      fullPage: true,
      clip: { x: 0, y: top, width, height: Math.min(sliceHeight, height - top) },
    })
  }
  return parts
}

async function imagesReady(page) {
  await page.evaluate("for (const image of document.images) image.loading = 'eager'")
  await page.waitForFunction(
    () =>
      globalThis.document.fonts.status === 'loaded' &&
      [...globalThis.document.images].every((image) => image.complete && image.naturalWidth > 0),
    undefined,
    { timeout: VISUAL_READY_TIMEOUT_MS },
  )
}

async function captureRecentViews(page, shoot, locale, kind) {
  const surface = kind === 'preset' ? 'library' : 'gallery'
  await gotoPage(page, `${BASE_URL}/app/${surface}`, { waitUntil: 'networkidle' })
  const recent = page.getByRole('region', { name: label(locale, 'recent.heading'), exact: true })
  if (kind === 'preset') {
    await expect(recent.getByRole('link', { name: 'Studio signature', exact: true })).toBeVisible()
  } else {
    await expect(recent.getByRole('button', { name: SAVED_PHOTO_NAME, exact: true })).toBeVisible()
  }
  for (const mode of ['thumbnails', 'list', 'details']) {
    const button = recent.getByRole('button', {
      name: label(locale, `recent.views.${mode}`),
      exact: true,
    })
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await shoot(`${surface}-recent-${mode}`)
  }
}

async function captureNormalGlass(page, context, browserType, colorScheme, shoot) {
  if (browserType !== chromium) return
  const session = await context.newCDPSession(page)
  try {
    await session.send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-color-scheme', value: colorScheme },
        { name: 'prefers-reduced-transparency', value: 'no-preference' },
      ],
    })
    await shoot('workspace-normal-glass')
  } finally {
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-color-scheme', value: colorScheme }],
    })
    await session.detach()
  }
}

/** Filters translated links by their route so matching admin/workspace labels stay distinct. */
async function followVisibleDestination(scope, destinationLabel, expectedHref) {
  const destinations = await scope.getByRole('link', { name: destinationLabel, exact: true }).all()
  for (const destination of destinations) {
    const isMatchesDestination =
      expectedHref === undefined || (await destination.getAttribute('href')) === expectedHref
    if (isMatchesDestination && (await destination.isVisible())) {
      await destination.click()
      return true
    }
  }
  return false
}

/** Reaches a destination the way a user of this layout would: radial menu, tab bar, or the menu sheet. */
async function navigateTo(page, destinationLabel, expectedHref) {
  const locale = await page.locator('html').getAttribute('lang')
  if (!LOCALES.includes(locale)) throw new Error('Unsupported navigation locale')
  const access = page.getByRole('dialog', {
    name: label(locale, 'shell.manageAccess'),
    exact: true,
  })
  if (await access.isVisible())
    await access.getByRole('button', { name: label(locale, 'gallery.close'), exact: true }).click()
  if (await followVisibleDestination(page.getByRole('navigation'), destinationLabel, expectedHref))
    return
  const radial = page.getByRole('button', {
    name: label(locale, 'shell.openNavigation'),
    exact: true,
  })
  // Overlays load on first use; each branch waits for what it opened before reading it.
  const menuLabel = label(locale, 'shell.menu')
  if (await radial.isVisible()) {
    await radial.click()
    await page.getByRole('dialog', { name: menuLabel, exact: true }).waitFor()
    if (
      await followVisibleDestination(page.getByRole('navigation'), destinationLabel, expectedHref)
    )
      return
    await page.keyboard.press('Escape')
  }
  // The active navigation is authoritative: translated Admin and workspace
  // labels can coincide, while the account menu targets a different section.
  const menu = page.getByRole('button', { name: menuLabel, exact: true })
  if (await menu.isVisible()) {
    await menu.click()
    const dialog = page.getByRole('dialog', { name: menuLabel, exact: true })
    await dialog.waitFor()
    if (await followVisibleDestination(dialog, destinationLabel, expectedHref)) {
      await expect(dialog).toHaveCount(0)
      return
    }
    await dialog
      .getByRole('button', { name: label(locale, 'shell.closeMenu'), exact: true })
      .click()
    await expect(dialog).toHaveCount(0)
  }
  if (expectedHref !== undefined)
    throw new Error(`No visible navigation destination: ${destinationLabel}`)
  const accountMenu = page.locator('header button[aria-haspopup="menu"]').last()
  await accountMenu.click()
  await page.getByRole('menu').waitFor()
  const accountDestination = page.getByRole('menuitem', {
    name:
      destinationLabel === label(locale, 'shell.nav.members')
        ? label(locale, 'shell.manageAccess')
        : destinationLabel,
    exact: true,
  })
  if ((await accountDestination.count()) > 0) {
    await accountDestination.click()
    return
  }
  await page.keyboard.press('Escape')
  throw new Error(`No visible navigation destination: ${destinationLabel}`)
}

async function createCapture(page, outputDir, profileName, colorScheme) {
  page.context().setDefaultTimeout(VISUAL_READY_TIMEOUT_MS)
  page.context().setDefaultNavigationTimeout(VISUAL_READY_TIMEOUT_MS)
  const browserErrors = []
  const state = {
    outputDir,
    profileName,
    colorScheme,
    browserErrors,
    reportedAbandoned: 0,
    phase: 'capture-setup',
    currentSurfaceId: 'other',
    nextSurfaceId: 'other',
    lastCaptureId: null,
    requests: null,
    failedRequests: [],
    consoleErrors: [],
    browserFailures: [],
    navigationRequests: [],
    serviceWorkerFailures: [],
    lastActivity: Date.now(),
    navigation: null,
  }
  state.requests = await trackPageRequests(page, {
    describe: (request) => {
      let ownerFrame = 'unavailable'
      try {
        ownerFrame = request.frame() === page.mainFrame() ? 'main' : 'child'
      } catch {
        // Requests owned outside a frame remain explicit, not a settled success.
      }
      const pathname = new URL(request.url()).pathname
      return {
        at: new Date().toISOString(),
        url: diagnosticUrl(request.url()),
        method: request.method(),
        resourceType: request.resourceType(),
        requestCategory: /\/assets\/worker-[^/]+\.js$/.test(pathname) ? 'worker-script' : 'other',
        ownerFrame,
        responseStatus: null,
        sameOrigin: new URL(request.url()).origin === new URL(BASE_URL).origin,
      }
    },
    onActivity: () => {
      state.lastActivity = Date.now()
    },
    onNavigationRequested: ({ reason, url, disposition }) => {
      const request = {
        at: new Date().toISOString(),
        reason,
        disposition,
        url: diagnosticUrl(url),
      }
      state.navigationRequests.push(request)
      if (state.navigationRequests.length > MAX_FAILED_REQUEST_DIAGNOSTICS)
        state.navigationRequests.shift()
      // In the job log, so a recovery reload is visible even when the profile passes.
      console.info(
        `${profileName}/${colorScheme}: the page requested a ${reason} navigation to ${request.url}`,
      )
    },
    onBrowserFailure: (failure) => {
      state.browserFailures.push({
        ...failure,
        at: new Date().toISOString(),
        url: diagnosticUrl(failure.url),
      })
      if (state.browserFailures.length > MAX_FAILED_REQUEST_DIAGNOSTICS)
        state.browserFailures.shift()
    },
    onFailed: (request, entry) => {
      state.failedRequests.push({
        ...entry,
        completedAt: new Date().toISOString(),
        error: diagnosticMessage(request.failure()?.errorText ?? 'Unknown request failure'),
      })
      if (state.failedRequests.length > MAX_FAILED_REQUEST_DIAGNOSTICS) state.failedRequests.shift()
    },
  })
  NAVIGATION_STATE.set(page, state)
  ACTIVE_PAGES.set(profileName, page)
  page.on('response', (response) => {
    const entry = state.requests.entry(response.request())
    if (entry !== undefined) entry.responseStatus = response.status()
  })
  page.context().on('requestfailed', (request) => {
    if (request.serviceWorker() === null) return
    state.serviceWorkerFailures.push({
      at: new Date().toISOString(),
      url: diagnosticUrl(request.url()),
      error: diagnosticMessage(request.failure()?.errorText ?? 'Unknown request failure'),
    })
    if (state.serviceWorkerFailures.length > MAX_FAILED_REQUEST_DIAGNOSTICS)
      state.serviceWorkerFailures.shift()
  })
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    // "Failed to load resource" names its URL only in the message location.
    const { url } = message.location()
    state.consoleErrors.push({
      at: new Date().toISOString(),
      text: diagnosticMessage(message.text()).slice(0, MAX_DIAGNOSTIC_TEXT_LENGTH),
      source: url === '' ? null : diagnosticUrl(url),
    })
    if (state.consoleErrors.length > MAX_CONSOLE_ERROR_DIAGNOSTICS) state.consoleErrors.shift()
  })
  page.on('pageerror', (error) => {
    // The first frame's script names the module that threw; it is redacted like any URL.
    const frame = STACK_FRAME_URL.exec(error.stack ?? '')?.[0]
    browserErrors.push({
      at: new Date().toISOString(),
      name: error.name,
      source: frame === undefined ? null : diagnosticMessage(frame),
      phase: state.phase,
      captureId: state.lastCaptureId,
    })
  })
  return async (name, { isFullPage = true, locale: expectedLocale } = {}) => {
    state.phase = 'capture-readiness'
    state.lastCaptureId = name
    const locale = await page.locator('html').getAttribute('lang')
    if (!LOCALES.includes(locale)) throw new Error('Unsupported screenshot locale')
    await toolsLoaded(page, locale)
    await imagesReady(page)
    if (browserErrors.length > 0) {
      await recordEvidence(
        outputDir,
        `failed-${name}-${colorScheme}.json`,
        navigationEvidence(state),
      )
      throw new Error(`Browser error on screenshot surface ${name}`)
    }
    const result = await new AxeBuilder({ page }).analyze()
    if (result.violations.length > 0)
      throw new Error(
        `Accessibility failure on ${name}: ${result.violations.map((item) => item.id).join(', ')}`,
      )
    const overflow = await page.evaluate(
      'document.documentElement.scrollWidth - document.documentElement.clientWidth',
    )
    if (overflow > 0) {
      await captureFullPage(page, path.join(outputDir, `failed-${name}-${colorScheme}.png`))
      throw new Error(`Document overflows horizontally on ${name}`)
    }
    if (expectedLocale !== undefined)
      await expect(page.locator('html')).toHaveAttribute('lang', expectedLocale)
    const filename = `${name}-${locale}-${colorScheme}.png`
    const captureKey = `${profileName}/${filename}`
    const record = {
      profile: profileName,
      locale,
      theme: colorScheme,
      surface: name,
      file: captureKey,
      parts: 1,
      reducedTransparency: await page.evaluate(
        "matchMedia('(prefers-reduced-transparency: reduce)').matches",
      ),
    }
    reserveCapture(CAPTURES, captureKey, record)
    if (isFullPage) record.parts = await captureFullPage(page, path.join(outputDir, filename))
    else await page.screenshot({ path: path.join(outputDir, filename) })
    state.phase = 'surface-actions'
  }
}

async function expectSeededSurface(page, locale, name) {
  switch (name) {
    case 'library': {
      await page
        .getByRole('region', { name: label(locale, 'library.heading'), exact: true })
        .getByRole('link', { name: 'Studio signature', exact: true })
        .waitFor()
      break
    }
    case 'gallery': {
      await page
        .getByRole('button', {
          name: label(locale, 'gallery.openPhoto').replace('{{name}}', () => SAVED_PHOTO_NAME),
          exact: true,
        })
        .waitFor()
      break
    }
  }
}

async function captureProfile(profileName) {
  const { browser: browserType, options } = PROFILES[profileName]
  const outputDir = path.join('docs', 'screenshots', MILESTONE, profileName)
  await mkdir(outputDir, { recursive: true })
  const browser = await browserType.launch()
  try {
    for (const colorScheme of ['light', 'dark']) {
      let context = await browser.newContext({ ...options, colorScheme, baseURL: BASE_URL })
      let page = await context.newPage()
      const responseFailures = []
      page.on('response', (response) => {
        if (response.status() >= 400) responseFailures.push(response.status())
      })
      let shoot = await createCapture(page, outputDir, profileName, colorScheme)
      await gotoPage(page, `${BASE_URL}/login`, { waitUntil: 'networkidle' })

      const runId = `${Date.now().toString(36)}-${profileName}-${colorScheme}`
      const email = `shots-${runId}@example.test`
      const password = 'screenshot session passphrase'
      const signup = await context.request.post(`${BASE_URL}/api/auth/sign-up/email`, {
        headers: { origin: BASE_URL },
        data: {
          name: 'Sam Screenshot',
          email,
          password,
          callbackURL: '/app',
        },
      })
      if (!signup.ok()) throw new Error(`Screenshot fixture signup failed: ${signup.status()}`)
      await gotoPage(page, `${BASE_URL}/check-email?email=${encodeURIComponent(email)}`)
      await page.getByRole('heading', { level: 1, name: 'Check your inbox' }).waitFor()
      await shoot('check-email')
      await chooseLocale(page, 'ar')
      await shoot('check-email')
      await chooseLocale(page, 'en')

      const link = await waitForLink(
        async () => {
          const response = await context.request.get(`${BASE_URL}/api/dev/mailbox`)
          return await response.json()
        },
        email,
        '/api/auth/verify-email',
      )
      await gotoPage(page, link)
      await page.waitForURL('**/app/editor')
      await fixtureJson(
        await context.request.post(`${BASE_URL}/api/auth/sign-in/email`, {
          headers: { origin: BASE_URL },
          data: { email, password },
        }),
      )
      await prepareReturningUser(context.request)
      await reloadPage(page, { waitUntil: 'networkidle' })
      await page.getByRole('heading', { level: 1, name: 'Images' }).waitFor()
      for (const locale of LOCALES) {
        await chooseLocale(page, locale)
        await editorReady(page, locale)
        await shoot('private-editor-empty', { locale })
      }
      await chooseLocale(page, 'en')
      // Unique per run: the local database keeps earlier runs' organizations.
      const organizationName = `Screenshot Studio ${runId}`
      await gotoPage(page, `${BASE_URL}/app/organizations/new`)
      await page.getByLabel('Name').fill(organizationName)
      await page.getByRole('button', { name: 'Create workspace' }).click()
      await page.waitForURL('**/app/editor')

      await navigateTo(page, 'Members')
      await page.getByRole('dialog', { name: 'Manage Access' }).waitFor()
      await page
        .getByLabel(label('en', 'workspaceAccess.addPeople'), { exact: true })
        .fill('teammate@example.test')
      await page
        .getByRole('button', { name: label('en', 'workspaceAccess.send'), exact: true })
        .click()
      await page.getByText(label('en', 'workspaceAccess.sent'), { exact: true }).waitFor()
      await page
        .getByRole('button', { name: label('en', 'workspaceAccess.createLink'), exact: true })
        .click()
      const workspaceInvitationUrl = await page
        .getByRole('textbox', { name: label('en', 'workspaceAccess.inviteLink'), exact: true })
        .inputValue()
      const inviteEmail = `invited-${runId}@example.test`
      await gotoPage(page, `${BASE_URL}/app/invitations`, { waitUntil: 'networkidle' })
      await page.getByLabel('Email address').fill(inviteEmail)
      await page.getByRole('button', { name: 'Send invitation', exact: true }).click()
      await page.getByText('Invitation sent. It expires in seven days.').waitFor()
      const invitationUrl = await waitForLink(
        async () => {
          const response = await context.request.get(`${BASE_URL}/api/dev/mailbox`)
          return await response.json()
        },
        inviteEmail,
        '/signup?invitation=',
      )

      // A saved preset so the library has content, then the designer with a live preview.
      await gotoPage(page, `${BASE_URL}/app/library/new`)
      await page.getByLabel('Watermark name').fill('Studio signature')
      await page.getByRole('textbox', { name: 'Text' }).fill(`© ${organizationName}`)
      const fontPicker = page.getByRole('combobox', { name: 'Font', exact: true })
      await fontPicker.click()
      const fontSearch = page.getByRole('searchbox', { name: 'Search fonts', exact: true })
      await fontSearch.fill('Playfair Display Variable')
      await page.getByRole('option', { name: 'Playfair Display Variable', exact: true }).click()
      await fontSearch.waitFor({ state: 'hidden' })
      await page.getByRole('img', { name: 'Watermark preview on the subject photo' }).waitFor()
      await page.waitForLoadState('networkidle')
      for (const locale of LOCALES) {
        await chooseLocale(page, locale)
        await shoot('designer-new', { locale })
      }
      await chooseLocale(page, 'en')
      await page.getByRole('button', { name: 'Save watermark' }).click()
      const savedPresetLink = page
        .getByRole('region', { name: label('en', 'library.heading'), exact: true })
        .getByRole('link', { name: 'Studio signature', exact: true })
      await savedPresetLink.waitFor()
      const presetPath = await savedPresetLink.getAttribute('href')
      if (presetPath === null) throw new Error('Saved preset link is missing')

      // The editor with the preset loaded, then with the crop tool open.
      await page.getByRole('link', { name: 'Open Studio signature in the editor' }).click()
      await page.getByRole('group', { name: /Watermark position/ }).waitFor()
      const editorUrl = page.url()
      await page.waitForLoadState('networkidle')
      await shoot('editor')
      // A saved photo so the gallery has content.
      await page.getByRole('button', { name: 'Save Image' }).click()
      await page.getByRole('combobox', { name: 'Format', exact: true }).click()
      await page.getByRole('option', { name: 'PNG', exact: true }).click()
      await page.getByRole('button', { name: 'Save To Watermarked Images' }).click()
      await page.getByText(/Saved .* to Watermarked Images\./).waitFor()
      await page.getByRole('tab', { name: 'Crop' }).click()
      const preview = page.getByRole('img', { name: /^Photo with/ })
      const beforeCrop = await preview.getAttribute('src')
      await page.getByRole('button', { name: '4:3' }).click()
      await page.getByRole('group', { name: /Crop area/ }).waitFor()
      if (beforeCrop === null) throw new Error('The crop preview has no source')
      await expect(preview).not.toHaveAttribute('src', beforeCrop)
      await shoot('editor-crop-applied')

      // The Adjust tab: filters and colour sliders.
      await page.getByRole('tab', { name: 'Adjust' }).click()
      const beforeFilter = await preview.getAttribute('src')
      await page.getByRole('radio', { name: 'Vivid' }).click()
      await page.getByText('Filter: Vivid').waitFor()
      if (beforeFilter === null) throw new Error('The adjustment preview has no source')
      await expect(preview).not.toHaveAttribute('src', beforeFilter)
      await shoot('editor-adjust-applied')

      // Publish the saved photo and capture the link dialog and the visitor's page.
      await gotoPage(page, `${BASE_URL}/app/gallery`, { waitUntil: 'networkidle' })
      await page
        .getByRole('checkbox', { name: /^Select / })
        .first()
        .check()
      await page.getByRole('button', { name: 'Share 1' }).click()
      await page.getByRole('dialog').getByLabel('Title', { exact: true }).fill('Client preview')
      await page.getByRole('dialog').getByRole('button', { name: 'Create link' }).click()
      const shareUrl = await page
        .getByRole('dialog')
        .getByLabel('Link', { exact: true })
        .inputValue()
      await shoot('share-dialog-created')
      await page.keyboard.press('Escape')

      for (const locale of LOCALES) {
        await chooseLocale(page, locale)
        for (const [name, pathname] of AUTHENTICATED_PAGES) {
          responseFailures.length = 0
          await gotoPage(page, `${BASE_URL}${pathname}`, { waitUntil: 'networkidle' })
          try {
            await page.getByRole('heading', { level: 1 }).waitFor()
            if (responseFailures.length > 0)
              throw new Error('An authenticated surface request failed.')
            await expectSeededSurface(page, locale, name)
          } catch (error) {
            await captureFullPage(
              page,
              path.join(outputDir, `failed-${name}-${locale}-${colorScheme}.png`),
            )
            throw new Error(
              `Screenshot surface ${name}/${locale}/${colorScheme} did not load; HTTP statuses: ${responseFailures.join(',')}`,
              { cause: error },
            )
          }
          await shoot(name)
        }
        await captureRecentViews(page, shoot, locale, 'preset')
        await captureRecentViews(page, shoot, locale, 'photo')
        await captureNormalGlass(page, context, browserType, colorScheme, shoot)
        await gotoPage(page, new URL(presetPath, BASE_URL).href, { waitUntil: 'networkidle' })
        await shoot('designer-edit')
        await gotoPage(page, editorUrl, { waitUntil: 'networkidle' })
        for (const tab of ['presets', 'watermark', 'saved', 'crop', 'adjust', 'resize']) {
          await page
            .getByRole('tab', { name: label(locale, `editor.tabs.${tab}`), exact: true })
            .click()
          await shoot(`editor-${tab}`)
        }
        await page
          .getByRole('button', { name: label(locale, 'editor.exportImage'), exact: true })
          .click()
        await shoot('editor-export', { locale })
        const menu = page.getByRole('button', { name: label(locale, 'shell.menu'), exact: true })
        if (await menu.isVisible()) {
          await menu.click()
          await page
            .getByRole('dialog', { name: label(locale, 'shell.menu'), exact: true })
            .evaluate(async (element) => {
              await Promise.all(element.getAnimations().map((animation) => animation.finished))
            })
          await shoot('menu', { isFullPage: false })
          await page
            .getByRole('button', { name: label(locale, 'shell.closeMenu'), exact: true })
            .click()
        }
        await page
          .getByRole('button', { name: label(locale, 'language.menuLabel'), exact: true })
          .click()
        await page.getByRole('menuitem', { name: LOCALE_NAMES[locale], exact: true }).waitFor()
        await shoot('language-menu', { isFullPage: false })
        await page.keyboard.press('Escape')
        await gotoPage(page, `${BASE_URL}/app/gallery`, { waitUntil: 'networkidle' })
        await page.getByRole('checkbox').first().check()
        await page
          .getByRole('button', { name: `${label(locale, 'gallery.share')} 1`, exact: true })
          .click()
        await page
          .getByRole('dialog')
          .getByLabel(label(locale, 'gallery.title'), { exact: true })
          .fill('Client preview')
        await shoot('share-dialog', { locale })
        await page.keyboard.press('Escape')
        await page
          .getByRole('button', { name: label(locale, 'shares.heading'), exact: true })
          .click()
        const links = page.getByRole('dialog', {
          name: label(locale, 'shares.heading'),
          exact: true,
        })
        await links.getByText('Client preview', { exact: true }).waitFor()
        await shoot('manage-links', { locale })
        await links
          .getByRole('button', { name: label(locale, 'gallery.close'), exact: true })
          .click()
      }
      await chooseLocale(page, 'en')
      const resetPath = await createAuditReset(context.request, BASE_URL, email)

      // The invitation remains pending; capture with its matching verified recipient.
      const recipient = await createAuditAccount(BASE_URL, 'Alex Audit')
      try {
        const organization = await fixtureJson(
          await context.request.get('/api/auth/organization/get-full-organization'),
        )
        await fixtureJson(
          await context.request.post('/api/auth/organization/invite-member', {
            headers: { origin: BASE_URL },
            data: {
              organizationId: organization.id,
              email: recipient.person.email,
              role: 'editor',
            },
          }),
        )
        const acceptPath = await fixtureLink(
          recipient.context,
          BASE_URL,
          recipient.person.email,
          '/accept-invitation/',
        )
        const recipientContext = await browser.newContext({
          ...options,
          colorScheme,
          storageState: await recipient.context.storageState(),
        })
        try {
          const recipientPage = await recipientContext.newPage()
          const shootRecipient = await createCapture(
            recipientPage,
            outputDir,
            profileName,
            colorScheme,
          )
          await gotoPage(recipientPage, `${BASE_URL}${acceptPath}`, { waitUntil: 'networkidle' })
          for (const locale of LOCALES) {
            await chooseLocale(recipientPage, locale)
            await expect(recipientPage.getByRole('heading', { level: 1 })).toHaveText(
              label(locale, 'auth.acceptInvitation.title').replace(
                '{{organizationName}}',
                () => organizationName,
              ),
            )
            await shootRecipient('accept-invitation', { locale })
          }
          await gotoPage(recipientPage, workspaceInvitationUrl, { waitUntil: 'networkidle' })
          for (const locale of LOCALES) {
            await chooseLocale(recipientPage, locale)
            await expect(recipientPage.getByRole('heading', { level: 1 })).toHaveText(
              label(locale, 'workspaceAccess.joinTitle').replace(
                '{{name}}',
                () => organizationName,
              ),
            )
            await shootRecipient('workspace-invitation', { locale })
          }
        } finally {
          await recipientContext.close()
        }
      } finally {
        await recipient.context.dispose()
      }

      // Each capture uses a separate session for the one synthetic site owner.
      await ensureTestSiteOwner(BASE_URL)
      // A fresh browser context cannot carry the previous account's offline
      // identity header into this owner's session. Cookie-only replacement
      // intentionally fails that application privacy boundary.
      await context.close()
      context = await browser.newContext({ ...options, colorScheme, baseURL: BASE_URL })
      page = await context.newPage()
      shoot = await createCapture(page, outputDir, profileName, colorScheme)
      const signedIn = await context.request.post(`${BASE_URL}/api/auth/sign-in/email`, {
        data: TEST_SITE_OWNER,
        headers: { origin: BASE_URL },
      })
      if (!signedIn.ok())
        throw new Error(`Screenshot administrator sign-in failed: ${signedIn.status()}`)
      await prepareReturningUser(context.request)
      for (const locale of LOCALES) {
        await gotoPage(page, `${BASE_URL}/app`, { waitUntil: 'networkidle' })
        await chooseLocale(page, locale)
        await page
          .getByRole('heading', {
            level: 1,
            name: label(locale, 'dashboard.overviewHeading'),
            exact: true,
          })
          .waitFor()
        await shoot('dashboard', { locale })
      }
      await chooseLocale(page, 'en')
      await gotoPage(page, `${BASE_URL}/app/admin?section=users`, { waitUntil: 'networkidle' })
      await page.getByRole('heading', { level: 1, name: 'Administration' }).waitFor()
      await page.getByText(/\d+ users?[,.]/).waitFor()
      await navigateTo(page, 'Workspaces', '/app/admin?section=organizations')
      // The local database keeps every earlier run's organizations and audit
      // entries; these tables run to thousands of pixels, so only the viewport.
      await page.getByRole('table', { name: /Workspaces/ }).waitFor()
      await navigateTo(page, 'Audit trail', '/app/admin?section=audit')
      await page.getByRole('table', { name: /Audit entries/ }).waitFor()
      const adminSections = [
        ['users', 'users'],
        ['organizations', 'organizations'],
        ['audit', 'audit'],
        ['health', 'health'],
        ['clientErrors', 'client-errors'],
      ]
      for (const locale of LOCALES) {
        await chooseLocale(page, locale)
        for (const [labelKey, section] of adminSections) {
          const sectionLabel = label(locale, `admin.tabs.${labelKey}`)
          await navigateTo(page, sectionLabel, `/app/admin?section=${section}`)
          await expect(page).toHaveURL((url) => url.searchParams.get('section') === section)
          await page.getByRole('heading', { level: 2, name: sectionLabel, exact: true }).waitFor()
          await shoot(`admin-${labelKey}`, { isFullPage: false })
        }
      }
      await chooseLocale(page, 'en')

      await context.close()

      const visitorContext = await browser.newContext({ ...options, colorScheme })
      const visitor = await visitorContext.newPage()
      const shootVisitor = await createCapture(visitor, outputDir, profileName, colorScheme)
      for (const locale of LOCALES) {
        await gotoPage(visitor, `${BASE_URL}/login`, { waitUntil: 'networkidle' })
        await chooseLocale(visitor, locale)
        for (const [name, pathname] of [
          ...PUBLIC_PAGES,
          [
            'signup-valid-invitation',
            new URL(invitationUrl).pathname + new URL(invitationUrl).search,
          ],
          ['share-public', new URL(shareUrl).pathname + new URL(shareUrl).search],
          ['reset-password-valid', resetPath],
          ['reset-password-invalid', '/reset-password'],
        ]) {
          const route = locale === 'ar' && pathname === '/' ? '/ar' : pathname
          await gotoPage(visitor, `${BASE_URL}${route}`, { waitUntil: 'networkidle' })
          if (name === 'reset-password-valid')
            await visitor
              .getByLabel(label(locale, 'auth.resetPassword.newPasswordLabel'), { exact: true })
              .waitFor()
          else if (name === 'reset-password-invalid')
            await visitor
              .getByText(label(locale, 'auth.resetPassword.invalidTitle'), { exact: true })
              .waitFor()
          await shootVisitor(name, { locale })
        }
      }
      await visitorContext.close()
    }
    console.info(`${profileName} screenshots written to ${outputDir}`)
  } catch (error) {
    await recordProfileFailure(profileName, outputDir)
    throw error
  } finally {
    await browser.close()
  }
}

/**
 * Keeps what the failing page shows and which of its requests are open. The
 * original error is always rethrown by the caller; a recording failure is
 * reported beside it rather than replacing it.
 */
async function recordProfileFailure(profileName, outputDir) {
  const page = ACTIVE_PAGES.get(profileName)
  const state = page === undefined ? undefined : NAVIGATION_STATE.get(page)
  if (page === undefined || state === undefined) {
    console.error(`${profileName} failed before any page was tracked; no page evidence exists.`)
    return
  }
  try {
    await recordEvidence(outputDir, `failed-final-${state.colorScheme}.json`, {
      pageUrl: diagnosticUrl(page.url()),
      // The offline service worker serves assets once it controls the page.
      serviceWorker: page.isClosed()
        ? 'page-closed'
        : await page.evaluate(
            "navigator.serviceWorker?.controller ? navigator.serviceWorker.controller.state : 'not-controlling'",
          ),
      ...navigationEvidence(state),
    })
    if (!page.isClosed())
      await captureFullPage(page, path.join(outputDir, `failed-final-${state.colorScheme}.png`))
  } catch (error) {
    console.error(
      `${profileName} failure evidence could not be recorded: ${diagnosticMessage(String(error))}`,
    )
  }
}

await ensureTestSiteOwner(BASE_URL)
// Independent accounts and browser contexts let two device profiles share the
// isolated gate without repeating the same capture work serially.
for (let index = 0; index < profileNames.length; index += 2) {
  const results = await Promise.allSettled(
    profileNames.slice(index, index + 2).map(async (profileName) => {
      try {
        await captureProfile(profileName)
      } catch (error) {
        console.error(
          `${profileName} screenshot profile failed: ${diagnosticMessage(error.message)}`,
        )
        throw error
      }
    }),
  )
  const failures = results.filter((result) => result.status === 'rejected')
  if (failures.length > 0)
    throw new AggregateError(
      failures.map((failure) => failure.reason),
      'Screenshot profiles failed',
    )
}
for (const profile of profileNames) {
  for (const theme of ['light', 'dark']) {
    for (const locale of LOCALES) {
      for (const surface of REQUIRED_SURFACES) {
        if (!CAPTURES.has(`${profile}/${surface}-${locale}-${theme}.png`))
          throw new Error(`Required screenshot missing: ${profile}/${surface}/${locale}/${theme}`)
      }
    }
  }
}
await writeFile(
  path.join('docs', 'screenshots', MILESTONE, 'inventory.json'),
  JSON.stringify(
    { profiles: profileNames, locales: LOCALES, captures: CAPTURES.values().toArray() },
    null,
    2,
  ) + '\n',
)
