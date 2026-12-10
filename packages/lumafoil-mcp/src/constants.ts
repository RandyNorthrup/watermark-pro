/**
 * Named tunables and geometry constants for `@lumafoil/mcp` on-device image,
 * SVG, and PDF watermarking and tool schemas.
 */
export const MCP_SHARE_EXPIRY_DAYS = {
  day: 1,
  week: 7,
  month: 30,
} as const

export type McpShareExpiryDays = (typeof MCP_SHARE_EXPIRY_DAYS)[keyof typeof MCP_SHARE_EXPIRY_DAYS]

export const MCP_COLOR = {
  hexRadix: 16,
  channelMax: 255,
  redStart: 1,
  redEnd: 3,
  greenStart: 3,
  greenEnd: 5,
  blueStart: 5,
  blueEnd: 7,
  luminanceRed: 0.2126,
  luminanceGreen: 0.7152,
  luminanceBlue: 0.0722,
  rgbaChannels: 4,
  adaptiveBrightnessThreshold: 0.35,
  contrastMidpoint: 0.45,
  pillDarkRed: 0.07,
  pillDarkGreen: 0.09,
  pillDarkBlue: 0.15,
} as const

export const MCP_HASH = {
  fnvOffsetBasis: 2_166_136_261,
  fnvPrime: 16_777_619,
  uint32Max: 4_294_967_295,
} as const

export const MCP_RENDER = {
  minLogoSizePx: 16,
  minFontPx: 10,
  minSvgFontPx: 12,
  defaultShapeStrokeBase: 24,
  defaultPdfStrokeBase: 24,
  minStrokeWidth: 1.5,
  strokeScaleRatio: 0.06,
  strokeSmallRatio: 0.04,
  textLineHeightRatio: 1.25,
  textWidthFactor: 0.58,
  textBaselineRatio: 0.25,
  textTopOffsetRatio: 0.15,
  textShadowOffsetPx: 3,
  pdfMinMarkRatio: 0.28,
  pdfBoldThreshold: 600,
  pdfMinPillRadius: 8,
  pdfPillOpacity: 0.85,
  pdfFallbackFontPx: 14,
  pdfFallbackWidthFactor: 0.6,
  pdfFallbackPadding: 8,
  pdfFallbackOffset: 3,
  svgBadgeOpacity: 0.85,
  svgShadowBlurRatio: 0.35,
  svgShadowDxRatio: 0.25,
  svgShadowOpacity: 0.7,
  svgHaloBlurRatio: 0.5,
  svgHaloOffsetRatio: 0.25,
  svgMinCornerRadius: 8,
  roundedRectRadiusRatio: 0.18,
  starVertexCount: 10,
  starPoints: 5,
  starInnerRadiusRatio: 0.42,
  lineHeightRatio: 0.12,
  symbolViewBoxSize: 40,
  lucideViewBoxSize: 24,
  lucideStrokeWidth: 2,
  pdfOverlayScale: 2,
} as const

export const MCP_SERVER_INFO = {
  name: 'lumafoil',
  version: '1.0.0',
  defaultApiUrl: 'https://lumafoil.com',
} as const
