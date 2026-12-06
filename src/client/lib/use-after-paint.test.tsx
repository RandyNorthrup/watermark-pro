import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useHasPainted, useIsIdle } from './use-after-paint'

function PaintProbe() {
  const isPainted = useHasPainted()
  return <p>{isPainted ? 'painted' : 'pending'}</p>
}

function IdleProbe() {
  const isIdle = useIsIdle()
  return <p>{isIdle ? 'idle' : 'busy'}</p>
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useHasPainted', () => {
  it('stays false on initial render and flips true after a frame and task', async () => {
    render(<PaintProbe />)
    expect(screen.getByText('pending')).toBeInTheDocument()
    expect(await screen.findByText('painted')).toBeInTheDocument()
  })
})

describe('useIsIdle', () => {
  it('uses requestIdleCallback when available and cancels it on unmount', async () => {
    let scheduled: (() => void) | undefined
    const requestIdle = vi.fn((callback: () => void) => {
      scheduled = callback
      return 42
    })
    const cancelIdle = vi.fn()
    vi.stubGlobal('requestIdleCallback', requestIdle)
    vi.stubGlobal('cancelIdleCallback', cancelIdle)

    const { unmount } = render(<IdleProbe />)
    expect(screen.getByText('busy')).toBeInTheDocument()
    await waitFor(() => expect(requestIdle).toHaveBeenCalledTimes(1))
    unmount()
    expect(cancelIdle).toHaveBeenCalledWith(42)

    render(<IdleProbe />)
    await waitFor(() => expect(requestIdle).toHaveBeenCalledTimes(2))
    scheduled?.()
    expect(await screen.findByText('idle')).toBeInTheDocument()
  })

  it('waits for window load before scheduling idle work while the document is still loading', async () => {
    const requestIdle = vi.fn(() => 7)
    const cancelIdle = vi.fn()
    vi.stubGlobal('requestIdleCallback', requestIdle)
    vi.stubGlobal('cancelIdleCallback', cancelIdle)
    const readyState = vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive')
    try {
      const { unmount } = render(<IdleProbe />)
      expect(screen.getByText('busy')).toBeInTheDocument()
      expect(requestIdle).not.toHaveBeenCalled()
      window.dispatchEvent(new Event('load'))
      await waitFor(() => expect(requestIdle).toHaveBeenCalledTimes(1))
      unmount()
      expect(cancelIdle).toHaveBeenCalledWith(7)
    } finally {
      readyState.mockRestore()
    }
  })

  it('falls back to a timer when requestIdleCallback is unavailable', async () => {
    vi.stubGlobal('requestIdleCallback', undefined)
    vi.stubGlobal('cancelIdleCallback', undefined)
    render(<IdleProbe />)
    expect(screen.getByText('busy')).toBeInTheDocument()
    expect(await screen.findByText('idle')).toBeInTheDocument()
  })
})
