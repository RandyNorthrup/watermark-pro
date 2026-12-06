import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'

import { DEFAULT_TEXT_SPEC } from '../../../src/shared/watermark'
import { watermarkPdfOnDevice } from './watermark-pdf'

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
})
