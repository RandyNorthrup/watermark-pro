/**
 * On-device PDF watermarking for `@lumafoil/mcp` using `pdf-lib`.
 *
 * Original PDFs never leave the user's machine; existing text and vector pages
 * remain searchable and selectable in the exported PDF.
 */
import { degrees, PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import qrcode from 'qrcode-generator'

import {
  resolveTextTokens,
  type TextTokenContext,
  type WatermarkSpec,
} from '../../../src/shared/watermark'
import { MCP_COLOR, MCP_RENDER } from './constants'
import { parseHexRgbUnit, resolveContrastInk, resolveMarkPlacement } from './watermark-svg'

const QR_MARGIN_MODULES = 2

function hexToRgb(hex: string) {
  const { red, green, blue } = parseHexRgbUnit(hex)
  return rgb(red, green, blue)
}

export interface WatermarkPdfOptions {
  readonly inputBytes: Uint8Array
  readonly spec: WatermarkSpec
  readonly tokenContext?: TextTokenContext | undefined
  readonly resolveLogo?:
    | ((assetId: string) => Promise<{
        readonly bytes: Uint8Array
        readonly contentType: string
      }>)
    | undefined
}

/** Applies a Lumafoil `WatermarkSpec` onto every page of a local PDF buffer. */
export async function watermarkPdfOnDevice(options: WatermarkPdfOptions): Promise<{
  readonly bytes: Uint8Array
  readonly pageCount: number
}> {
  const document = await PDFDocument.load(options.inputBytes)
  const pages = document.getPages()
  const { spec } = options
  const ink = resolveContrastInk(spec.contrast, MCP_RENDER.pdfPillOpacity)
  const inkColor = hexToRgb(ink.fill)

  const font =
    spec.kind === 'text' || spec.kind === 'symbol'
      ? await document.embedFont(
          spec.kind === 'text' && spec.fontWeight >= MCP_RENDER.pdfBoldThreshold
            ? StandardFonts.HelveticaBold
            : StandardFonts.Helvetica,
        )
      : null

  let embeddedLogo = null
  if (spec.kind === 'image') {
    if (options.resolveLogo === undefined) {
      throw new Error('A logo resolver is required for image watermarks.')
    }
    const logo = await options.resolveLogo(spec.assetId)
    embeddedLogo = logo.contentType.includes('png')
      ? await document.embedPng(logo.bytes)
      : await document.embedJpg(logo.bytes)
  }

  for (const page of pages) {
    const { width, height } = page.getSize()
    const targetWidth = Math.max(MCP_RENDER.defaultPdfStrokeBase, width * spec.style.scale)
    const estimatedHeight =
      spec.kind === 'shape'
        ? Math.max(MCP_RENDER.pdfMinPillRadius, targetWidth / spec.aspect)
        : targetWidth * MCP_RENDER.pdfMinMarkRatio
    const box = resolveMarkPlacement(
      spec,
      width,
      height,
      targetWidth,
      estimatedHeight,
      options.tokenContext?.fileName,
    )
    const pdfY = height - box.cy
    const rotate = degrees(spec.style.rotation)

    if (font !== null && spec.kind === 'text') {
      const resolved =
        options.tokenContext === undefined
          ? spec.text
          : resolveTextTokens(spec.text, options.tokenContext)
      const lines = resolved.split('\n')
      const longest = Math.max(...lines.map((line) => line.length), 1)
      const fontSize = Math.max(
        MCP_RENDER.minFontPx,
        Math.min(
          height * MCP_RENDER.textTopOffsetRatio,
          targetWidth / Math.max(longest * MCP_RENDER.textWidthFactor, 1),
        ),
      )
      const lineHeight = fontSize * MCP_RENDER.textLineHeightRatio
      for (const [index, line] of lines.entries()) {
        const textWidth = font.widthOfTextAtSize(line, fontSize)
        page.drawText(line, {
          x: box.cx - textWidth / 2,
          y:
            pdfY +
            ((lines.length - 1) / 2 - index) * lineHeight -
            fontSize / MCP_RENDER.textShadowOffsetPx,
          size: fontSize,
          font,
          color: inkColor,
          opacity: spec.style.opacity,
          rotate,
        })
      }
    } else if (embeddedLogo !== null && spec.kind === 'image') {
      const ratio = embeddedLogo.height / Math.max(embeddedLogo.width, 1)
      const drawWidth = targetWidth
      const drawHeight = drawWidth * ratio
      page.drawImage(embeddedLogo, {
        x: box.cx - drawWidth / 2,
        y: pdfY - drawHeight / 2,
        width: drawWidth,
        height: drawHeight,
        opacity: spec.style.opacity,
        rotate,
      })
    } else if (spec.kind === 'qr') {
      const qr = qrcode(0, 'M')
      qr.addData(spec.content)
      qr.make()
      const count = qr.getModuleCount()
      const total = count + QR_MARGIN_MODULES * 2
      const cell = targetWidth / total
      const left = box.cx - targetWidth / 2
      const bottom = pdfY - targetWidth / 2
      page.drawRectangle({
        x: left,
        y: bottom,
        width: targetWidth,
        height: targetWidth,
        color: rgb(1, 1, 1),
        opacity: spec.style.opacity,
      })
      for (let row = 0; row < count; row += 1) {
        for (let col = 0; col < count; col += 1) {
          if (!qr.isDark(row, col)) continue
          page.drawRectangle({
            x: left + (col + QR_MARGIN_MODULES) * cell,
            y: bottom + (count - 1 - row + QR_MARGIN_MODULES) * cell,
            width: cell,
            height: cell,
            color: rgb(MCP_COLOR.pillDarkRed, MCP_COLOR.pillDarkGreen, MCP_COLOR.pillDarkBlue),
            opacity: spec.style.opacity,
          })
        }
      }
    } else if (spec.kind === 'shape') {
      const drawWidth = targetWidth
      const drawHeight = Math.max(MCP_RENDER.pdfFallbackPadding, targetWidth / spec.aspect)
      page.drawRectangle({
        x: box.cx - drawWidth / 2,
        y: pdfY - drawHeight / 2,
        width: drawWidth,
        height: drawHeight,
        borderWidth: spec.stroke.width * Math.min(drawWidth, drawHeight),
        borderColor: hexToRgb(spec.stroke.colour ?? ink.fill),
        borderOpacity: spec.style.opacity,
        ...(spec.fill.enabled && {
          color: hexToRgb(spec.fill.colour),
          opacity: spec.fill.opacity * spec.style.opacity,
        }),
        rotate,
      })
    } else if (font !== null && spec.kind === 'symbol') {
      const label = spec.symbol.type === 'glyph' ? spec.symbol.glyph : '*'
      const fontSize = Math.max(
        MCP_RENDER.pdfFallbackFontPx,
        targetWidth * MCP_RENDER.pdfFallbackWidthFactor,
      )
      const textWidth = font.widthOfTextAtSize(label, fontSize)
      page.drawText(label, {
        x: box.cx - textWidth / 2,
        y: pdfY - fontSize / MCP_RENDER.pdfFallbackOffset,
        size: fontSize,
        font,
        color: inkColor,
        opacity: spec.style.opacity,
        rotate,
      })
    }
  }

  return {
    bytes: await document.save(),
    pageCount: pages.length,
  }
}
