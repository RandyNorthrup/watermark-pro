/**
 * A QR code drawn as one SVG path from the same encoder the QR mark uses.
 * Always dark modules on white with the standard four-module quiet zone, in
 * both themes, because phone cameras read inverted codes unreliably.
 */
import { useMemo } from 'react'

import { qrMatrix } from '../engine/qr'

const QUIET_ZONE_MODULES = 4

export function QrCode({
  content,
  label,
  className,
}: {
  content: string
  label: string
  className?: string
}) {
  const { side, path } = useMemo(() => {
    const matrix = qrMatrix(content)
    const commands: string[] = []
    for (let row = 0; row < matrix.size; row += 1) {
      for (let column = 0; column < matrix.size; column += 1) {
        if (matrix.isDark(row, column))
          commands.push(
            `M${String(column + QUIET_ZONE_MODULES)} ${String(row + QUIET_ZONE_MODULES)}h1v1h-1z`,
          )
      }
    }
    return { side: matrix.size + QUIET_ZONE_MODULES * 2, path: commands.join('') }
  }, [content])
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${String(side)} ${String(side)}`}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width={side} height={side} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  )
}
