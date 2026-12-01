/** Lazy-import hints skip chunks the entry or the importer already loaded, and nothing else. */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { lazyPreloads, missingDependencies, staticClosures } from './lib/lazy-preloads.ts'

const CHUNKS = [
  { fileName: 'assets/entry.js', imports: ['assets/runtime.js', 'assets/react.js'], isEntry: true },
  { fileName: 'assets/runtime.js', imports: [], isEntry: false },
  { fileName: 'assets/react.js', imports: ['assets/runtime.js'], isEntry: false },
  { fileName: 'assets/route.js', imports: ['assets/react.js', 'assets/form.js'], isEntry: false },
  { fileName: 'assets/form.js', imports: [], isEntry: false },
  { fileName: 'assets/tool.js', imports: ['assets/react.js', 'assets/engine.js'], isEntry: false },
  { fileName: 'assets/engine.js', imports: ['assets/form.js'], isEntry: false },
]
const TOOL_DEPS = [
  'assets/tool.js',
  'assets/runtime.js',
  'assets/react.js',
  'assets/engine.js',
  'assets/form.js',
]

test('closures are transitive and include the chunk itself', () => {
  const closures = staticClosures(CHUNKS)
  assert.deepEqual(
    [...(closures.get('assets/tool.js') ?? [])].toSorted((first, second) =>
      first.localeCompare(second),
    ),
    [
      'assets/engine.js',
      'assets/form.js',
      'assets/react.js',
      'assets/runtime.js',
      'assets/tool.js',
    ],
  )
  assert.throws(
    () => staticClosures([{ fileName: 'assets/a.js', imports: ['assets/gone.js'], isEntry: true }]),
    /missing assets\/gone\.js/,
  )
})

test("a lazy import keeps only files outside the entry's and its importer's closures", () => {
  const closures = staticClosures(CHUNKS)
  const entries = ['assets/entry.js']
  assert.deepEqual(missingDependencies(closures, entries, 'assets/entry.js', TOOL_DEPS), [
    'assets/tool.js',
    'assets/engine.js',
    'assets/form.js',
  ])
  assert.deepEqual(
    missingDependencies(closures, entries, 'assets/route.js', TOOL_DEPS),
    ['assets/tool.js', 'assets/engine.js'],
    'LAZY_PRELOAD_HOST: the importer has executed, so its own static imports are loaded',
  )
  assert.throws(
    () => missingDependencies(closures, entries, 'assets/unknown.js', TOOL_DEPS),
    /host is not a chunk/,
  )
  assert.throws(
    () => missingDependencies(closures, ['assets/unknown.js'], 'assets/route.js', TOOL_DEPS),
    /entry is not a chunk/,
  )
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
      hints.resolveDependencies('assets/tool.js', TOOL_DEPS, {
        hostId: 'assets/entry.js',
        hostType: 'js',
      }),
    /graph was not recorded/,
  )
})
