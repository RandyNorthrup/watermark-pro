import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CropOverlay, type CropGesture } from './crop-overlay'
import { MarkOverlay, type MarkGesture } from './mark-overlay'

const previewSize = { width: 1000, height: 500 }
/** 4% of the shorter (250 px) display side: 10 px. */
const MARGIN = 0.04
/** Displayed at half size so every conversion is exercised. */
const displaySize = { width: 500, height: 250 }
const placement = {
  centreX: 800,
  centreY: 400,
  anchor: null,
  width: 200,
  height: 100,
  rotation: 0,
}

const animationFrames = new Map<number, FrameRequestCallback>()
let frameSequence = 0
function advanceFrame() {
  act(() => {
    const callbacks = animationFrames.values().toArray()
    animationFrames.clear()
    for (const callback of callbacks) callback(0)
  })
}

function pointer(type: string, target: Element, x: number, y: number, pointerId = 1) {
  fireEvent(
    target,
    new PointerEvent(type, { clientX: x, clientY: y, pointerId, bubbles: true, cancelable: true }),
  )
  if (type === 'pointermove') advanceFrame()
}

beforeEach(() => {
  animationFrames.clear()
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frameSequence += 1
    animationFrames.set(frameSequence, callback)
    return frameSequence
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => animationFrames.delete(id))
  // jsdom has no layout: the overlay root sits at the viewport origin.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: 500,
    bottom: 250,
    width: 500,
    height: 250,
    toJSON: () => ({}),
  })
})

afterEach(() => vi.unstubAllGlobals())

/** The mark's size as a fraction of the preview, as the editor sets it. */
const MARK_SCALE = 0.2

function renderOverlay(onGesture: (gesture: MarkGesture) => void, rotation = 0) {
  render(
    <MarkOverlay
      placement={{ ...placement, rotation }}
      previewSize={previewSize}
      displaySize={displaySize}
      margin={MARGIN}
      scale={MARK_SCALE}
      rotation={rotation}
      onGesture={onGesture}
    />,
  )
}

function pixelValue(value: string): number {
  expect(value).toMatch(/px$/)
  return Number(value.slice(0, -2))
}

describe('MarkOverlay', () => {
  it.each([
    { x: 0, y: 0, rotation: 0 },
    { x: 1, y: 1, rotation: 0 },
    { x: 0, y: 1, rotation: 45 },
    { x: 1, y: 0, rotation: -45 },
    { x: 1, y: 1, rotation: 90 },
    { x: 0, y: 0, rotation: -90 },
  ])(
    'keeps both visible controls inside the photo at $x/$y with $rotation degrees',
    ({ x, y, rotation }) => {
      render(
        <MarkOverlay
          placement={placement}
          position={{ mode: 'custom', x, y }}
          previewSize={previewSize}
          displaySize={displaySize}
          margin={MARGIN}
          scale={0.3}
          rotation={rotation}
          onGesture={vi.fn()}
        />,
      )
      const frame = screen.getByRole('group', { name: /Watermark position/ })
      act(() => frame.focus())
      const style = frame.style
      const frameWidth = pixelValue(style.width)
      const frameHeight = pixelValue(style.height)
      const frameCenter = {
        x: pixelValue(style.left) + frameWidth / 2,
        y: pixelValue(style.top) + frameHeight / 2,
      }
      const angle = (-rotation * Math.PI) / 180
      for (const name of ['Rotate watermark', 'Resize watermark']) {
        const button = screen.getByRole('button', { name })
        const width = pixelValue(button.style.width)
        const height = pixelValue(button.style.height)
        const dx = pixelValue(button.style.left) + width / 2 - frameWidth / 2
        const dy = pixelValue(button.style.top) + height / 2 - frameHeight / 2
        const center = {
          x: frameCenter.x + dx * Math.cos(angle) - dy * Math.sin(angle),
          y: frameCenter.y + dx * Math.sin(angle) + dy * Math.cos(angle),
        }
        const horizontal =
          (width * Math.abs(Math.cos(angle)) + height * Math.abs(Math.sin(angle))) / 2
        const vertical =
          (width * Math.abs(Math.sin(angle)) + height * Math.abs(Math.cos(angle))) / 2
        expect(center.x - horizontal).toBeGreaterThanOrEqual(-0.001)
        expect(center.y - vertical).toBeGreaterThanOrEqual(-0.001)
        expect(center.x + horizontal).toBeLessThanOrEqual(displaySize.width + 0.001)
        expect(center.y + vertical).toBeLessThanOrEqual(displaySize.height + 0.001)
      }
    },
  )

  it('shows selection on interaction and hides it on outside clicks, blur and Escape', () => {
    renderOverlay(vi.fn())
    const frame = screen.getByRole('group', { name: /Watermark position/ })
    expect(frame).toHaveAttribute('data-selection-visible', 'false')
    expect(screen.queryByRole('button', { name: 'Resize watermark' })).not.toBeInTheDocument()
    pointer('pointerdown', frame, 400, 200)
    pointer('pointerup', frame, 400, 200)
    expect(frame).toHaveAttribute('data-selection-visible', 'true')
    expect(screen.getByRole('button', { name: 'Resize watermark' })).toBeInTheDocument()
    fireEvent.pointerDown(document.body)
    expect(frame).toHaveAttribute('data-selection-visible', 'false')
    act(() => frame.blur())
    act(() => frame.focus())
    expect(frame).toHaveAttribute('data-selection-visible', 'true')
    fireEvent.keyDown(frame, { key: 'Escape' })
    expect(frame).toHaveAttribute('data-selection-visible', 'false')
    act(() => frame.focus())
    fireEvent.blur(frame, { relatedTarget: document.body })
    expect(frame).toHaveAttribute('data-selection-visible', 'false')
  })

  it('coalesces raw events to one frame and flushes the actual final pointer before ending', () => {
    const onGesture = vi.fn<(gesture: MarkGesture) => void>()
    renderOverlay(onGesture)
    const frame = screen.getByRole('group', { name: /Watermark position/ })
    pointer('pointerdown', frame, 400, 200)
    for (let x = 300; x <= 390; x += 1)
      fireEvent.pointerMove(frame, { pointerId: 1, clientX: x, clientY: 150, altKey: true })
    expect(onGesture).not.toHaveBeenCalled()
    advanceFrame()
    expect(onGesture).toHaveBeenCalledTimes(2)
    expect(onGesture.mock.calls[1]?.[0].patch.x).toBeCloseTo(0.78)
    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 310, clientY: 150, altKey: true })
    fireEvent.pointerUp(frame, { pointerId: 1, clientX: 320, clientY: 150, altKey: true })
    expect(onGesture.mock.calls.at(-2)?.[0]).toEqual({ phase: 'move', patch: { x: 0.64, y: 0.6 } })
    expect(onGesture.mock.calls.at(-1)?.[0]).toEqual({ phase: 'end', patch: { x: 0.64, y: 0.6 } })
    const count = onGesture.mock.calls.length
    advanceFrame()
    expect(onGesture).toHaveBeenCalledTimes(count)
  })

  it('drops a queued gesture when its object unmounts', () => {
    const onGesture = vi.fn<(gesture: MarkGesture) => void>()
    const view = render(
      <MarkOverlay
        placement={placement}
        previewSize={previewSize}
        displaySize={displaySize}
        margin={MARGIN}
        scale={0.2}
        rotation={0}
        onGesture={onGesture}
      />,
    )
    const frame = screen.getByRole('group', { name: /Watermark position/ })
    pointer('pointerdown', frame, 400, 200)
    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 310, clientY: 150 })
    view.unmount()
    advanceFrame()
    expect(onGesture).not.toHaveBeenCalled()
  })

  it('keeps moved position when a second finger begins a pinch', () => {
    const onGesture = vi.fn<(gesture: MarkGesture) => void>()
    renderOverlay(onGesture)
    const frame = screen.getByRole('group', { name: /Watermark position/ })
    pointer('pointerdown', frame, 400, 200, 1)
    pointer('pointermove', frame, 300, 150, 1)
    pointer('pointerdown', frame, 400, 150, 2)
    pointer('pointermove', frame, 410, 150, 2)
    expect(onGesture.mock.calls.at(-1)?.[0].patch.x).toBeCloseTo(305 / 500)
  })

  it('positions the frame from the placement at display scale', () => {
    renderOverlay(vi.fn())
    const frame = screen.getByRole('group', { name: /Watermark position/ })
    expect(frame).toHaveStyle({ left: '350px', top: '175px', width: '100px', height: '50px' })
  })

  it('keeps a six-pixel visual gap without changing the mark bounds, position or drag geometry', () => {
    const onGesture = vi.fn<(gesture: MarkGesture) => void>()
    renderOverlay(onGesture)
    const frame = screen.getByRole('group', { name: /Watermark position/ })
    act(() => frame.focus())
    const decoration = frame.querySelector<HTMLElement>('[data-selection-frame]')
    if (decoration === null) throw new Error('Missing visible selection decoration')
    const gap = -pixelValue(decoration.style.inset) - pixelValue(decoration.style.borderWidth)
    expect(gap).toBe(6)
    expect(frame).toHaveStyle({ left: '350px', top: '175px', width: '100px', height: '50px' })
    expect(frame.closest('[data-mark-overlay]')).toHaveClass('overflow-hidden')
    expect(onGesture).not.toHaveBeenCalled()
    fireEvent.keyDown(frame, { key: 'ArrowLeft' })
    expect(onGesture).toHaveBeenLastCalledWith({ phase: 'commit', patch: { x: 0.79, y: 0.8 } })
  })

  it.each([0.35, 1, 2])(
    'keeps screen-space clearance fixed at zoom %s without editing the mark',
    (zoom) => {
      const onGesture = vi.fn<(gesture: MarkGesture) => void>()
      const size = { width: displaySize.width * zoom, height: displaySize.height * zoom }
      render(
        <MarkOverlay
          placement={placement}
          previewSize={previewSize}
          displaySize={size}
          scale={0.2}
          rotation={0}
          margin={MARGIN}
          onGesture={onGesture}
        />,
      )
      const frame = screen.getByRole('group', { name: /Watermark position/ })
      act(() => frame.focus())
      const decoration = frame.querySelector<HTMLElement>('[data-selection-frame]')
      if (decoration === null) throw new Error('Missing visible selection decoration')
      expect(-pixelValue(decoration.style.inset) - pixelValue(decoration.style.borderWidth)).toBe(6)
      expect(pixelValue(frame.style.width)).toBeCloseTo(100 * zoom)
      expect(pixelValue(frame.style.height)).toBeCloseTo(50 * zoom)
      expect(onGesture).not.toHaveBeenCalled()
    },
  )

  it('drags to move and reports the centre as fractions', () => {
    const gestures: MarkGesture[] = []
    renderOverlay((gesture) => {
      gestures.push(gesture)
    })
    const frame = screen.getByRole('group', { name: /Watermark position/ })
    pointer('pointerdown', frame, 400, 200)
    pointer('pointermove', frame, 300, 150)
    pointer('pointermove', frame, 900, 150, 2)
    pointer('pointerup', frame, 300, 150)
    expect(gestures.map((gesture) => gesture.phase)).toEqual(['start', 'move', 'end'])
    expect(gestures[1]?.patch.x).toBeCloseTo((400 - 100) / 500)
    expect(gestures[1]?.patch.y).toBeCloseTo((200 - 50) / 250)
  })

  it('scales from the corner handle and rotates from the top handle', () => {
    const gestures: MarkGesture[] = []
    renderOverlay((gesture) => {
      gestures.push(gesture)
    }, 10)
    act(() => screen.getByRole('group', { name: /Watermark position/ }).focus())
    const resize = screen.getByRole('button', { name: 'Resize watermark' })
    // Centre is at (400, 200) on screen; start 100px away, end 150px away.
    pointer('pointerdown', resize, 500, 200)
    pointer('pointermove', resize, 550, 200)
    pointer('pointerup', resize, 550, 200)
    expect(gestures[1]?.patch.scale).toBeCloseTo(0.3)

    const rotate = screen.getByRole('button', { name: 'Rotate watermark' })
    pointer('pointerdown', rotate, 400, 100)
    // A quarter turn clockwise on screen is -90° of counter-clockwise rotation.
    pointer('pointermove', rotate, 500, 200)
    pointer('pointerup', rotate, 500, 200)
    expect(gestures.at(-2)?.patch.rotation).toBeCloseTo(10 - 90)
  })

  it('snaps a dragged centre to the middle, thirds and margins, shows guides, and frees it with Alt', () => {
    const gestures: MarkGesture[] = []
    renderOverlay((gesture) => {
      gestures.push(gesture)
    })
    const frame = screen.getByRole('group', { name: /Watermark position/ })
    // Centre starts at (400, 200); 146px left lands at 254, within reach of the 250 middle line.
    pointer('pointerdown', frame, 400, 200)
    pointer('pointermove', frame, 254, 200)
    expect(gestures.at(-1)?.patch.x).toBeCloseTo(0.5)
    expect(gestures.at(-1)?.patch.y).toBeCloseTo(0.8)
    expect(document.querySelector('[data-snap-guide="x"]')).not.toBeNull()
    expect(document.querySelector('[data-snap-guide="y"]')).toBeNull()
    // The bottom margin line for a 50px-tall mark on a 250px preview is at 215.
    pointer('pointermove', frame, 254, 210)
    expect(gestures.at(-1)?.patch.y).toBeCloseTo(215 / 250)
    expect(document.querySelector('[data-snap-guide="y"]')).not.toBeNull()
    // Alt places it exactly where the pointer is.
    fireEvent(
      frame,
      new PointerEvent('pointermove', {
        clientX: 254,
        clientY: 210,
        pointerId: 1,
        altKey: true,
        bubbles: true,
      }),
    )
    advanceFrame()
    expect(gestures.at(-1)?.patch.x).toBeCloseTo(254 / 500)
    expect(gestures.at(-1)?.patch.y).toBeCloseTo(210 / 250)
    expect(document.querySelector('[data-snap-guide]')).toBeNull()
    pointer('pointerup', frame, 254, 210)
    expect(gestures.at(-1)?.phase).toBe('end')
    expect(document.querySelector('[data-snap-guide]')).toBeNull()
  })

  it('pinches with two fingers to move, scale and rotate in one gesture', () => {
    const gestures: MarkGesture[] = []
    renderOverlay((gesture) => {
      gestures.push(gesture)
    })
    const frame = screen.getByRole('group', { name: /Watermark position/ })
    // Two fingers 100px apart, level, centred on the mark at (400, 200).
    pointer('pointerdown', frame, 350, 200, 1)
    pointer('pointerdown', frame, 450, 200, 2)
    // The first finger slides left: 150px apart, midpoint 25px left of where it started.
    pointer('pointermove', frame, 300, 200, 1)
    expect(gestures.map((gesture) => gesture.phase)).toEqual(['start', 'move'])
    expect(gestures[1]?.patch).toEqual({
      x: expect.closeTo(0.75, 5) as number,
      y: expect.closeTo(0.81, 5) as number,
      scale: expect.closeTo(0.3, 5) as number,
      rotation: expect.closeTo(0, 5) as number,
    })
    // The second finger drops below: the pair now spans 45° clockwise on screen.
    pointer('pointermove', frame, 450, 350, 2)
    expect(gestures[2]?.patch.rotation).toBeCloseTo(-45)
    expect(gestures[2]?.patch.scale).toBeCloseTo((0.2 * Math.hypot(150, 150)) / 100)
    // A third pointer that was never part of the gesture changes nothing.
    pointer('pointermove', frame, 10, 10, 3)
    pointer('pointerup', frame, 10, 10, 3)
    expect(gestures).toHaveLength(3)
    pointer('pointerup', frame, 450, 350, 2)
    expect(gestures.at(-1)?.phase).toBe('move')
    // Continue dragging with the remaining finger without making another history step.
    pointer('pointermove', frame, 320, 200, 1)
    // Rotated width is 225px: its rightmost legal centre is 387.5 / 500.
    expect(gestures.at(-1)?.patch.x).toBeCloseTo(0.775)
    expect(gestures).toHaveLength(4)
    pointer('pointerup', frame, 320, 200, 1)
    expect(gestures.at(-1)?.phase).toBe('end')
    expect(gestures.filter((gesture) => gesture.phase === 'start')).toHaveLength(1)
  })

  it('selects on a tap without moving, snapping or recording a gesture', () => {
    const gestures: MarkGesture[] = []
    renderOverlay((gesture) => {
      gestures.push(gesture)
    })
    const frame = screen.getByRole('group', { name: /Watermark position/ })
    pointer('pointerdown', frame, 400, 200, 1)
    pointer('pointermove', frame, 401, 201, 1)
    pointer('pointerup', frame, 401, 201, 1)
    expect(gestures).toEqual([])
  })

  it('allows a second finger to turn a handle gesture into the same continuous pinch', () => {
    const gestures: MarkGesture[] = []
    renderOverlay((gesture) => {
      gestures.push(gesture)
    })
    const frame = screen.getByRole('group', { name: /Watermark position/ })
    act(() => screen.getByRole('group', { name: /Watermark position/ }).focus())
    const resize = screen.getByRole('button', { name: 'Resize watermark' })
    pointer('pointerdown', resize, 500, 200, 1)
    pointer('pointerdown', frame, 350, 200, 2)
    pointer('pointermove', frame, 300, 200, 2)
    pointer('pointermove', resize, 550, 200, 1)
    expect(gestures.map((gesture) => gesture.phase)).toEqual(['start', 'move', 'move'])
    expect(gestures.at(-1)?.patch.scale).toBeCloseTo(1 / 3)
  })

  it('nudges, resizes and rotates from the keyboard as discrete commits', () => {
    const gestures: MarkGesture[] = []
    renderOverlay((gesture) => {
      gestures.push(gesture)
    }, 0)
    const frame = screen.getByRole('group', { name: /Watermark position/ })
    fireEvent.keyDown(frame, { key: 'ArrowLeft' })
    fireEvent.keyDown(frame, { key: 'ArrowDown', shiftKey: true })
    fireEvent.keyDown(frame, { key: '+' })
    fireEvent.keyDown(frame, { key: '-' })
    fireEvent.keyDown(frame, { key: ']' })
    fireEvent.keyDown(frame, { key: 'a' })
    expect(gestures).toHaveLength(5)
    expect(gestures.every((gesture) => gesture.phase === 'commit')).toBe(true)
    expect(gestures[0]?.patch.x).toBeCloseTo(0.79)
    expect(gestures[0]?.patch.y).toBeCloseTo(0.8)
    expect(gestures[1]?.patch.x).toBeCloseTo(0.8)
    expect(gestures[1]?.patch.y).toBeCloseTo(0.85)
    expect(gestures[2]?.patch.scale).toBeCloseTo(0.21)
    expect(gestures[3]?.patch.scale).toBeCloseTo(0.2 / 1.05)
    expect(gestures[4]?.patch.rotation).toBe(5)
  })

  it('renders nothing until the image has a size', () => {
    const { container } = render(
      <MarkOverlay
        placement={placement}
        previewSize={previewSize}
        displaySize={{ width: 0, height: 0 }}
        scale={0.2}
        rotation={0}
        margin={MARGIN}
        onGesture={vi.fn()}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})

describe('CropOverlay', () => {
  const source = { width: 2000, height: 1000 }
  const crop = { x: 400, y: 200, width: 800, height: 400 }

  function renderCrop(onGesture: (gesture: CropGesture) => void, ratio: number | null = null) {
    render(
      <CropOverlay
        crop={crop}
        source={source}
        displaySize={displaySize}
        ratio={ratio}
        onGesture={onGesture}
      />,
    )
  }

  it('draws the frame at display scale and moves it in source pixels', () => {
    const gestures: CropGesture[] = []
    renderCrop((gesture) => {
      gestures.push(gesture)
    })
    const frame = screen.getByRole('group', { name: /Crop area/ })
    expect(frame).toHaveStyle({ left: '100px', top: '50px', width: '200px', height: '100px' })
    pointer('pointerdown', frame, 150, 75)
    pointer('pointermove', frame, 175, 60)
    pointer('pointerup', frame, 175, 60)
    expect(gestures.map((gesture) => gesture.phase)).toEqual(['start', 'move', 'end'])
    // 25 display px = 100 source px; -15 display px = -60 source px.
    expect(gestures[1]?.crop).toEqual({ x: 500, y: 140, width: 800, height: 400 })
  })

  it('resizes from a handle, keeping a locked ratio', () => {
    const gestures: CropGesture[] = []
    renderCrop((gesture) => {
      gestures.push(gesture)
    }, 2)
    const handle = screen.getByRole('button', { name: 'Resize crop from the bottom right corner' })
    pointer('pointerdown', handle, 300, 150)
    pointer('pointermove', handle, 350, 150)
    pointer('pointerup', handle, 350, 150)
    const resized = gestures[1]?.crop
    expect(resized).toEqual({ x: 400, y: 200, width: 1000, height: 500 })
  })

  it('nudges with the arrow keys', () => {
    const gestures: CropGesture[] = []
    renderCrop((gesture) => {
      gestures.push(gesture)
    })
    const frame = screen.getByRole('group', { name: /Crop area/ })
    fireEvent.keyDown(frame, { key: 'ArrowRight' })
    fireEvent.keyDown(frame, { key: 'ArrowUp', shiftKey: true })
    fireEvent.keyDown(frame, { key: 'Enter' })
    expect(gestures).toHaveLength(2)
    expect(gestures[0]).toEqual({
      phase: 'commit',
      crop: { x: 420, y: 200, width: 800, height: 400 },
    })
    expect(gestures[1]?.crop).toEqual({ x: 400, y: 150, width: 800, height: 400 })
  })
})
