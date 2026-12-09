/** Build-time resource hints retain route boundaries and execute no application code. */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import type { Plugin } from 'vite'
import { z } from 'zod/mini'

import {
  ROUTE_PRELOAD_MAP_ID,
  SAMPLE_PHOTO_HEIGHT,
  SAMPLE_PHOTO_WIDTH,
  SAMPLE_SCENE_PATH,
  SAMPLE_SCENE_ROUTES,
  TOOL_MODULE_SOURCES,
} from '../../src/shared/constants.ts'

const APP_SOURCE = 'src/client/routes/app/'
const SPLIT_SOURCE = /^(.+)\.tsx\?tsr-split=(component|loader)$/
const ROUTE_SEGMENT = /^\$?[A-Za-z0-9-]+$/
const ASSET_FILE = /^assets\/[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*$/
const PUBLIC_IMAGE =
  /^\/[A-Za-z0-9_-][A-Za-z0-9_.-]*(?:\/[A-Za-z0-9_-][A-Za-z0-9_.-]*)*\.(?:avif|jpg|png|svg|webp)$/
const BOOT_STAGE_ENTRIES = new Set([
  'src/client/lib/boot-router.tsx',
  'src/client/lib/boot-mount.tsx',
])
const BOOT_STAGE_NAMES = new Set(['boot-router', 'boot-mount'])
const COMMON_ENTRIES = [
  'src/client/lib/app-bootstrap.ts',
  'src/client/routes/app/route.tsx?tsr-split=component',
  'src/client/routes/app/route.tsx?tsr-split=loader',
]
/** Static skeleton markup in `index.html` that a scene route paints into. */
const SKELETON_ID = 'wm-skeleton'
const SKELETON_MAIN_CLASS = 'wm-sk-main'
const SKELETON_SCENE_CLASS = 'wm-sk-scene'

/**
 * Resource-hint scheduling tunables interpolated into the inline preload
 * controller. Keeping them in a build-only config object avoids adding bytes
 * to the application shell while making every batch size and delay explicit:
 * - `initialCommonCount` / `initialRouteCount`: entry script preloads emitted
 *   synchronously in `<head>` so shell and active route chunks start fetching
 *   immediately.
 * - `deferredBatchSize`: remaining links appended per macrotask to avoid long
 *   main-thread `<head>` mutations.
 * - `sceneHeadStartMs`: head start on `paintsScene` routes so the LCP scene
 *   image wins HTTP/2 bandwidth before remaining script preload batches queue.
 */
const PRELOAD_SCHEDULE = {
  initialCommonCount: 6,
  initialRouteCount: 4,
  deferredBatchSize: 10,
  sceneHeadStartMs: 50,
} as const

const optionalImports = z.optional(z.array(z.string()))
const chunkSchema = z.object({
  file: z.string(),
  name: z.optional(z.string()),
  src: z.optional(z.string()),
  imports: optionalImports,
  isEntry: z.optional(z.boolean()),
})
const manifestSchema = z.record(z.string(), chunkSchema)
type Manifest = z.infer<typeof manifestSchema>

function bootStageKeys(manifest: Manifest): string[] {
  return Object.entries(manifest)
    .filter(
      ([key, chunk]) =>
        BOOT_STAGE_ENTRIES.has(key) ||
        (chunk.name !== undefined && BOOT_STAGE_NAMES.has(chunk.name)),
    )
    .map(([key]) => key)
}

interface RouteResources {
  pattern: string
  rank: string
  sources: string[]
  paintsScene: boolean
}
/** The image a route paints first, with the pixel size its skeleton reserves. */
export interface FirstPaintScene {
  src: string
  width: number
  height: number
}
/**
 * Each route is `[path pattern, module URLs, 1 when its first paint is the scene]`.
 * `tools` lists, per page tool, the module URLs its lazy import needs beyond the
 * boot and shell files; the inline controller ignores it and the client reads it
 * when a tool starts loading (`src/client/lib/module-hints.ts`).
 */
interface PreloadPlan {
  common: string[]
  scene: [string, number, number]
  routes: [string, string[], 0 | 1][]
  tools: Record<string, string[]>
}

/** Refuse missing imports and unsafe resource URLs instead of emitting broken hints. */
function staticFiles(manifest: Manifest, starts: readonly string[]): Set<string> {
  const visited = new Set<string>()
  const files = new Set<string>()
  function visit(key: string): void {
    if (visited.has(key)) return
    visited.add(key)
    const chunk = manifest[key]
    if (chunk === undefined) throw new Error('Missing preload manifest entry: ' + key)
    if (
      !ASSET_FILE.test(chunk.file) ||
      chunk.file.split('/').some((part) => part === '.' || part === '..')
    )
      throw new Error('Unsafe preload asset path: ' + chunk.file)
    if (chunk.file.endsWith('.js')) files.add('/' + chunk.file)
    const dependencies = chunk.imports ?? []
    for (const dependency of dependencies) visit(dependency)
  }
  for (const start of starts) visit(start)
  return files
}

function routeShape(relativeSource: string): { pattern: string; rank: string } {
  const parts = relativeSource.split('/')
  if (parts.at(-1) === 'index') parts.pop()
  if (parts.some((part) => !ROUTE_SEGMENT.test(part) || part === 'route'))
    throw new Error('Review unsupported app preload route shape: ' + relativeSource)
  const suffix = parts.map((part) => (part.startsWith('$') ? '[^/]+' : part)).join('/')
  return {
    pattern: '^/app' + (suffix === '' ? '' : '/' + suffix) + '/?$',
    rank: parts.map((part) => (part.startsWith('$') ? '0' : '1')).join(''),
  }
}

function sortedFiles(files: Set<string>): string[] {
  return files
    .values()
    .toArray()
    .toSorted((first, second) => first.localeCompare(second))
}

/** Places direct entry chunks before transitive dependencies so the initial synchronous batch always covers them. */
function prioritisedFiles(
  manifest: Manifest,
  starts: readonly string[],
  files: Set<string>,
): string[] {
  const primary = new Set<string>()
  for (const start of starts) {
    const file = manifest[start]?.file
    if (file?.endsWith('.js') !== true) continue
    const href = '/' + file
    if (files.has(href)) primary.add(href)
  }
  return [...sortedFiles(primary), ...sortedFiles(files.difference(primary))]
}

/** Public images only: same-origin, no traversal, nothing that could close the map's template. */
function checkedScene(scene: FirstPaintScene): [string, number, number] {
  if (!PUBLIC_IMAGE.test(scene.src) || scene.src.split('/').includes('..'))
    throw new Error('Unsafe first-paint scene: ' + scene.src)
  if ([scene.width, scene.height].some((side) => !Number.isSafeInteger(side) || side <= 0))
    throw new Error('First-paint scene needs a positive pixel size.')
  return [scene.src, scene.width, scene.height]
}

/**
 * Select real static dependencies; the routing map contains data, never
 * application code. `tools` maps each page tool to the manifest key of the
 * chunk holding its module.
 */
export function createPreloadPlan(
  value: unknown,
  scene: FirstPaintScene,
  sceneRoutes: readonly string[],
  tools: Readonly<Record<string, string>>,
): PreloadPlan {
  const manifest = manifestSchema.parse(value)
  const entries = Object.entries(manifest).filter(([, chunk]) => chunk.isEntry === true)
  if (entries.length !== 1 || entries[0] === undefined)
    throw new Error('Preload inventory requires exactly one application entry.')
  const bootEntries = [entries[0][0], ...bootStageKeys(manifest)]
  const bootFiles = staticFiles(manifest, bootEntries)
  const common = staticFiles(manifest, COMMON_ENTRIES).difference(bootFiles)
  const routes = new Map<string, RouteResources>()
  const sceneSources = new Set(sceneRoutes)
  for (const [key, chunk] of Object.entries(manifest)) {
    if (chunk.src?.startsWith(APP_SOURCE) !== true) continue
    const split = SPLIT_SOURCE.exec(chunk.src.slice(APP_SOURCE.length))
    const relativeSource = split?.[1]
    if (relativeSource === undefined || relativeSource === 'route') continue
    const shape = routeShape(relativeSource)
    const previous = routes.get(shape.pattern)
    if (previous === undefined)
      routes.set(shape.pattern, {
        ...shape,
        sources: [key],
        paintsScene: sceneSources.has(relativeSource),
      })
    else previous.sources.push(key)
  }
  if (!routes.values().some((route) => route.pattern === '^/app/?$'))
    throw new Error('The dashboard preload route is missing.')
  const scenePatterns = new Set(sceneRoutes.map((source) => routeShape(source).pattern))
  const unknown = scenePatterns.difference(routes)
  if (unknown.size > 0)
    throw new Error('First-paint scene routes name no app route: ' + [...unknown].join(', '))
  return {
    common: prioritisedFiles(manifest, COMMON_ENTRIES, common),
    scene: checkedScene(scene),
    routes: routes
      .values()
      .toArray()
      .toSorted((first, second) => second.rank.localeCompare(first.rank))
      .map((route): [string, string[], 0 | 1] => [
        route.pattern,
        prioritisedFiles(
          manifest,
          route.sources,
          staticFiles(manifest, route.sources).difference(bootFiles).difference(common),
        ),
        route.paintsScene ? 1 : 0,
      ]),
    tools: Object.fromEntries(
      Object.entries(tools).map(([tool, key]) => [
        tool,
        sortedFiles(staticFiles(manifest, [key]).difference(bootFiles).difference(common)),
      ]),
    ),
  }
}

/** One chunk's place in the output bundle: its file and the modules it holds. */
interface BundleChunk {
  fileName: string
  moduleIds: readonly string[]
}

/**
 * The manifest key of the one chunk holding each tool's module. A tool module
 * that several chunks hold, or none, fails the build rather than hinting the
 * wrong files.
 */
export function toolChunkKeys(
  sources: Readonly<Record<string, string>>,
  chunks: readonly BundleChunk[],
  manifest: Readonly<Record<string, { file: string }>>,
  root: string,
): Record<string, string> {
  const keyByFile = new Map(Object.entries(manifest).map(([key, chunk]) => [chunk.file, key]))
  return Object.fromEntries(
    Object.entries(sources).map(([tool, source]) => {
      const id = path.resolve(root, source)
      const holders = chunks.filter((chunk) => chunk.moduleIds.includes(id))
      const key = holders.length === 1 ? keyByFile.get(holders[0]?.fileName ?? '') : undefined
      if (key === undefined)
        throw new Error(`Tool module ${source} must be in exactly one manifest chunk.`)
      return [tool, key]
    }),
  )
}

/**
 * Only append resource hints and, on scene routes, the skeleton's image;
 * native modulepreload does not execute modules. Build-time sets already make
 * the common and route arrays unique and disjoint. A scene route's largest
 * paint otherwise waits for the application bundle to download, run and
 * render: the scene is requested first, and once the document is parsed (the
 * skeleton exists, the deferred application has not run) it is painted in the
 * skeleton at the content width, no smaller than the page will draw it, so the
 * page's own copy is never a later, larger paint.
 */
export const PRELOAD_CONTROLLER =
  String.raw`(()=>{if(!/^\/app(?:\/|$)/.test(location.pathname))return;` +
  'const n=document.getElementById("' +
  ROUTE_PRELOAD_MAP_ID +
  '");' +
  'if(!n)throw Error("Route preload map missing.");' +
  'const p=JSON.parse(n.innerHTML),r=p.routes.find(r=>new RegExp(r[0]).test(location.pathname));' +
  'if(!r)return;if(r[2]===1){const[s,w,h]=p.scene;' +
  'const l=document.createElement("link");l.rel="preload";l.setAttribute("as","image");' +
  'l.setAttribute("fetchpriority","high");l.href=s;document.head.append(l);' +
  'document.addEventListener("readystatechange",()=>{if(document.readyState!=="interactive")return;' +
  'const m=document.querySelector("#' +
  SKELETON_ID +
  ' .' +
  SKELETON_MAIN_CLASS +
  '");if(!m)throw Error("Skeleton missing.");' +
  'const i=new Image(w,h);i.alt="";i.className="' +
  SKELETON_SCENE_CLASS +
  '";i.decoding="async";i.fetchPriority="high";i.src=s;m.replaceChildren(...[...m.children].slice(0,1),i)})}' +
  'const d=u=>{const g=document.createDocumentFragment();for(const h of u){' +
  'const l=document.createElement("link");l.rel="preload";l.setAttribute("as","script");l.href=h;l.crossOrigin="";g.append(l)}' +
  'document.head.append(g)};' +
  `const a=p.common.slice(0,${String(PRELOAD_SCHEDULE.initialCommonCount)}).concat(r[1].slice(0,${String(PRELOAD_SCHEDULE.initialRouteCount)})),` +
  `b=p.common.slice(${String(PRELOAD_SCHEDULE.initialCommonCount)}).concat(r[1].slice(${String(PRELOAD_SCHEDULE.initialRouteCount)}));d(a);` +
  `if(b.length){let j=0;const q=()=>{d(b.slice(j,j+=${String(PRELOAD_SCHEDULE.deferredBatchSize)}));if(j<b.length)setTimeout(q,0)};` +
  `setTimeout(q,r[2]===1?${String(PRELOAD_SCHEDULE.sceneHeadStartMs)}:0)}})()`

/** Discover app dependencies before blocking CSS, while keeping encoding metadata first. */
export function insertAppPreloads(
  source: string,
  plan: PreloadPlan,
  bootStageLinks: readonly string[] = [],
): string {
  const headStart = source.indexOf('<head>')
  const headEnd = source.indexOf('</head>')
  const stylesheet = /<link\b[^>]*\brel=["']stylesheet["'][^>]*>/i.exec(source)
  const charset = /<meta\b[^>]*\bcharset=["'][^"']+["'][^>]*>/i.exec(source)
  if (
    headStart === -1 ||
    stylesheet === null ||
    charset === null ||
    headEnd <= headStart ||
    charset.index <= headStart ||
    charset.index >= stylesheet.index ||
    stylesheet.index >= headEnd
  )
    throw new Error(
      'Application preloads require charset metadata before a stylesheet in the head.',
    )
  const stagePreloads = bootStageLinks
    .filter((href) => !source.includes(`href="${href}"`))
    .map((href) => `<link rel="preload" as="script" crossorigin href="${href}">`)
    .join('')
  const resources =
    stagePreloads +
    '<template id="' +
    ROUTE_PRELOAD_MAP_ID +
    '" data-app-preload>' +
    JSON.stringify(plan) +
    '</template><script data-app-preload>' +
    PRELOAD_CONTROLLER +
    '</script>'
  return source.slice(0, stylesheet.index) + resources + source.slice(stylesheet.index)
}

/** Runs before the existing inline CSP hash and final offline-inventory byte hashing. */
export function routePreloadPlugin(): Plugin {
  const project = { root: '' }
  return {
    name: 'app-route-preloads',
    apply: 'build',
    configResolved(config) {
      project.root = config.root
    },
    writeBundle(options, bundle) {
      const html = bundle['index.html']
      if (html?.type !== 'asset') return
      const directory = options.dir ?? path.join('dist', 'client')
      const manifestPath = path.join(directory, '.vite', 'manifest.json')
      const manifest = manifestSchema.parse(JSON.parse(readFileSync(manifestPath, 'utf8')))
      const chunks: BundleChunk[] = []
      for (const output of Object.values(bundle))
        if (output.type === 'chunk')
          chunks.push({ fileName: output.fileName, moduleIds: output.moduleIds })
      const plan = createPreloadPlan(
        manifest,
        { src: SAMPLE_SCENE_PATH, width: SAMPLE_PHOTO_WIDTH, height: SAMPLE_PHOTO_HEIGHT },
        SAMPLE_SCENE_ROUTES,
        toolChunkKeys(TOOL_MODULE_SOURCES, chunks, manifest, project.root),
      )
      const entry = Object.entries(manifest).find(([, chunk]) => chunk.isEntry === true)?.[0]
      const entryFiles = entry === undefined ? new Set<string>() : staticFiles(manifest, [entry])
      const stageKeys = bootStageKeys(manifest)
      const stageLinks = sortedFiles(staticFiles(manifest, stageKeys).difference(entryFiles))
      const source =
        typeof html.source === 'string' ? html.source : Buffer.from(html.source).toString('utf8')
      html.source = insertAppPreloads(source, plan, stageLinks)
      writeFileSync(path.join(directory, 'index.html'), html.source)
    },
  }
}
