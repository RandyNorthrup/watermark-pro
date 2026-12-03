/**
 * Lazy imports preload only chunks that can still be missing.
 *
 * Vite gives every dynamic import the whole static dependency closure of its
 * target, and its runtime helper appends one `<link rel=modulepreload>` per
 * file it has not linked yet. When a lazy import runs, its importing chunk is
 * executing, so some files have certainly loaded: the importer's static
 * closure, whatever every chunk that imports it had loaded, and, for a route
 * component, everything its parent layout had loaded (the router renders a
 * child route only inside its parent, although it fetches both chunks side by
 * side). Linking those files again only costs main-thread time (each
 * append is synchronous DOM and loader work, about 0.4 ms per link on a
 * throttled phone; CI traces showed 30 ms per tool page). This keeps the
 * hints for the files the import can still need. The hints never change what
 * loads, only when, so a wrong guess costs speed, not correctness.
 */
import { existsSync } from 'node:fs'
import path from 'node:path'

import type { Plugin } from 'vite'

type ChunkSets = ReadonlyMap<string, ReadonlySet<string>>

interface ChunkGraph {
  fileName: string
  imports: readonly string[]
  dynamicImports: readonly string[]
  isEntry: boolean
  facadeModuleId: string | null
}

/** The module id of the layout a route component renders inside, or null. */
export type ParentModule = (facadeModuleId: string) => string | null

const ROUTE_COMPONENT_SPLIT = '?tsr-split=component'
const LAYOUT_FILE = 'route.tsx'

/**
 * TanStack file routes: a split route component renders inside the nearest
 * `route.tsx` layout in a folder above it (the root layout lives in the entry).
 */
export function fileRouteLayouts(
  routesDirectory: string,
  isFile: (file: string) => boolean = existsSync,
): ParentModule {
  const root = path.resolve(routesDirectory)
  return (facadeModuleId) => {
    if (!facadeModuleId.endsWith(ROUTE_COMPONENT_SPLIT)) return null
    const file = path.resolve(facadeModuleId.slice(0, -ROUTE_COMPONENT_SPLIT.length))
    if (!file.startsWith(root + path.sep)) return null
    let folder = path.dirname(file)
    if (path.basename(file) === LAYOUT_FILE) folder = path.dirname(folder)
    while (folder.startsWith(root + path.sep)) {
      const layout = path.join(folder, LAYOUT_FILE)
      if (isFile(layout)) return layout + ROUTE_COMPONENT_SPLIT
      folder = path.dirname(folder)
    }
    return null
  }
}

/** Static import closure of every chunk, each including itself. */
export function staticClosures(chunks: readonly ChunkGraph[]): ChunkSets {
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]))
  const closures = new Map<string, Set<string>>()
  function closureOf(fileName: string): Set<string> {
    const known = closures.get(fileName)
    if (known !== undefined) return known
    const closure = new Set<string>([fileName])
    closures.set(fileName, closure)
    const chunk = byName.get(fileName)
    if (chunk === undefined) throw new Error('Lazy preload graph is missing ' + fileName)
    for (const imported of chunk.imports) for (const file of closureOf(imported)) closure.add(file)
    return closure
  }
  for (const chunk of chunks) closureOf(chunk.fileName)
  return closures
}

/** Every chunk an entry reaches through static or dynamic imports. */
function reachableFrom(
  entries: ReadonlySet<string>,
  successors: ReadonlyMap<string, readonly string[]>,
): Set<string> {
  const reachable = new Set(entries)
  const queue = [...entries]
  while (queue.length > 0) {
    const current = queue.pop() ?? ''
    const next = (successors.get(current) ?? []).filter((target) => !reachable.has(target))
    for (const target of next) reachable.add(target)
    queue.push(...next)
  }
  return reachable
}

/** The files every given set holds, or undefined for no sets. */
function intersectAll(sets: readonly ReadonlySet<string>[]): ReadonlySet<string> | undefined {
  let common: ReadonlySet<string> | undefined
  for (const set of sets) common = common === undefined ? set : common.intersection(set)
  return common
}

/**
 * What has certainly loaded while each chunk runs: its static closure, the
 * files every importing chunk had loaded, and its parent layout's files. A
 * greatest fixed point: reachable chunks start from "everything" and only
 * shrink, so cycles converge; a chunk no entry reaches is credited with its
 * own closure only.
 */
export function loadedBefore(
  chunks: readonly ChunkGraph[],
  parentModule: ParentModule = () => null,
): ChunkSets {
  const closures = staticClosures(chunks)
  const names = chunks.map((chunk) => chunk.fileName)
  const entries = new Set(chunks.filter((chunk) => chunk.isEntry).map((chunk) => chunk.fileName))
  if (entries.size === 0) throw new Error('Lazy preload graph has no entry chunk.')
  const byFacade = new Map(
    chunks.flatMap((chunk) =>
      chunk.facadeModuleId === null ? [] : [[chunk.facadeModuleId, chunk.fileName] as const],
    ),
  )
  const parents = new Map<string, string>()
  const predecessors = new Map(names.map((name) => [name, [] as string[]]))
  const successors = new Map<string, string[]>()
  for (const chunk of chunks) {
    const targets = [...chunk.imports, ...chunk.dynamicImports]
    successors.set(chunk.fileName, targets)
    for (const target of targets) {
      const before = predecessors.get(target)
      if (before === undefined) throw new Error('Lazy preload graph is missing ' + target)
      before.push(chunk.fileName)
    }
    const parentId = chunk.facadeModuleId === null ? null : parentModule(chunk.facadeModuleId)
    if (parentId === null) continue
    const parent = byFacade.get(parentId)
    if (parent === undefined)
      throw new Error('Lazy preload parent layout is not a chunk: ' + parentId)
    parents.set(chunk.fileName, parent)
  }
  const reachable = reachableFrom(entries, successors)
  const everything: ReadonlySet<string> = new Set(names)
  const loaded = new Map<string, ReadonlySet<string>>(
    names.map((name) => [
      name,
      reachable.has(name) && !entries.has(name) ? everything : (closures.get(name) ?? new Set()),
    ]),
  )
  const pending = names.filter((name) => reachable.has(name) && !entries.has(name))
  let isChanged = true
  while (isChanged) {
    isChanged = false
    for (const name of pending) {
      const fromImporters = intersectAll(
        (predecessors.get(name) ?? [])
          .filter((before) => reachable.has(before))
          .map((before) => loaded.get(before) ?? new Set<string>()),
      )
      const parent = parents.get(name)
      const fromParent = parent === undefined ? undefined : loaded.get(parent)
      const next = new Set([
        ...(fromImporters ?? []),
        ...(fromParent ?? []),
        ...(closures.get(name) ?? []),
      ])
      const previous = loaded.get(name) ?? new Set<string>()
      if (next.size === previous.size && next.isSubsetOf(previous)) {
        continue
      }

      loaded.set(name, next)
      isChanged = true
    }
  }
  return loaded
}

/** Drop dependencies that have certainly loaded by the time the importer runs. */
export function missingDependencies(
  loaded: ChunkSets,
  hostId: string,
  deps: readonly string[],
): string[] {
  const host = loaded.get(hostId)
  if (host === undefined) throw new Error('Lazy preload host is not a chunk: ' + hostId)
  return deps.filter((dep) => !host.has(dep))
}

/**
 * The plugin records the client chunk graph before Vite's import analysis
 * (a post plugin) asks `resolveDependencies` for each lazy import's hints.
 */
export function lazyPreloads(parentModule?: ParentModule): {
  plugin: Plugin
  resolveDependencies: (
    filename: string,
    deps: string[],
    context: { hostId: string; hostType: 'html' | 'js' },
  ) => string[]
} {
  let graph: ChunkSets | undefined
  return {
    plugin: {
      name: 'lazy-preload-graph',
      apply: 'build',
      enforce: 'pre',
      applyToEnvironment: (environment) => environment.name === 'client',
      generateBundle(_options, bundle) {
        const chunks: ChunkGraph[] = []
        for (const output of Object.values(bundle))
          if (output.type === 'chunk')
            chunks.push({
              fileName: output.fileName,
              imports: output.imports,
              dynamicImports: output.dynamicImports,
              isEntry: output.isEntry,
              facadeModuleId: output.facadeModuleId,
            })
        graph = loadedBefore(chunks, parentModule)
      },
    },
    resolveDependencies(_filename, deps, { hostId, hostType }) {
      if (hostType === 'html') return deps
      if (graph === undefined) throw new Error('Lazy preload graph was not recorded.')
      return missingDependencies(graph, hostId, deps)
    },
  }
}
