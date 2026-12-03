/**
 * Preset thumbnails share one renderer per workspace, render in order, skip
 * cards that left before their turn and dispose the renderer when the last
 * card lets go. The renderer is the recording fake used by page tests.
 */
import { beforeEach, expect, it, vi } from 'vitest'

import { DEFAULT_SHAPE_SPEC, DEFAULT_TEXT_SPEC } from '../../shared/watermark'
import { PreviewRenderer, renderedSpecs, resetFakePreview } from '../test-support/fake-preview'
import { acquirePresetThumbnails } from './preset-thumbnails'

vi.mock('./preview', () => import('../test-support/fake-preview'))

beforeEach(() => {
  resetFakePreview()
})

it('shares one renderer across a workspace’s cards and renders them in order', async () => {
  const first = await acquirePresetThumbnails('org-a')
  const second = await acquirePresetThumbnails('org-a')
  const signal = new AbortController().signal
  const results = await Promise.all([
    first.render(DEFAULT_TEXT_SPEC, signal),
    second.render(DEFAULT_SHAPE_SPEC, signal),
  ])
  expect(PreviewRenderer.instances).toBe(1)
  expect(results.every((result) => result !== null)).toBe(true)
  expect(renderedSpecs.map((spec) => spec.kind)).toEqual(['text', 'shape'])
  first.release()
  second.release()
})

it('keeps workspaces apart, skips cards that left before their turn and disposes when idle', async () => {
  const other = await acquirePresetThumbnails('org-b')
  const kept = await acquirePresetThumbnails('org-c')
  const left = new AbortController()
  left.abort()
  await expect(kept.render(DEFAULT_TEXT_SPEC, left.signal)).resolves.toBeNull()
  expect(PreviewRenderer.instances).toBe(2)
  expect(renderedSpecs).toEqual([])
  other.release()
  other.release()
  kept.release()
  await vi.waitFor(() => expect(PreviewRenderer.disposed).toBe(2))
  // A later list starts a fresh renderer.
  const again = await acquirePresetThumbnails('org-b')
  expect(PreviewRenderer.instances).toBe(3)
  again.release()
})
