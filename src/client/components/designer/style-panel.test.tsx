import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { DEFAULT_TEXT_SPEC, type WatermarkSpec } from '../../../shared/watermark'
import { blankSpec, defaultSpecFor } from '../../lib/spec-edit'
import { EMOJI_FONT_STACK } from '../../symbols/emoji-font'
import { StylePanel } from './style-panel'

const EMOJI_HINT = /Emoji keep their own colors/

function symbolSpec(fontFamily: string): WatermarkSpec {
  const spec = defaultSpecFor('symbol', blankSpec())
  if (spec.kind !== 'symbol') throw new Error('Expected a symbol spec.')
  return { ...spec, symbol: { type: 'glyph', glyph: '😀', fontFamily } }
}

describe('StylePanel emoji hint', () => {
  it('explains that emoji keep their colours and only the outline takes the ink', () => {
    render(<StylePanel spec={symbolSpec(EMOJI_FONT_STACK)} onChange={vi.fn()} />)
    expect(screen.getByText(EMOJI_HINT)).toBeVisible()
  })

  it('says nothing for text or for glyphs drawn in a text font', () => {
    const { rerender } = render(<StylePanel spec={DEFAULT_TEXT_SPEC} onChange={vi.fn()} />)
    expect(screen.queryByText(EMOJI_HINT)).toBeNull()
    rerender(<StylePanel spec={symbolSpec('Inter')} onChange={vi.fn()} />)
    expect(screen.queryByText(EMOJI_HINT)).toBeNull()
  })
})
