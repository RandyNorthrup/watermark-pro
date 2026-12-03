/** Lazy-import hints skip chunks that have certainly loaded when the importer runs, and nothing else. */
import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'

import {
  fileRouteLayouts,
  lazyPreloads,
  loadedBefore,
  missingDependencies,
  staticClosures,
} from './lib/lazy-preloads.ts'

const sorted = (values) =>
  [...(values ?? [])].toSorted((first, second) => first.localeCompare(second))

/**
 * entry ─static→ runtime, react
 * entry ─dynamic→ layout ─dynamic→ tool-host ─dynamic→ tool
 * entry ─dynamic→ other-route ─dynamic→ shared-host
 *          layout ─dynamic→ shared-host
 */
const CHUNKS = [
  {
    fileName: 'entry.js',
    imports: ['runtime.js', 'react.js'],
    dynamicImports: ['layout.js', 'other-route.js'],
    isEntry: true,
  },
  { fileName: 'runtime.js', imports: [], dynamicImports: [], isEntry: false },
  { fileName: 'react.js', imports: ['runtime.js'], dynamicImports: [], isEntry: false },
  {
    fileName: 'layout.js',
    imports: ['react.js', 'api.js'],
    dynamicImports: ['tool-host.js', 'shared-host.js'],
    isEntry: false,
  },
  { fileName: 'api.js', imports: ['schemas.js'], dynamicImports: [], isEntry: false },
  { fileName: 'schemas.js', imports: [], dynamicImports: [], isEntry: false },
  { fileName: 'tool-host.js', imports: ['form.js'], dynamicImports: ['tool.js'], isEntry: false },
  { fileName: 'form.js', imports: [], dynamicImports: [], isEntry: false },
  {
    fileName: 'tool.js',
    imports: ['api.js', 'engine.js', 'form.js'],
    dynamicImports: [],
    isEntry: false,
  },
  { fileName: 'engine.js', imports: [], dynamicImports: [], isEntry: false },
  {
    fileName: 'other-route.js',
    imports: ['form.js'],
    dynamicImports: ['shared-host.js'],
    isEntry: false,
  },
  { fileName: 'shared-host.js', imports: [], dynamicImports: [], isEntry: false },
  { fileName: 'orphan.js', imports: [], dynamicImports: [], isEntry: false },
]
const GRAPH = CHUNKS.map((chunk) => ({ facadeModuleId: null, ...chunk }))
const TOOL_DEPS = [
  'tool.js',
  'runtime.js',
  'react.js',
  'api.js',
  'schemas.js',
  'engine.js',
  'form.js',
]

test('closures are transitive and include the chunk itself', () => {
  assert.deepEqual(sorted(staticClosures(CHUNKS).get('tool.js')), [
    'api.js',
    'engine.js',
    'form.js',
    'schemas.js',
    'tool.js',
  ])
  assert.throws(
    () =>
      staticClosures([
        { fileName: 'a.js', imports: ['gone.js'], dynamicImports: [], isEntry: true },
      ]),
    /missing gone\.js/,
  )
})

test('what has loaded: the intersection over importers, plus the parent layout', () => {
  const loaded = loadedBefore(GRAPH)
  assert.deepEqual(sorted(loaded.get('shared-host.js')), [
    'entry.js',
    'react.js',
    'runtime.js',
    'shared-host.js',
  ])
  assert.deepEqual(sorted(loaded.get('orphan.js')), ['orphan.js'], 'unreachable: nothing assumed')
  // The router fetches page chunks beside their layout, so only the declared
  // parent says the layout has rendered first.
  const pages = [
    ...GRAPH,
    {
      fileName: 'page.js',
      imports: [],
      dynamicImports: [],
      isEntry: false,
      facadeModuleId: '/r/app/page.tsx',
    },
  ]
  pages[0] = { ...pages[0], dynamicImports: [...pages[0].dynamicImports, 'page.js'] }
  pages[3] = { ...pages[3], facadeModuleId: '/r/app/route.tsx' }
  const withLayout = loadedBefore(pages, (id) =>
    id === '/r/app/page.tsx' ? '/r/app/route.tsx' : null,
  )
  assert.ok(withLayout.get('page.js')?.has('schemas.js'), 'the layout closure counts for its page')
  assert.ok(
    !loadedBefore(pages).get('page.js')?.has('schemas.js'),
    'without the parent it does not',
  )
  assert.throws(() => loadedBefore(pages, () => '/r/missing.tsx'), /parent layout is not a chunk/)
  assert.throws(
    () =>
      loadedBefore([
        { fileName: 'a.js', imports: [], dynamicImports: [], isEntry: false, facadeModuleId: null },
      ]),
    /no entry chunk/,
  )
})

test('file routes render inside the nearest route.tsx above them', () => {
  const root = path.resolve('routes')
  const layouts = new Set([path.join(root, 'app', 'route.tsx')])
  const parentOf = fileRouteLayouts(root, (file) => layouts.has(file))
  const split = (file) => path.join(root, ...file.split('/')) + '?tsr-split=component'
  assert.equal(parentOf(split('app/editor.tsx')), split('app/route.tsx'))
  assert.equal(parentOf(split('app/library/index.tsx')), split('app/route.tsx'))
  assert.equal(parentOf(split('app/route.tsx')), null, 'a layout has no layout above it here')
  assert.equal(parentOf(split('login.tsx')), null)
  assert.equal(parentOf(path.join(root, 'app', 'editor.tsx') + '?tsr-split=loader'), null)
})

test('a lazy import keeps only files its importer cannot have loaded', () => {
  const loaded = loadedBefore(GRAPH)
  assert.deepEqual(
    missingDependencies(loaded, 'tool-host.js', TOOL_DEPS),
    ['tool.js', 'engine.js'],
    'the layout dominates the tool host, so its api/schemas closure has loaded',
  )
  assert.deepEqual(
    missingDependencies(loaded, 'shared-host.js', TOOL_DEPS),
    ['tool.js', 'api.js', 'schemas.js', 'engine.js', 'form.js'],
    'reachable without the layout: its closure must still be hinted',
  )
  assert.throws(() => missingDependencies(loaded, 'unknown.js', TOOL_DEPS), /host is not a chunk/)
})

test('HTML hints pass through, and JavaScript hints refuse to guess without a graph', () => {
  const hints = lazyPreloads()
  assert.deepEqual(
    hints.resolveDependencies('index.html', ['assets/a.js'], {
      hostId: 'index.html',
      hostType: 'html',
    }),
    ['assets/a.js'],
  )
  assert.throws(
    () =>
      hints.resolveDependencies('tool.js', TOOL_DEPS, {
        hostId: 'entry.js',
        hostType: 'js',
      }),
    /graph was not recorded/,
  )
})
