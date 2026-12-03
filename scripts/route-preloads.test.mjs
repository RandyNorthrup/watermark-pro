/** Independent route/resource fixtures prove early hints retain lazy and public boundaries. */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { JSDOM } from 'jsdom'

import { createPreloadPlan, insertAppPreloads, PRELOAD_CONTROLLER } from './lib/route-preloads.ts'

const PREFIX = 'src/client/routes/app/'
const BOOTSTRAP = 'src/client/lib/app-bootstrap.ts'
const SCENE = { src: '/sample-scene.jpg', width: 960, height: 640 }
const SCENE_ROUTES = ['library/new']

function fixture() {
  const manifest = {
    entry: { file: 'assets/entry.js', isEntry: true, imports: ['runtime'] },
    runtime: { file: 'assets/runtime.js' },
    auth: { file: 'assets/auth.js', imports: ['runtime'] },
    common: { file: 'assets/common.js' },
    form: { file: 'assets/form.js' },
    video: { file: 'assets/video.js' },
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
      assert.equal(link.rel, 'modulepreload')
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
  const plan = createPreloadPlan(fixture(), SCENE, SCENE_ROUTES)
  const output = insertAppPreloads(source, plan)
  const dom = new JSDOM(output)
  const { document } = dom.window
  const controller = document.querySelector('script[data-app-preload]')
  const charset = document.querySelector('meta[charset]')
  const stylesheet = document.querySelector('link[rel="stylesheet"]')
  assert.ok(controller)
  assert.ok(charset)
  assert.ok(stylesheet)
  assert.equal(controller.textContent, PRELOAD_CONTROLLER)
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
  const plan = createPreloadPlan(fixture(), SCENE, SCENE_ROUTES)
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
})

test('public, auth, unknown and nonmatching paths get no app resource requests', () => {
  const plan = createPreloadPlan(fixture(), SCENE, SCENE_ROUTES)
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
    () => createPreloadPlan(missing, SCENE, SCENE_ROUTES),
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
    assert.throws(() => createPreloadPlan(unsafe, SCENE, SCENE_ROUTES), /Unsafe preload asset path/)
  }
  const multiple = fixture()
  multiple.other = { file: 'assets/other.js', isEntry: true }
  assert.throws(
    () => createPreloadPlan(multiple, SCENE, SCENE_ROUTES),
    /exactly one application entry/,
  )
  const noDashboard = fixture()
  assert.equal(Reflect.deleteProperty(noDashboard, PREFIX + 'index.tsx?tsr-split=component'), true)
  assert.equal(Reflect.deleteProperty(noDashboard, PREFIX + 'index.tsx?tsr-split=loader'), true)
  assert.throws(
    () => createPreloadPlan(noDashboard, SCENE, SCENE_ROUTES),
    /dashboard preload route is missing/,
  )
})

test('a scene route requests its scene before its code and paints it in the skeleton', async () => {
  const plan = createPreloadPlan(fixture(), SCENE, SCENE_ROUTES)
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
    () => createPreloadPlan(fixture(), SCENE, ['library/old']),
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
      () => createPreloadPlan(fixture(), { ...SCENE, src }, SCENE_ROUTES),
      /Unsafe first-paint scene/,
      src,
    )
  for (const size of [
    { width: 0, height: 640 },
    { width: 960, height: 1.5 },
  ])
    assert.throws(
      () => createPreloadPlan(fixture(), { ...SCENE, ...size }, SCENE_ROUTES),
      /positive pixel size/,
    )
})
