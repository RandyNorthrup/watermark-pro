import { describe, expect, it } from 'vitest'

import { IDENTITY_ORIENTATION } from '../../shared/adjustments'
import { frameOffset, fullFrameCrop, transformedOutputSize } from './output-size'

const SOURCE = { width: 400, height: 200 }

describe('transformedOutputSize', () => {
  it('is the source size with no transform', () => {
    expect(transformedOutputSize(SOURCE, undefined)).toEqual(SOURCE)
    expect(transformedOutputSize(SOURCE, {})).toEqual(SOURCE)
  })

  it('swaps sides for a quarter turn and uses the crop when there is one', () => {
    const turned = { ...IDENTITY_ORIENTATION, turns: 1 as const }
    expect(transformedOutputSize(SOURCE, { orientation: turned })).toEqual({
      width: 200,
      height: 400,
    })
    expect(transformedOutputSize(SOURCE, { crop: { x: 5, y: 5, width: 120, height: 80 } })).toEqual(
      { width: 120, height: 80 },
    )
  })

  it('applies the resize after the crop and the frame after the resize', () => {
    expect(
      transformedOutputSize(SOURCE, {
        crop: { x: 0, y: 0, width: 100, height: 100 },
        resize: { width: 300, height: 150 },
        border: { width: 0.1, colour: '#000000' },
      }),
    ).toEqual({ width: 330, height: 180 })
  })
})

describe('frameOffset', () => {
  it('is zero without a frame and a rounded share of the shorter side with one', () => {
    expect(frameOffset(SOURCE, undefined)).toBe(0)
    expect(frameOffset(SOURCE, { width: 0, colour: '#000000' })).toBe(0)
    expect(frameOffset(SOURCE, { width: 0.033, colour: '#000000' })).toBe(7)
  })
})

describe('fullFrameCrop', () => {
  it('covers the whole frame with whole pixels', () => {
    expect(fullFrameCrop(SOURCE, IDENTITY_ORIENTATION)).toEqual({ x: 0, y: 0, ...SOURCE })
  })
})
