import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MODULE_HINTS_PER_TASK, ROUTE_PRELOAD_MAP_ID } from '../../shared/constants'

const TOOL_FILE_COUNT = MODULE_HINTS_PER_TASK * 2 + 1
const toolFiles = Array.from(
  { length: TOOL_FILE_COUNT },
  (_, index) => `/assets/tool-${String(index)}.js`,
)

/** The built route map, as `scripts/lib/route-preloads.ts` writes it into `index.html`. */
function installRouteMap(tools: unknown): void {
  const template = document.createElement('template')
  template.id = ROUTE_PRELOAD_MAP_ID
  template.innerHTML = JSON.stringify({ common: [], scene: ['/s.jpg', 1, 1], routes: [], tools })
  document.head.append(template)
}

function byName(first: string, second: string): number {
  return first.localeCompare(second)
}

function linkedModules(): string[] {
  return Array.from(document.head.querySelectorAll('link[rel="preload"][as="script"]'), (link) => {
    expect(link).toHaveProperty('crossOrigin', '')
    return new URL(link.getAttribute('href') ?? '', document.baseURI).pathname
  })
}

/** A fresh module, so the tool list each test installs is read again. */
async function hints() {
  vi.resetModules()
  return await import('./module-hints')
}

beforeEach(() => {
  document.head.replaceChildren()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('hintToolModules', () => {
  it('links every listed file a few hints per task', async () => {
    installRouteMap({ video: toolFiles })
    const linkedAtYield: number[] = []
    vi.stubGlobal('scheduler', {
      yield: () => {
        linkedAtYield.push(linkedModules().length)
        return Promise.resolve()
      },
    })
    const { hintToolModules } = await hints()
    await hintToolModules('video')
    expect(linkedModules()).toEqual(toolFiles)
    expect(linkedAtYield).toEqual([MODULE_HINTS_PER_TASK, MODULE_HINTS_PER_TASK * 2])
  })

  it('skips files the page has already linked', async () => {
    installRouteMap({ bulk: toolFiles.slice(0, 3) })
    const existing = document.createElement('link')
    existing.rel = 'preload'
    existing.setAttribute('as', 'script')
    existing.crossOrigin = ''
    existing.href = '/assets/tool-1.js'
    document.head.append(existing)
    const { hintToolModules } = await hints()
    await hintToolModules('bulk')
    expect(linkedModules().toSorted(byName)).toEqual(toolFiles.slice(0, 3).toSorted(byName))
  })

  it('refuses a page without the route map or without the tool', async () => {
    const withoutMap = await hints()
    await expect(withoutMap.hintToolModules('editor')).rejects.toThrow('Route preload map missing.')
    installRouteMap({ editor: [42] })
    const withoutTool = await hints()
    await expect(withoutTool.hintToolModules('editor')).rejects.toThrow(
      'Route preload map has no files for the editor tool.',
    )
    await expect(withoutTool.hintToolModules('designer')).rejects.toThrow(
      'Route preload map has no files for the designer tool.',
    )
    expect(linkedModules()).toEqual([])
  })
})
