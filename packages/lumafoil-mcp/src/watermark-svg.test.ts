import { describe, expect, it } from 'vitest'

import { DEFAULT_SHAPE_SPEC, DEFAULT_TEXT_SPEC } from '../../../src/shared/watermark'
import {
  renderWatermarkSvgOverlay,
  resolveContrastInk,
  resolveMarkPlacement,
} from './watermark-svg'

describe('on-device SVG watermark renderer', () => {
  it('renders text marks with resolved tokens, XML escaping, and tiling', () => {
    const svg = renderWatermarkSvgOverlay({
      spec: {
        ...DEFAULT_TEXT_SPEC,
        text: '© {filename} <Studio>',
        style: {
          ...DEFAULT_TEXT_SPEC.style,
          tiling: { enabled: true, spacing: 1.5 },
        },
      },
      canvasWidth: 1200,
      canvasHeight: 800,
      tokenContext: {
        date: new Date('2026-12-05T00:00:00Z'),
        fileName: 'wedding-01',
      },
    }).toString('utf8')

    expect(svg).toContain('© wedding-01 &lt;Studio&gt;')
    expect(svg).toContain('width="1200" height="800"')
    // Tiling emits multiple transformed mark instances.
    expect((svg.match(/<g transform="translate/g) ?? []).length).toBeGreaterThan(2)
  })

  it('renders shape, symbol, and QR specs cleanly and computes contrast & placement', () => {
    const shapeSvg = renderWatermarkSvgOverlay({
      spec: DEFAULT_SHAPE_SPEC,
      canvasWidth: 800,
      canvasHeight: 600,
    }).toString('utf8')
    expect(shapeSvg).toContain('<rect')

    const qrSvg = renderWatermarkSvgOverlay({
      spec: {
        kind: 'qr',
        content: 'https://lumafoil.com',
        placement: { mode: 'anchor', anchor: 'top-left' },
        contrast: { mode: 'auto' },
        style: DEFAULT_TEXT_SPEC.style,
      },
      canvasWidth: 800,
      canvasHeight: 600,
    }).toString('utf8')
    expect(qrSvg).toContain('<rect')
    expect(qrSvg).toContain('#111827')

    expect(resolveContrastInk({ mode: 'auto' }, 0.2).fill).toBe('#ffffff')
    expect(resolveContrastInk({ mode: 'auto' }, 0.8).fill).toBe('#111827')
    const box = resolveMarkPlacement(
      { ...DEFAULT_TEXT_SPEC, placement: { mode: 'anchor', anchor: 'top-left' } },
      1000,
      1000,
      200,
      100,
    )
    expect(box.cx).toBeCloseTo(140)
    expect(box.cy).toBeCloseTo(90)
  })

  it('renders actual Lucide icon geometry and explicitly rejects unsupported stickers', () => {
    const iconSvg = renderWatermarkSvgOverlay({
      spec: {
        kind: 'symbol',
        symbol: { type: 'icon', name: 'shield-check' },
        placement: { mode: 'anchor', anchor: 'center' },
        contrast: { mode: 'auto' },
        style: DEFAULT_TEXT_SPEC.style,
      },
      canvasWidth: 800,
      canvasHeight: 600,
    }).toString('utf8')

    expect(iconSvg).toContain('<path ')
    expect(iconSvg).not.toContain('★')

    expect(() =>
      renderWatermarkSvgOverlay({
        spec: {
          kind: 'symbol',
          symbol: { type: 'icon', name: 'does-not-exist' },
          placement: { mode: 'anchor', anchor: 'center' },
          contrast: { mode: 'auto' },
          style: DEFAULT_TEXT_SPEC.style,
        },
        canvasWidth: 800,
        canvasHeight: 600,
      }),
    ).toThrow('Unknown icon symbol')

    expect(() =>
      renderWatermarkSvgOverlay({
        spec: {
          kind: 'symbol',
          symbol: { type: 'sticker', id: 'fluent:camera' },
          placement: { mode: 'anchor', anchor: 'center' },
          contrast: { mode: 'auto' },
          style: DEFAULT_TEXT_SPEC.style,
        },
        canvasWidth: 800,
        canvasHeight: 600,
      }),
    ).toThrow('not supported by the local CLI renderer')
  })
})
