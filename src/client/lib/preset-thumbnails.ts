/**
 * Preset thumbnails in lists share one preview renderer per workspace and
 * render one at a time. A renderer per card started its own engine (a
 * dedicated Worker where OffscreenCanvas exists) and decoded and scaled the
 * sample scene on the main thread once per card; a list of saved watermarks
 * paid that for every row (production-readiness §1a). Renders are queued
 * because a renderer abandons a frame when a newer one is requested.
 */
import type { WatermarkSpec } from '../../shared/watermark'
import { assetFileUrl } from './library'
import { loadWorkspaceMedia } from './offline-media'
import type { PreviewRenderer, PreviewResult } from './preview'
import { yieldToMain } from './yield-to-main'

interface SharedRenderer {
  renderer: PreviewRenderer
  users: number
  queue: Promise<unknown>
}

const shared = new Map<string, SharedRenderer>()

export interface PresetThumbnails {
  /** Resolves to null when the signal was aborted before this card's turn. */
  render: (spec: WatermarkSpec, signal: AbortSignal) => Promise<PreviewResult | null>
  /** Gives the renderer back; the last user's release disposes it once idle. */
  release: () => void
}

export async function acquirePresetThumbnails(organizationId: string): Promise<PresetThumbnails> {
  // Loaded with the first thumbnail, never with the list's own code.
  const { PreviewRenderer } = await import('./preview')
  let entry = shared.get(organizationId)
  if (entry === undefined) {
    entry = {
      renderer: new PreviewRenderer(
        async (assetId) =>
          await loadWorkspaceMedia(organizationId, assetFileUrl(organizationId, assetId)),
      ),
      users: 0,
      queue: Promise.resolve(),
    }
    shared.set(organizationId, entry)
  }
  const current = entry
  current.users += 1
  const state = { isReleased: false }
  return {
    render: async (spec, signal) => {
      const previous = current.queue
      const turn = takeTurn(previous, current.renderer, spec, signal)
      current.queue = settled(turn)
      return await turn
    },
    release: () => {
      if (state.isReleased) return
      state.isReleased = true
      current.users -= 1
      if (current.users === 0) void disposeWhenIdle(organizationId, current)
    },
  }
}

async function takeTurn(
  previous: Promise<unknown>,
  renderer: PreviewRenderer,
  spec: WatermarkSpec,
  signal: AbortSignal,
): Promise<PreviewResult | null> {
  await previous
  await yieldToMain()
  return signal.aborted ? null : await renderer.render(spec)
}

/** The queue only orders work; each caller receives its own render's failure. */
async function settled(turn: Promise<unknown>): Promise<void> {
  try {
    await turn
  } catch {
    // Reported to the card that asked for this render.
  }
}

async function disposeWhenIdle(organizationId: string, entry: SharedRenderer): Promise<void> {
  await entry.queue
  if (entry.users !== 0 || shared.get(organizationId) !== entry) return
  entry.renderer.dispose()
  shared.delete(organizationId)
}
