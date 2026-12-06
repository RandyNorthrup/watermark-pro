/**
 * Pure SVG watermark overlay generator for `@lumafoil/mcp` on-device rendering.
 *
 * Converts Lumafoil's shared `WatermarkSpec` (text, shape, symbol, QR, and
 * placement/style/tiling/contrast settings) into an SVG overlay buffer that
 * `sharp` composites onto local images — keeping original photos 100% on-device.
 */
import { type IconNode, icons as lucideIcons } from 'lucide'
import qrcode from 'qrcode-generator'

import {
  type Anchor,
  type Contrast,
  resolveTextTokens,
  type Shape,
  type TextTokenContext,
  type WatermarkSpec,
} from '../../../src/shared/watermark'
import { MCP_COLOR, MCP_HASH, MCP_RENDER } from './constants'

const XML_ESCAPE: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

const LIGHT_INK = '#ffffff'
const DARK_INK = '#111827'
const LUMINANCE_THRESHOLD = 0.52
const QR_MARGIN_MODULES = 2
const TILE_GRID_PADDING = 2
const MIN_TILE_STEP_PX = 40

function escapeXml(value: string): string {
  return value.replaceAll(/[&<>"']/g, (char) => XML_ESCAPE[char] ?? char)
}

/** Parses a `#rrggbb` hex string into normalized `[0, 1]` RGB channels. */
export function parseHexRgbUnit(hex: string): {
  readonly red: number
  readonly green: number
  readonly blue: number
} {
  return {
    red:
      Number.parseInt(hex.slice(MCP_COLOR.redStart, MCP_COLOR.redEnd), MCP_COLOR.hexRadix) /
      MCP_COLOR.channelMax,
    green:
      Number.parseInt(hex.slice(MCP_COLOR.greenStart, MCP_COLOR.greenEnd), MCP_COLOR.hexRadix) /
      MCP_COLOR.channelMax,
    blue:
      Number.parseInt(hex.slice(MCP_COLOR.blueStart, MCP_COLOR.blueEnd), MCP_COLOR.hexRadix) /
      MCP_COLOR.channelMax,
  }
}

function hexLuminance(hex: string): number {
  const { red, green, blue } = parseHexRgbUnit(hex)
  return (
    MCP_COLOR.luminanceRed * red + MCP_COLOR.luminanceGreen * green + MCP_COLOR.luminanceBlue * blue
  )
}

export interface ResolvedInk {
  readonly fill: string
  readonly outline: string
  readonly outlineStrength: number
  readonly backdropFill: string
}

/** Resolves ink, outline, and backdrop colors from contrast settings and background luminance. */
export function resolveContrastInk(
  contrast: Contrast,
  backgroundLuminance: number = MCP_COLOR.adaptiveBrightnessThreshold,
): ResolvedInk {
  if (contrast.mode === 'colour') {
    const isLightInk = hexLuminance(contrast.colour) >= LUMINANCE_THRESHOLD
    return {
      fill: contrast.colour,
      outline: isLightInk ? DARK_INK : LIGHT_INK,
      outlineStrength: contrast.outline,
      backdropFill: isLightInk ? DARK_INK : LIGHT_INK,
    }
  }
  const isLightInk =
    contrast.mode === 'manual'
      ? contrast.variant === 'light'
      : backgroundLuminance < LUMINANCE_THRESHOLD
  const outlineStrength = contrast.mode === 'manual' ? contrast.outline : MCP_COLOR.contrastMidpoint
  return {
    fill: isLightInk ? LIGHT_INK : DARK_INK,
    outline: isLightInk ? DARK_INK : LIGHT_INK,
    outlineStrength,
    backdropFill: isLightInk ? DARK_INK : LIGHT_INK,
  }
}

export interface MarkPlacementBox {
  readonly cx: number
  readonly cy: number
  readonly width: number
  readonly height: number
}

function anchorCoordinates(
  anchor: Anchor,
  canvasWidth: number,
  canvasHeight: number,
  markWidth: number,
  markHeight: number,
  marginPx: number,
): { readonly cx: number; readonly cy: number } {
  const minX = marginPx + markWidth / 2
  const maxX = Math.max(minX, canvasWidth - marginPx - markWidth / 2)
  const minY = marginPx + markHeight / 2
  const maxY = Math.max(minY, canvasHeight - marginPx - markHeight / 2)
  const midX = canvasWidth / 2
  const midY = canvasHeight / 2

  let cx = midX
  if (anchor.endsWith('left')) cx = minX
  else if (anchor.endsWith('right')) cx = maxX

  let cy = midY
  if (anchor.startsWith('top')) cy = minY
  else if (anchor.startsWith('bottom')) cy = maxY

  return { cx, cy }
}

/** Deterministic anchor choice for random placement using the photo's filename seed. */
function seededRandomUnit(seed: string): number {
  let hash: number = MCP_HASH.fnvOffsetBasis
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.codePointAt(index) ?? 0
    hash = Math.imul(hash, MCP_HASH.fnvPrime)
  }
  return (hash >>> 0) / MCP_HASH.uint32Max
}

/** Computes mark center and bounding box inside a target canvas. */
export function resolveMarkPlacement(
  spec: WatermarkSpec,
  canvasWidth: number,
  canvasHeight: number,
  markWidth: number,
  markHeight: number,
  seed = 'lumafoil',
): MarkPlacementBox {
  const marginPx = Math.min(canvasWidth, canvasHeight) * spec.style.margin
  const { placement } = spec
  switch (placement.mode) {
    case 'anchor': {
      const { cx, cy } = anchorCoordinates(
        placement.anchor,
        canvasWidth,
        canvasHeight,
        markWidth,
        markHeight,
        marginPx,
      )
      return { cx, cy, width: markWidth, height: markHeight }
    }
    case 'custom': {
      return {
        cx: placement.x * canvasWidth,
        cy: placement.y * canvasHeight,
        width: markWidth,
        height: markHeight,
      }
    }
    case 'random': {
      const unitX = seededRandomUnit(`${seed}:x`)
      const unitY = seededRandomUnit(`${seed}:y`)
      const base = anchorCoordinates(
        'bottom-right',
        canvasWidth,
        canvasHeight,
        markWidth,
        markHeight,
        marginPx,
      )
      const jitterX = (unitX * 2 - 1) * placement.jitter * canvasWidth
      const jitterY = (unitY * 2 - 1) * placement.jitter * canvasHeight
      return {
        cx: Math.max(marginPx, Math.min(canvasWidth - marginPx, base.cx + jitterX)),
        cy: Math.max(marginPx, Math.min(canvasHeight - marginPx, base.cy + jitterY)),
        width: markWidth,
        height: markHeight,
      }
    }
    case 'smart': {
      const { cx, cy } = anchorCoordinates(
        'bottom-right',
        canvasWidth,
        canvasHeight,
        markWidth,
        markHeight,
        marginPx,
      )
      return { cx, cy, width: markWidth, height: markHeight }
    }
  }
}

function shapePath(shape: Shape, width: number, height: number): string {
  const hw = width / 2
  const hh = height / 2
  switch (shape) {
    case 'rectangle': {
      return `<rect x="${String(-hw)}" y="${String(-hh)}" width="${String(width)}" height="${String(height)}" />`
    }
    case 'rounded-rectangle': {
      const rx = Math.min(width, height) * MCP_RENDER.roundedRectRadiusRatio
      return `<rect x="${String(-hw)}" y="${String(-hh)}" width="${String(width)}" height="${String(height)}" rx="${String(rx)}" />`
    }
    case 'ellipse': {
      return `<ellipse cx="0" cy="0" rx="${String(hw)}" ry="${String(hh)}" />`
    }
    case 'line': {
      return `<line x1="${String(-hw)}" y1="0" x2="${String(hw)}" y2="0" stroke-linecap="round" />`
    }
    case 'triangle': {
      return `<polygon points="0,${String(-hh)} ${String(hw)},${String(hh)} ${String(-hw)},${String(hh)}" />`
    }
    case 'diamond': {
      return `<polygon points="0,${String(-hh)} ${String(hw)},0 0,${String(hh)} ${String(-hw)},0" />`
    }
    case 'star': {
      const points: string[] = []
      for (let i = 0; i < MCP_RENDER.starVertexCount; i += 1) {
        const angle = (Math.PI / MCP_RENDER.starPoints) * i - Math.PI / 2
        const radius = i % 2 === 0 ? 1 : MCP_RENDER.starInnerRadiusRatio
        points.push(
          `${String(Math.cos(angle) * hw * radius)},${String(Math.sin(angle) * hh * radius)}`,
        )
      }
      return `<polygon points="${points.join(' ')}" />`
    }
    default: {
      const rx = Math.min(width, height) * MCP_RENDER.lineHeightRatio
      return `<rect x="${String(-hw)}" y="${String(-hh)}" width="${String(width)}" height="${String(height)}" rx="${String(rx)}" />`
    }
  }
}

function tileCenters(
  canvasWidth: number,
  canvasHeight: number,
  markWidth: number,
  markHeight: number,
  spacing: number,
): readonly { readonly cx: number; readonly cy: number }[] {
  const stepX = Math.max(markWidth * (1 + spacing), MIN_TILE_STEP_PX)
  const stepY = Math.max(markHeight * (1 + spacing), MIN_TILE_STEP_PX)
  const centers: { readonly cx: number; readonly cy: number }[] = []
  for (
    let row = -TILE_GRID_PADDING;
    row * stepY < canvasHeight + stepY * TILE_GRID_PADDING;
    row += 1
  ) {
    const offset = row % 2 === 0 ? 0 : stepX / 2
    for (
      let col = -TILE_GRID_PADDING;
      col * stepX < canvasWidth + stepX * TILE_GRID_PADDING;
      col += 1
    ) {
      centers.push({ cx: col * stepX + offset, cy: row * stepY })
    }
  }
  return centers
}

function resolveTextStrokeWidth(effect: string, fontSize: number, outlineStrength: number): number {
  if (effect === 'outline') {
    return Math.max(MCP_RENDER.minStrokeWidth, fontSize * MCP_RENDER.strokeScaleRatio)
  }
  if (outlineStrength > 0) {
    return fontSize * MCP_RENDER.strokeSmallRatio * outlineStrength
  }
  return 0
}

const LUCIDE_ICON_MAP: Readonly<Record<string, IconNode>> = lucideIcons

function kebabToPascal(name: string): string {
  return name
    .split('-')
    .filter((segment) => segment.length > 0)
    .map((segment) => `${segment.slice(0, 1).toUpperCase()}${segment.slice(1)}`)
    .join('')
}

function renderLucideIconMarkup(name: string, targetSize: number, color: string): string {
  const pascal = kebabToPascal(name)
  const node = Object.hasOwn(LUCIDE_ICON_MAP, pascal) ? LUCIDE_ICON_MAP[pascal] : undefined
  if (node === undefined) {
    throw new Error(`Unknown icon symbol "${name}".`)
  }
  const elements = node
    .map(([tag, attrs]) => {
      const serialized = Object.entries(attrs)
        .filter((entry): entry is [string, string | number] => entry[1] !== undefined)
        .map(([key, value]) => `${escapeXml(key)}="${escapeXml(String(value))}"`)
        .join(' ')
      return `<${escapeXml(tag)} ${serialized} />`
    })
    .join('')
  const scale = targetSize / MCP_RENDER.lucideViewBoxSize
  const half = MCP_RENDER.lucideViewBoxSize / 2
  return `<g transform="scale(${String(scale)}) translate(${String(-half)}, ${String(-half)})" fill="none" stroke="${color}" stroke-width="${String(MCP_RENDER.lucideStrokeWidth)}" stroke-linecap="round" stroke-linejoin="round">${elements}</g>`
}

function renderSymbolMarkup(
  spec: Extract<WatermarkSpec, { kind: 'symbol' }>,
  targetWidth: number,
  color: string,
): string {
  switch (spec.symbol.type) {
    case 'glyph': {
      const size = targetWidth * MCP_RENDER.svgBadgeOpacity
      return `<text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-family="${escapeXml(spec.symbol.fontFamily)}, sans-serif" font-size="${String(size)}" fill="${color}">${escapeXml(spec.symbol.glyph)}</text>`
    }
    case 'icon': {
      return renderLucideIconMarkup(spec.symbol.name, targetWidth, color)
    }
    case 'sticker': {
      throw new Error(
        `Sticker symbol "${spec.symbol.id}" is not supported by the local CLI renderer. Use a text, shape, glyph, icon, logo, or QR preset, or export in Lumafoil web.`,
      )
    }
  }
}

export interface RenderSvgOverlayOptions {
  readonly spec: WatermarkSpec
  readonly canvasWidth: number
  readonly canvasHeight: number
  readonly backgroundLuminance?: number | undefined
  readonly tokenContext?: TextTokenContext | undefined
}

/**
 * Renders a non-image `WatermarkSpec` (`text`, `shape`, `symbol`, or `qr`) as a
 * full-canvas transparent SVG buffer ready for `sharp.composite`.
 */
export function renderWatermarkSvgOverlay(options: RenderSvgOverlayOptions): Buffer {
  const { spec, canvasWidth, canvasHeight } = options
  if (spec.kind === 'image') {
    throw new Error(
      'Image watermarks are composited directly from logo bytes, not via SVG overlay.',
    )
  }
  const ink = resolveContrastInk(spec.contrast, options.backgroundLuminance)
  const targetWidth = Math.max(MCP_RENDER.defaultShapeStrokeBase, canvasWidth * spec.style.scale)
  let markWidth: number
  let markHeight: number
  let innerMarkup: string

  switch (spec.kind) {
    case 'text': {
      const resolvedText =
        options.tokenContext === undefined
          ? spec.text
          : resolveTextTokens(spec.text, options.tokenContext)
      const lines = resolvedText.split('\n')
      const longestChars = Math.max(...lines.map((line) => line.length), 1)
      const fontSize = Math.max(
        MCP_RENDER.minSvgFontPx,
        Math.min(
          canvasHeight * MCP_RENDER.textBaselineRatio,
          targetWidth / Math.max(longestChars * MCP_RENDER.textWidthFactor, 1),
        ),
      )
      const lineHeight = fontSize * MCP_RENDER.textLineHeightRatio
      markWidth = targetWidth
      markHeight = lines.length * lineHeight
      const strokeWidth = resolveTextStrokeWidth(spec.effect, fontSize, ink.outlineStrength)
      const textFill = spec.effect === 'outline' ? 'none' : ink.fill
      const strokeColor = spec.effect === 'outline' ? ink.fill : ink.outline
      const padX = fontSize * MCP_RENDER.svgShadowBlurRatio
      const padY = fontSize * MCP_RENDER.svgShadowDxRatio
      const backdrop = spec.style.backdrop.enabled
        ? `<rect x="${String(-markWidth / 2 - padX)}" y="${String(-markHeight / 2 - padY)}" width="${String(markWidth + padX * 2)}" height="${String(markHeight + padY * 2)}" rx="${String(padY)}" fill="${ink.backdropFill}" fill-opacity="${String(spec.style.backdrop.opacity)}" />`
        : ''
      const startY = -((lines.length - 1) * lineHeight) / 2
      const tspans = lines
        .map(
          (line, index) =>
            `<text x="0" y="${String(startY + index * lineHeight)}" text-anchor="middle" dominant-baseline="central" font-family="${escapeXml(spec.fontFamily)}, sans-serif" font-size="${String(fontSize)}" font-weight="${String(spec.fontWeight)}" letter-spacing="${String(spec.letterSpacing)}em" fill="${textFill}" stroke="${strokeColor}" stroke-width="${String(strokeWidth)}" paint-order="stroke fill">${escapeXml(line)}</text>`,
        )
        .join('')
      innerMarkup = `${backdrop}${tspans}`
      break
    }
    case 'shape': {
      markWidth = targetWidth
      markHeight = Math.max(MCP_RENDER.svgMinCornerRadius, targetWidth / spec.aspect)
      const fill = spec.fill.enabled ? spec.fill.colour : 'none'
      const fillOpacity = spec.fill.enabled ? spec.fill.opacity : 0
      const strokeWidth = Math.min(markWidth, markHeight) * spec.stroke.width
      const stroke = strokeWidth > 0 ? (spec.stroke.colour ?? ink.fill) : 'none'
      innerMarkup = `<g fill="${fill}" fill-opacity="${String(fillOpacity)}" stroke="${stroke}" stroke-width="${String(strokeWidth)}">${shapePath(spec.shape, markWidth, markHeight)}</g>`
      break
    }
    case 'symbol': {
      markWidth = targetWidth
      markHeight = targetWidth
      innerMarkup = renderSymbolMarkup(spec, targetWidth, ink.fill)
      break
    }
    case 'qr': {
      const qr = qrcode(0, 'M')
      qr.addData(spec.content)
      qr.make()
      const count = qr.getModuleCount()
      const totalModules = count + QR_MARGIN_MODULES * 2
      const cell = targetWidth / totalModules
      const rects: string[] = [
        `<rect x="${String(-targetWidth / 2)}" y="${String(-targetWidth / 2)}" width="${String(targetWidth)}" height="${String(targetWidth)}" fill="${LIGHT_INK}" />`,
      ]
      for (let row = 0; row < count; row += 1) {
        for (let col = 0; col < count; col += 1) {
          if (!qr.isDark(row, col)) continue
          const x = -targetWidth / 2 + (col + QR_MARGIN_MODULES) * cell
          const y = -targetWidth / 2 + (row + QR_MARGIN_MODULES) * cell
          rects.push(
            `<rect x="${String(x)}" y="${String(y)}" width="${String(cell)}" height="${String(cell)}" fill="${DARK_INK}" />`,
          )
        }
      }
      markWidth = targetWidth
      markHeight = targetWidth
      innerMarkup = rects.join('')
      break
    }
  }

  const centers = spec.style.tiling.enabled
    ? tileCenters(canvasWidth, canvasHeight, markWidth, markHeight, spec.style.tiling.spacing)
    : [
        resolveMarkPlacement(
          spec,
          canvasWidth,
          canvasHeight,
          markWidth,
          markHeight,
          options.tokenContext?.fileName,
        ),
      ]

  const angle = -spec.style.rotation
  const instances = centers
    .map(
      ({ cx, cy }) =>
        `<g transform="translate(${String(cx)}, ${String(cy)}) rotate(${String(angle)})" opacity="${String(spec.style.opacity)}">${innerMarkup}</g>`,
    )
    .join('')

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${String(canvasWidth)}" height="${String(canvasHeight)}" viewBox="0 0 ${String(canvasWidth)} ${String(canvasHeight)}">${instances}</svg>`
  return Buffer.from(svg, 'utf8')
}
