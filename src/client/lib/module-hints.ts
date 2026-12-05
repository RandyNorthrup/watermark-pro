import {
  MODULE_HINTS_PER_TASK,
  ROUTE_PRELOAD_MAP_ID,
  type ToolModule,
} from '../../shared/constants'
import { yieldToMain } from './yield-to-main'

/** The module files of one tool, read once from the built route map. */
const toolFiles = new Map<ToolModule, readonly string[]>()

function isFileList(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((file) => typeof file === 'string')
}

/** The map's own `tools[tool]` entry, never an inherited property. */
function toolEntry(plan: unknown, tool: ToolModule): unknown {
  if (typeof plan !== 'object' || plan === null || !('tools' in plan)) return undefined
  const { tools } = plan
  return typeof tools === 'object' && tools !== null && Object.hasOwn(tools, tool)
    ? Reflect.get(tools, tool)
    : undefined
}

/**
 * The files the build listed for `tool` in the route map of `index.html`
 * (`scripts/lib/route-preloads.ts`). A document without the map or the tool
 * is a broken build and throws.
 */
function filesFor(tool: ToolModule): readonly string[] {
  const known = toolFiles.get(tool)
  if (known !== undefined) return known
  const map = document.querySelector<HTMLTemplateElement>(`template#${ROUTE_PRELOAD_MAP_ID}`)
  if (map === null) throw new Error('Route preload map missing.')
  const files = toolEntry(JSON.parse(map.content.textContent), tool)
  if (!isFileList(files)) throw new Error(`Route preload map has no files for the ${tool} tool.`)
  toolFiles.set(tool, files)
  return files
}

/**
 * Requests every module file `tool` needs that the page has not linked yet,
 * {@link MODULE_HINTS_PER_TASK} `modulepreload` hints per main-thread task.
 * A lazy import's own hints (Vite's preload helper) append the whole set in
 * one task, which a phone spent 30–40 ms on; once these are linked, the
 * import finds them and appends nothing (production-readiness §1a). The hints
 * only start downloads; nothing runs until the tool is imported.
 */
export async function hintToolModules(tool: ToolModule): Promise<void> {
  const linked = new Set(Array.from(document.querySelectorAll('link'), (link) => link.href))
  const missing = filesFor(tool)
    .map((file) => new URL(file, document.baseURI).href)
    .filter((href) => !linked.has(href))
  for (let start = 0; start < missing.length; start += MODULE_HINTS_PER_TASK) {
    if (start > 0) await yieldToMain()
    const batch = missing.slice(start, start + MODULE_HINTS_PER_TASK)
    for (const href of batch) {
      const link = document.createElement('link')
      link.rel = 'modulepreload'
      link.crossOrigin = ''
      link.href = href
      document.head.append(link)
    }
  }
}
