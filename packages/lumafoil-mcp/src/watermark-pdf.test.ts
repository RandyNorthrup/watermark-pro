import { PDFDocument } from 'pdf-lib'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import { DEFAULT_SHAPE_SPEC, DEFAULT_TEXT_SPEC } from '../../../src/shared/watermark'
import { watermarkPdfOnDevice } from './watermark-pdf'

async function makeSinglePagePdf(): Promise<Uint8Array> {
  const source = await PDFDocument.create()
  source.addPage([612, 792])
  return await source.save()
}

describe('on-device PDF watermarking', () => {
  it('stamps every page of a local PDF while keeping the PDF valid and multi-page', async () => {
    const source = await PDFDocument.create()
    source.addPage([612, 792])
    source.addPage([612, 792])
    const sourceBytes = await source.save()

    const result = await watermarkPdfOnDevice({
      inputBytes: sourceBytes,
      spec: { ...DEFAULT_TEXT_SPEC, text: 'CONFIDENTIAL {filename}' },
      tokenContext: { date: new Date('2026-12-05T00:00:00Z'), fileName: 'contract' },
    })

    expect(result.pageCount).toBe(2)
    expect(result.bytes.byteLength).toBeGreaterThan(sourceBytes.byteLength)
    const reloaded = await PDFDocument.load(result.bytes)
    expect(reloaded.getPageCount()).toBe(2)
  })

  it('converts WebP logos to PNG before embedding into PDFs', async () => {
    const sourceBytes = await makeSinglePagePdf()
    const webpLogo = await sharp({
      create: {
        width: 64,
        height: 64,
        channels: 4,
        background: { r: 220, g: 30, b: 30, alpha: 0.8 },
      },
    })
      .webp()
      .toBuffer()

    const result = await watermarkPdfOnDevice({
      inputBytes: sourceBytes,
      spec: {
        kind: 'image',
        assetId: 'logo-webp',
        placement: { mode: 'anchor', anchor: 'bottom-right' },
        contrast: { mode: 'auto' },
        style: DEFAULT_TEXT_SPEC.style,
      },
      resolveLogo: () => Promise.resolve({ bytes: webpLogo, contentType: 'image/webp' }),
    })

    expect(result.pageCount).toBe(1)
    expect(result.bytes.byteLength).toBeGreaterThan(sourceBytes.byteLength)
  })

  it('renders non-rectangular shapes and Lucide icons faithfully and rejects stickers', async () => {
    const sourceBytes = await makeSinglePagePdf()

    const heartResult = await watermarkPdfOnDevice({
      inputBytes: sourceBytes,
      spec: { ...DEFAULT_SHAPE_SPEC, shape: 'heart' },
    })
    expect(heartResult.bytes.byteLength).toBeGreaterThan(sourceBytes.byteLength)

    const iconResult = await watermarkPdfOnDevice({
      inputBytes: sourceBytes,
      spec: {
        kind: 'symbol',
        symbol: { type: 'icon', name: 'shield-check' },
        placement: { mode: 'anchor', anchor: 'center' },
        contrast: { mode: 'auto' },
        style: DEFAULT_TEXT_SPEC.style,
      },
    })
    expect(iconResult.bytes.byteLength).toBeGreaterThan(sourceBytes.byteLength)

    await expect(
      watermarkPdfOnDevice({
        inputBytes: sourceBytes,
        spec: {
          kind: 'symbol',
          symbol: { type: 'sticker', id: 'fluent:camera' },
          placement: { mode: 'anchor', anchor: 'center' },
          contrast: { mode: 'auto' },
          style: DEFAULT_TEXT_SPEC.style,
        },
      }),
    ).rejects.toThrow('not supported by the local CLI renderer')
  })
})
