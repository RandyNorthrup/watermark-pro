/** Independent route/resource fixtures prove early hints retain lazy and public boundaries. */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { JSDOM } from 'jsdom'

import {
  createPreloadPlan,
  insertAppPreloads,
  PRELOAD_CONTROLLER,
  toolChunkKeys,
} from './lib/route-preloads.ts'

const PREFIX = 'src/client/routes/app/'
const BOOTSTRAP = 'src/client/lib/app-bootstrap.ts'
const SCENE = { src: '/sample-scene.jpg', width: 960, height: 640 }
const SCENE_ROUTES = ['library/new']
/** The video tool's lazily imported chunk, keyed as the manifest keys it. */
const TOOLS = { video: 'video' }

function fixture() {
  const manifest = {
    entry: { file: 'assets/entry.js', isEntry: true, imports: ['runtime'] },
    _bootMount: { file: 'assets/boot-mount.js', name: 'boot-mount', imports: ['runtime'] },
    runtime: { file: 'assets/runtime.js' },
    auth: { file: 'assets/auth.js', imports: ['runtime'] },
    common: { file: 'assets/common.js' },
    form: { file: 'assets/form.js' },
    video: { file: 'assets/video.js', imports: ['runtime', 'common', 'player', 'auth'] },
    player: { file: 'assets/player.js', imports: ['codec'] },
    codec: { file: 'assets/codec.js' },
    [BOOTSTRAP]: { file: 'assets/bootstrap.js', imports: ['auth'] },
  }
  function route(source, component, loader, imports = []) {
    const componentKey = PREFIX + source + '.tsx?tsr-split=component'
    const loaderKey = PREFIX + source + '.tsx?tsr-split=loader'
    manifest[componentKey] = {
      file: 'assets/' + component + '.js',
      src: componentKey,
      imports,
      dynamicImports: ['video'],
    }
    manifest[loaderKey] = {
      file: 'assets/' + loader + '.js',
      src: loaderKey,
      imports: ['auth'],
    }
  }
  route('route', 'layout', 'layout-loader', ['common'])
  route('index', 'dashboard', 'dashboard-loader', ['common'])
  route('library/new', 'new', 'new-loader', ['form'])
  route('library/$watermarkId', 'edit', 'edit-loader', ['form'])
  return manifest
}

const SKELETON =
  '<div id="wm-skeleton"><div class="wm-sk-main"><div id="heading"></div><div></div><div></div></div></div>'

function documentFor(plan, pathname) {
  return new JSDOM(
    '<!doctype html><html><head><template id="app-route-preloads">' +
      JSON.stringify(plan) +
      '</template><script>' +
      PRELOAD_CONTROLLER +
      '</script></head><body>' +
      SKELETON +
      '</body></html>',
    { url: 'https://lumafoil.example' + pathname, runScripts: 'dangerously' },
  )
}

function linksFor(plan, pathname) {
  const dom = documentFor(plan, pathname)
  return [...dom.window.document.querySelectorAll('link:not([as="image"])')]
    .map((link) => {
      assert.equal(link.rel, 'preload')
      assert.equal(link.getAttribute('as'), 'script')
      assert.equal(link.crossOrigin, '')
      return new URL(link.href).pathname
    })
    .toSorted((first, second) => first.localeCompare(second))
}

test('app hints follow charset metadata and execute before the first blocking stylesheet', () => {
  const source =
    '<!doctype html><html><head><meta charset="UTF-8"><title>App</title>' +
    '<link rel="stylesheet" href="/assets/first.css">' +
    '<link rel="stylesheet" href="/assets/second.css"></head><body></body></html>'
  const plan = createPreloadPlan(fixture(), SCENE, SCENE_ROUTES, TOOLS)
  const output = insertAppPreloads(source, plan, ['/assets/boot-mount.js'])
  const dom = new JSDOM(output)
  const { document } = dom.window
  const controller = document.querySelector('script[data-app-preload]')
  const stagePreload = document.querySelector(
    'link[rel="preload"][as="script"][href="/assets/boot-mount.js"]',
  )
  const charset = document.querySelector('meta[charset]')
  const stylesheet = document.querySelector('link[rel="stylesheet"]')
  assert.ok(controller)
  assert.ok(stagePreload)
  assert.equal(stagePreload.crossOrigin, '')
  assert.ok(charset)
  assert.ok(stylesheet)
  assert.equal(controller.textContent, PRELOAD_CONTROLLER)
  assert.equal(
    charset.compareDocumentPosition(stagePreload),
    dom.window.Node.DOCUMENT_POSITION_FOLLOWING,
  )
  assert.equal(
    stagePreload.compareDocumentPosition(stylesheet),
    dom.window.Node.DOCUMENT_POSITION_FOLLOWING,
  )
  assert.equal(
    charset.compareDocumentPosition(controller),
    dom.window.Node.DOCUMENT_POSITION_FOLLOWING,
  )
  assert.equal(
    controller.compareDocumentPosition(stylesheet),
    dom.window.Node.DOCUMENT_POSITION_FOLLOWING,
    'PRELOAD_ORDER: controller must not wait for the blocking stylesheet',
  )
  assert.deepEqual(
    JSON.parse(document.querySelector('template').content.textContent),
    plan,
    'Placement must preserve the exact validated resource map',
  )
  dom.window.close()
  for (const invalid of [
    '<head><meta charset="UTF-8"></head>',
    '<head><link rel="stylesheet" href="/a.css"><meta charset="UTF-8"></head>',
    '<head></head><body><meta charset="UTF-8"><link rel="stylesheet" href="/a.css"></body>',
  ])
    assert.throws(() => insertAppPreloads(invalid, plan), /charset metadata before a stylesheet/)
})

test('preloads static bootstrap/layout and exact component/loader without executing lazy branches', () => {
  const plan = createPreloadPlan(fixture(), SCENE, SCENE_ROUTES, TOOLS)
  const common = [
    '/assets/auth.js',
    '/assets/bootstrap.js',
    '/assets/common.js',
    '/assets/layout-loader.js',
    '/assets/layout.js',
  ]
  for (const pathname of ['/app', '/app/'])
    assert.deepEqual(
      linksFor(plan, pathname),
      [...common, '/assets/dashboard-loader.js', '/assets/dashboard.js'].toSorted((first, second) =>
        first.localeCompare(second),
      ),
    )
  for (const pathname of ['/app/library/new', '/app/library/new/'])
    assert.deepEqual(
      linksFor(plan, pathname),
      [...common, '/assets/form.js', '/assets/new-loader.js', '/assets/new.js'].toSorted(
        (first, second) => first.localeCompare(second),
      ),
    )
  assert.deepEqual(
    linksFor(plan, '/app/library/a-preset'),
    [...common, '/assets/edit-loader.js', '/assets/edit.js', '/assets/form.js'].toSorted(
      (first, second) => first.localeCompare(second),
    ),
  )
  assert.doesNotMatch(PRELOAD_CONTROLLER, /\b(?:eval|import)\s*\(/)
  assert.equal(linksFor(plan, '/app').includes('/assets/video.js'), false)
  assert.equal(linksFor(plan, '/app').includes('/assets/entry.js'), false)
  assert.equal(linksFor(plan, '/app').includes('/assets/boot-mount.js'), false)
})

test('public, auth, unknown and nonmatching paths get no app resource requests', () => {
  const plan = createPreloadPlan(fixture(), SCENE, SCENE_ROUTES, TOOLS)
  for (const pathname of [
    '/',
    '/login',
    '/signup',
    '/privacy',
    '/terms',
    '/application',
    '/app/no-such-route',
    '/app/library',
    '/app/library/new/extra',
    '/app//',
  ])
    assert.deepEqual(linksFor(plan, pathname), [], pathname)
})

test('missing dependencies, ambiguous entries and unsafe resource paths fail the build plan', () => {
  const missing = fixture()
  delete missing.auth
  assert.throws(
    () => createPreloadPlan(missing, SCENE, SCENE_ROUTES, TOOLS),
    /Missing preload manifest entry: auth/,
  )
  for (const file of [
    'https://outside.example/x.js',
    '../outside.js',
    'assets/../outside.js',
    'assets/</template>.js',
    'assets/a&b.js',
  ]) {
    const unsafe = fixture()
    unsafe.auth.file = file
    assert.throws(
      () => createPreloadPlan(unsafe, SCENE, SCENE_ROUTES, TOOLS),
      /Unsafe preload asset path/,
    )
  }
  const multiple = fixture()
  multiple.other = { file: 'assets/other.js', isEntry: true }
  assert.throws(
    () => createPreloadPlan(multiple, SCENE, SCENE_ROUTES, TOOLS),
    /exactly one application entry/,
  )
  const noDashboard = fixture()
  assert.equal(Reflect.deleteProperty(noDashboard, PREFIX + 'index.tsx?tsr-split=component'), true)
  assert.equal(Reflect.deleteProperty(noDashboard, PREFIX + 'index.tsx?tsr-split=loader'), true)
  assert.throws(
    () => createPreloadPlan(noDashboard, SCENE, SCENE_ROUTES, TOOLS),
    /dashboard preload route is missing/,
  )
})

test('a scene route requests its scene before its code and paints it in the skeleton', async () => {
  const plan = createPreloadPlan(fixture(), SCENE, SCENE_ROUTES, TOOLS)
  const dom = documentFor(plan, '/app/library/new')
  const { document } = dom.window
  const links = [...document.head.querySelectorAll('link')]
  const image = links[0]
  assert.ok(image)
  assert.equal(image.getAttribute('rel'), 'preload')
  assert.equal(image.getAttribute('as'), 'image')
  assert.equal(image.getAttribute('fetchpriority'), 'high')
  assert.equal(image.getAttribute('href'), '/sample-scene.jpg')
  assert.equal(links.filter((link) => link.getAttribute('as') === 'image').length, 1)
  await new Promise((resolve) => {
    dom.window.addEventListener('DOMContentLoaded', resolve)
  })
  const main = document.querySelector('.wm-sk-main')
  assert.ok(main)
  assert.deepEqual(
    [...main.children].map((child) => child.id || child.tagName),
    ['heading', 'IMG'],
    'SKELETON_SCENE: the scene replaces the placeholder blocks below the heading',
  )
  const scene = main.querySelector('img')
  assert.ok(scene)
  assert.equal(scene.getAttribute('src'), '/sample-scene.jpg')
  assert.equal(scene.className, 'wm-sk-scene')
  assert.equal(scene.decoding, 'async')
  assert.equal(scene.alt, '')
  assert.deepEqual([scene.width, scene.height], [960, 640])
  dom.window.close()
  for (const pathname of ['/app', '/app/library/a-preset', '/login']) {
    const other = documentFor(plan, pathname)
    await new Promise((resolve) => {
      other.window.addEventListener('DOMContentLoaded', resolve)
    })
    assert.equal(other.window.document.querySelector('link[as="image"]'), null, pathname)
    assert.equal(
      other.window.document.querySelector('#wm-skeleton')?.querySelector(':scope img'),
      null,
      pathname,
    )
    other.window.close()
  }
})

test('the first-paint scene must name real routes and a safe same-origin image', () => {
  assert.throws(
    () => createPreloadPlan(fixture(), SCENE, ['library/old'], TOOLS),
    /First-paint scene routes name no app route: \^\/app\/library\/old/,
  )
  for (const src of [
    'https://outside.example/a.jpg',
    '//outside.example/a.jpg',
    '/../a.jpg',
    '/a/../b.jpg',
    '/a</template>.jpg',
    '/a.js',
    'a.jpg',
  ])
    assert.throws(
      () => createPreloadPlan(fixture(), { ...SCENE, src }, SCENE_ROUTES, TOOLS),
      /Unsafe first-paint scene/,
      src,
    )
  for (const size of [
    { width: 0, height: 640 },
    { width: 960, height: 1.5 },
  ])
    assert.throws(
      () => createPreloadPlan(fixture(), { ...SCENE, ...size }, SCENE_ROUTES, TOOLS),
      /positive pixel size/,
    )
})

test('a tool lists the files its lazy import needs beyond the boot and shell files', () => {
  const plan = createPreloadPlan(fixture(), SCENE, SCENE_ROUTES, TOOLS)
  assert.deepEqual(plan.tools, {
    video: ['/assets/codec.js', '/assets/player.js', '/assets/video.js'],
  })
  for (const pathname of ['/app', '/app/library/new'])
    for (const file of plan.tools.video)
      assert.equal(linksFor(plan, pathname).includes(file), false)
  assert.throws(
    () => createPreloadPlan(fixture(), SCENE, SCENE_ROUTES, { video: 'no-such-chunk' }),
    /Missing preload manifest entry: no-such-chunk/,
  )
})

test('each tool module must sit in exactly one manifest chunk', () => {
  const manifest = { 'src/a.tsx': { file: 'assets/a.js' }, _shared: { file: 'assets/shared.js' } }
  const chunks = [
    { fileName: 'assets/a.js', moduleIds: ['/root/src/a.tsx'] },
    { fileName: 'assets/shared.js', moduleIds: ['/root/src/b.tsx', '/root/src/c.tsx'] },
  ]
  assert.deepEqual(
    toolChunkKeys({ first: 'src/a.tsx', second: 'src/c.tsx' }, chunks, manifest, '/root'),
    { first: 'src/a.tsx', second: '_shared' },
  )
  assert.throws(
    () => toolChunkKeys({ missing: 'src/d.tsx' }, chunks, manifest, '/root'),
    /Tool module src\/d.tsx must be in exactly one manifest chunk/,
  )
  assert.throws(
    () =>
      toolChunkKeys(
        { twice: 'src/b.tsx' },
        [...chunks, { fileName: 'assets/a.js', moduleIds: ['/root/src/b.tsx'] }],
        manifest,
        '/root',
      ),
    /Tool module src\/b.tsx must be in exactly one manifest chunk/,
  )
  assert.throws(
    () =>
      toolChunkKeys(
        { unlisted: 'src/e.tsx' },
        [{ fileName: 'assets/e.js', moduleIds: ['/root/src/e.tsx'] }],
        manifest,
        '/root',
      ),
    /Tool module src\/e.tsx must be in exactly one manifest chunk/,
  )
})

test('scene routes preload synchronously before first paint; large non-scene routes batch remaining hints', async () => {
  const manifest = fixture()
  const extraCommon = Array.from({ length: 12 }, (_, index) => `dep-common-${String(index)}`)
  const extraRoute = Array.from({ length: 10 }, (_, index) => `dep-route-${String(index)}`)
  for (const key of [...extraCommon, ...extraRoute]) {
    manifest[key] = { file: `assets/${key}.js` }
  }
  manifest[PREFIX + 'route.tsx?tsr-split=component'].imports.push(...extraCommon)
  manifest[PREFIX + 'library/new.tsx?tsr-split=component'].imports.push(...extraRoute)
  manifest[PREFIX + 'library/$watermarkId.tsx?tsr-split=component'].imports.push(...extraRoute)
  const plan = createPreloadPlan(manifest, SCENE, SCENE_ROUTES, TOOLS)

  // Scene routes (paintsScene = 1) emit all script preloads in one pre-FCP <head>
  // fragment so deferred timer batches never collide with scene insertion.
  const sceneDom = documentFor(plan, '/app/library/new')
  const sceneExpected = [...plan.common, ...plan.routes.find(([p]) => p.includes('library/new'))[1]]
  const sceneImmediate = [
    ...sceneDom.window.document.querySelectorAll('link[rel="preload"][as="script"]'),
  ].map((link) => new URL(link.href).pathname)
  assert.equal(sceneImmediate.length, sceneExpected.length)
  assert.deepEqual(
    sceneImmediate.toSorted((a, b) => a.localeCompare(b)),
    sceneExpected.toSorted((a, b) => a.localeCompare(b)),
  )
  sceneDom.window.close()

  // Non-scene routes (paintsScene = 0) emit the entry modules synchronously
  // (6 common + 4 route) and queue remaining hints in small timer batches.
  const dom = documentFor(plan, '/app/library/a-preset')
  const immediate = [
    ...dom.window.document.querySelectorAll('link[rel="preload"][as="script"]'),
  ].map((link) => new URL(link.href).pathname)
  assert.equal(immediate.length, 10)
  assert.ok(immediate.includes('/assets/bootstrap.js'))
  assert.ok(immediate.includes('/assets/edit.js'))
  // Queued timer batches deliver every remaining hint without duplicates.
  const expected = [...plan.common, ...plan.routes.find(([p]) => p.includes('library/[^/]+'))[1]]
  const deadline = Date.now() + 1000
  while (
    dom.window.document.querySelectorAll('link[rel="preload"][as="script"]').length <
      expected.length &&
    Date.now() < deadline
  ) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  const final = [...dom.window.document.querySelectorAll('link[rel="preload"][as="script"]')].map(
    (link) => new URL(link.href).pathname,
  )
  assert.equal(final.length, expected.length)
  assert.deepEqual(
    final.toSorted((a, b) => a.localeCompare(b)),
    expected.toSorted((a, b) => a.localeCompare(b)),
  )
  dom.window.close()
})
