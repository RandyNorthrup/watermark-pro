/**
 * The image, document, video, bulk and watermark-designer tools load beside
 * their routes rather than inside them: each page paints its heading first and
 * the tool's code downloads after that paint (`tool-suspense.tsx`, PLAN.md
 * §5.5). The tools were the largest part of their pages' critical path on a
 * phone.
 *
 * Loading then runs as short tasks rather than two long ones
 * (production-readiness §1a): every file a tool needs is requested a few
 * hints per task (`hintToolModules`), and the modules it is built on are
 * imported, and so evaluated, one stage per task before the tool itself
 * (`importInStages`). Every stage is a module the tool imports anyway.
 */
import type { ToolModule } from '../../shared/constants'
import { deferredComponent } from '../lib/deferred-component'
import { hintToolModules } from '../lib/module-hints'
import { importInStages } from '../lib/staged-import'

/** The modules under every tool's watermark designer, roughly in dependency order. */
const DESIGNER_STAGES = [
  async () => await import('../engine/pipeline'),
  async () => await import('../symbols/catalogue'),
  async () => await import('../fonts/catalogue'),
  async () => await import('../stickers/catalogue'),
  async () => await import('./folders/folder-picker'),
] as const

/** Everything up to and including the designer itself, for the tools that embed it. */
const EMBEDDED_DESIGNER_STAGES = [
  ...DESIGNER_STAGES,
  async () => await import('./designer/watermark-designer'),
] as const

async function loadTool<T>(
  tool: ToolModule,
  stages: readonly (() => Promise<unknown>)[],
  load: () => Promise<T>,
): Promise<T> {
  // The development server (and the unit tests) compiles modules on request
  // and has no route map: the stages would only queue those compilations one
  // after another. Staging is for the built bundle.
  if (import.meta.env.DEV) return await load()
  await hintToolModules(tool)
  return await importInStages(stages, load)
}

export const editorTool = deferredComponent(async () => {
  const { Editor } = await loadTool(
    'editor',
    EMBEDDED_DESIGNER_STAGES,
    async () => await import('./editor/editor'),
  )
  return Editor
})

export const documentsTool = deferredComponent(async () => {
  const { DocumentsTool } = await loadTool(
    'documents',
    [...EMBEDDED_DESIGNER_STAGES, async () => await import('./editor/watermark-panel')],
    async () => await import('./documents/documents-tool'),
  )
  return DocumentsTool
})

export const videoTool = deferredComponent(async () => {
  const { VideoTool } = await loadTool(
    'video',
    [...EMBEDDED_DESIGNER_STAGES, async () => await import('./editor/media-viewport')],
    async () => await import('./video/video-tool'),
  )
  return VideoTool
})

export const bulkTool = deferredComponent(async () => {
  const { BulkTool } = await loadTool(
    'bulk',
    [...EMBEDDED_DESIGNER_STAGES, async () => await import('./editor/editor')],
    async () => await import('./bulk/bulk-tool'),
  )
  return BulkTool
})

export const watermarkDesigner = deferredComponent(async () => {
  const { WatermarkDesigner } = await loadTool(
    'designer',
    DESIGNER_STAGES,
    async () => await import('./designer/watermark-designer'),
  )
  return WatermarkDesigner
})
