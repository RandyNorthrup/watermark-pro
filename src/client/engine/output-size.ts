/**
 * The size arithmetic of a render, shared by the pipeline that draws it and by
 * Bulk, which needs the finished size before rendering (invisible-mark
 * capacity, `{width}`/`{height}` tokens) without loading the pipeline.
 */
import { IDENTITY_ORIENTATION, type Orientation } from '../../shared/adjustments'
import type { Size } from './layout'
import { orientedFrame } from './orient'
import type { Border, CropRect, Transform } from './pipeline'

/**
 * The whole oriented-and-straightened frame, floored so the sampled region
 * stays inside the straightened rectangle (no empty corners) and the canvas
 * gets integer dimensions.
 */
export function fullFrameCrop(source: Size, orientation: Orientation): CropRect {
  const frame = orientedFrame(source, orientation)
  return {
    x: 0,
    y: 0,
    width: Math.max(1, Math.floor(frame.width)),
    height: Math.max(1, Math.floor(frame.height)),
  }
}

/** The matte frame's width in pixels on each side of a photo of this size. */
export function frameOffset(photo: Size, border: Border | undefined): number {
  if (border === undefined || border.width <= 0) return 0
  return Math.max(0, Math.round(border.width * Math.min(photo.width, photo.height)))
}

/** The finished image size for a transform: crop, then resize, then the frame. */
export function transformedOutputSize(source: Size, transform: Transform | undefined): Size {
  const crop =
    transform?.crop ?? fullFrameCrop(source, transform?.orientation ?? IDENTITY_ORIENTATION)
  const photo = transform?.resize ?? { width: crop.width, height: crop.height }
  const offset = frameOffset(photo, transform?.border)
  return { width: photo.width + offset * 2, height: photo.height + offset * 2 }
}
