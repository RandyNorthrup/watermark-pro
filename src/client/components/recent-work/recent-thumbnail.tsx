import { Image, Stamp } from 'lucide-react'
import { startTransition, useEffect, useState } from 'react'

import type { WatermarkDto } from '../../../shared/api-watermark'
import type { RecentWorkItem } from '../../../shared/recent-work'
import { photoThumbnailUrl } from '../../lib/gallery'
import { captureOfflineOwner } from '../../lib/offline-context'
import { acquirePresetThumbnails } from '../../lib/preset-thumbnails'
import { useHasPainted } from '../../lib/use-after-paint'
import { useWorkspaceMedia } from '../../lib/use-workspace-media'

/** A preview uses the real saved content, never a fabricated project image. */
export function RecentThumbnail({
  item,
  isPriority = false,
}: {
  item: RecentWorkItem
  isPriority?: boolean
}) {
  return item.kind === 'photo' ? (
    <PhotoThumbnail
      organizationId={item.photo.organizationId}
      id={item.photo.id}
      isPriority={isPriority}
    />
  ) : (
    <PresetThumbnail preset={item.preset} isPriority={isPriority} />
  )
}

function PhotoThumbnail({
  organizationId,
  id,
  isPriority,
}: {
  organizationId: string
  id: string
  isPriority: boolean
}) {
  const url = useWorkspaceMedia(organizationId, photoThumbnailUrl(organizationId, id))
  const [failed, setFailed] = useState(false)
  return url === undefined || failed ? (
    <Image aria-hidden="true" className="size-8 text-ink-muted" />
  ) : (
    <img
      src={url}
      alt=""
      decoding="async"
      loading={isPriority ? 'eager' : 'lazy'}
      fetchPriority={isPriority ? 'high' : 'auto'}
      className="h-full w-full object-contain"
      onError={() => setFailed(true)}
    />
  )
}

function PresetThumbnail({ preset, isPriority }: { preset: WatermarkDto; isPriority: boolean }) {
  const [url, setUrl] = useState<string | null>(null)
  const isPainted = useHasPainted()
  useEffect(() => {
    if (!isPainted) return
    const owner = captureOfflineOwner()
    const controller = new AbortController()
    const isCancelled = () => controller.signal.aborted
    let release: (() => void) | undefined
    let imageUrl: string | undefined
    async function render() {
      try {
        const thumbnails = await acquirePresetThumbnails(preset.organizationId)
        release = thumbnails.release
        if (isCancelled()) return
        const preview = await thumbnails.render(preset.spec, controller.signal)
        if (preview === null) return
        imageUrl = preview.url
        owner.assertCurrent()
        if (isCancelled()) {
          URL.revokeObjectURL(preview.url)
          imageUrl = undefined
          return
        }
        startTransition(() => {
          setUrl(preview.url)
        })
      } catch {
        if (imageUrl !== undefined) {
          URL.revokeObjectURL(imageUrl)
          imageUrl = undefined
        }
        // The filename and type remain usable when a logo/font is not yet
        // available offline; opening the preset exposes its normal error UI.
      } finally {
        release?.()
        release = undefined
      }
    }
    void render()
    return () => {
      controller.abort()
      release?.()
      if (imageUrl !== undefined) URL.revokeObjectURL(imageUrl)
    }
  }, [isPainted, preset])
  return url === null ? (
    <Stamp aria-hidden="true" className="size-8 text-ink-muted" />
  ) : (
    <img
      src={url}
      alt=""
      loading={isPriority ? 'eager' : 'lazy'}
      fetchPriority={isPriority ? 'high' : 'auto'}
      className="h-full w-full object-contain"
    />
  )
}
