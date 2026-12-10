import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import { DEFAULT_TEXT_SPEC } from '../../../src/shared/watermark'
import { watermarkImageOnDevice } from './watermark-image'

describe('on-device sharp image watermarking', () => {
  it('watermarks a local image with text and produces a bounded thumbnail without modifying dimensions', async () => {
    const source = await sharp({
      create: { width: 900, height: 600, channels: 3, background: { r: 24, g: 38, b: 64 } },
    })
      .jpeg()
      .toBuffer()

    const result = await watermarkImageOnDevice({
      inputBytes: new Uint8Array(source),
      spec: { ...DEFAULT_TEXT_SPEC, text: '© Studio {width}x{height}' },
      includeThumbnail: true,
      tokenContext: { date: new Date('2026-12-05T00:00:00Z'), fileName: 'portrait' },
    })

    expect(result.width).toBe(900)
    expect(result.height).toBe(600)
    expect(result.contentType).toBe('image/jpeg')
    expect(result.bytes.byteLength).toBeGreaterThan(0)
    expect(result.thumbnailBytes).toBeDefined()
    const thumbMeta = await sharp(result.thumbnailBytes).metadata()
    expect(Math.max(thumbMeta.width, thumbMeta.height)).toBeLessThanOrEqual(640)
  })

  it('composites a brand logo onto a local image on-device', async () => {
    const source = await sharp({
      create: { width: 400, height: 300, channels: 3, background: { r: 240, g: 240, b: 240 } },
    })
      .png()
      .toBuffer()
    const logo = await sharp({
      create: {
        width: 64,
        height: 32,
        channels: 4,
        background: { r: 200, g: 40, b: 40, alpha: 1 },
      },
    })
      .png()
      .toBuffer()

    const result = await watermarkImageOnDevice({
      inputBytes: new Uint8Array(source),
      spec: {
        kind: 'image',
        assetId: 'logo-1',
        placement: { mode: 'anchor', anchor: 'bottom-right' },
        contrast: { mode: 'auto' },
        style: { ...DEFAULT_TEXT_SPEC.style, opacity: 0.75 },
      },
      resolveLogo: () => Promise.resolve({ bytes: new Uint8Array(logo), contentType: 'image/png' }),
    })

    expect(result.contentType).toBe('image/png')
    expect(result.width).toBe(400)
    expect(result.height).toBe(300)
  })
})
