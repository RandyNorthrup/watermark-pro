/**
 * Saved-watermark thumbnails go through the shared per-workspace renderer
 * (`lib/preset-thumbnails`), never one renderer per card, and give it back
 * when they unmount.
 */
import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { acquirePresetThumbnails } from '../../lib/preset-thumbnails'
import { makeWatermark } from '../../test-support/fake-library-api'
import { RecentThumbnail } from './recent-thumbnail'

vi.mock('../../lib/preset-thumbnails', () => ({ acquirePresetThumbnails: vi.fn() }))
// The signed-in account that owns the work; the card checks it is still current.
vi.mock('../../lib/offline-context', () => ({
  captureOfflineOwner: () => ({ userId: 'user-1', assertCurrent: vi.fn() }),
}))

afterEach(() => {
  vi.mocked(acquirePresetThumbnails).mockReset()
})

it('renders each card through the shared thumbnail renderer and releases it', async () => {
  const release = vi.fn()
  const renderSpec = vi.fn((spec: { kind: string }) =>
    Promise.resolve({ url: `blob:${spec.kind}`, width: 4, height: 3, marks: [] }),
  )
  vi.mocked(acquirePresetThumbnails).mockResolvedValue({ render: renderSpec, release })
  Object.assign(URL, { revokeObjectURL: vi.fn() })
  const presets = ['wm-1', 'wm-2'].map((id) => makeWatermark({ id }))
  const { container, unmount } = render(
    <>
      {presets.map((preset) => (
        <RecentThumbnail
          key={preset.id}
          item={{ kind: 'preset', preset, usedAt: '2026-12-03T10:00:00.000Z' }}
        />
      ))}
    </>,
  )
  await waitFor(() => expect(container.querySelectorAll('img')).toHaveLength(2))
  expect(acquirePresetThumbnails).toHaveBeenCalledTimes(2)
  expect(acquirePresetThumbnails).toHaveBeenCalledWith('org-1')
  expect(renderSpec).toHaveBeenCalledTimes(2)
  expect(release).toHaveBeenCalledTimes(2)
  unmount()
  expect(screen.queryAllByRole('img')).toHaveLength(0)
})
