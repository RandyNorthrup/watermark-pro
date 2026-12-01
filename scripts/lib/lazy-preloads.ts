/**
 * Lazy imports preload only chunks that can still be missing.
 *
 * Vite gives every dynamic import the whole static dependency closure of its
 * target, and its runtime helper appends one `<link rel=modulepreload>` per
 * file it has not linked yet. When a lazy import runs, the application entry
 * and the importing chunk have already executed, so their static closures are
 * loaded; linking those files again only costs main-thread time (each append
 * is synchronous DOM and loader work, 70–130 ms per tool page in a local
 * mobile trace). This keeps the hints for the files the import can still need.
 */
import type { Plugin } from 'vite'

type Closures = ReadonlyMap<string, ReadonlySet<string>>

interface ChunkGraph {
  fileName: string
  imports: readonly string[]
  isEntry: boolean
}

/** Static import closure of every chunk, each including itself. */
export function staticClosures(chunks: readonly ChunkGraph[]): Closures {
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

/** Drop dependencies already loaded by the entry or the importing chunk. */
export function missingDependencies(
  closures: Closures,
  entries: readonly string[],
  hostId: string,
  deps: readonly string[],
): string[] {
  const host = closures.get(hostId)
  if (host === undefined) throw new Error('Lazy preload host is not a chunk: ' + hostId)
  const loaded = new Set(host)
  for (const entry of entries) {
    const closure = closures.get(entry)
    if (closure === undefined) throw new Error('Lazy preload entry is not a chunk: ' + entry)
    for (const file of closure) loaded.add(file)
  }
  return deps.filter((dep) => !loaded.has(dep))
}

/**
 * The plugin records the client chunk graph before Vite's import analysis
 * (a post plugin) asks `resolveDependencies` for each lazy import's hints.
 */
export function lazyPreloads(): {
  plugin: Plugin
  resolveDependencies: (
    filename: string,
    deps: string[],
    context: { hostId: string; hostType: 'html' | 'js' },
  ) => string[]
} {
  let graph: { closures: Closures; entries: string[] } | undefined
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
              isEntry: output.isEntry,
            })
        graph = {
          closures: staticClosures(chunks),
          entries: chunks.filter((chunk) => chunk.isEntry).map((chunk) => chunk.fileName),
        }
      },
    },
    resolveDependencies(_filename, deps, { hostId, hostType }) {
      if (hostType === 'html') return deps
      if (graph === undefined) throw new Error('Lazy preload graph was not recorded.')
      return missingDependencies(graph.closures, graph.entries, hostId, deps)
    },
  }
}
