import { startTransition, useEffect, useState } from 'react'

/** Fallback delay before non-critical background shell work runs without `requestIdleCallback`. */
const IDLE_FALLBACK_DELAY_MS = 150
/** Upper bound so background offline preparation and tour checks always start promptly. */
const IDLE_CALLBACK_TIMEOUT_MS = 1500

interface IdleScheduler {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number
  cancelIdleCallback?: (handle: number) => void
}

/**
 * True once the browser has painted the first frame, set inside a React
 * transition so deferred tools yield between components rather than blocking
 * input on a phone (PLAN.md §5.5).
 */
export function useHasPainted(): boolean {
  const [isPainted, setPainted] = useState(false)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => {
        startTransition(() => {
          setPainted(true)
        })
      }, 0)
    })
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [])
  return isPainted
}

/**
 * True once the first frame has painted and the main thread has an idle window.
 * Keeps background shell work (offline preparation, first-use tour checks) off
 * the initial paint and blocking-time window without delaying real sessions.
 */
export function useIsIdle(): boolean {
  const [isIdle, setIdle] = useState(false)
  useEffect(() => {
    let idleHandle: number | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    const scheduler = globalThis as unknown as IdleScheduler
    const frame = requestAnimationFrame(() => {
      if (typeof scheduler.requestIdleCallback === 'function') {
        idleHandle = scheduler.requestIdleCallback(
          () => {
            startTransition(() => {
              setIdle(true)
            })
          },
          { timeout: IDLE_CALLBACK_TIMEOUT_MS },
        )
      } else {
        timer = setTimeout(() => {
          startTransition(() => {
            setIdle(true)
          })
        }, IDLE_FALLBACK_DELAY_MS)
      }
    })
    return () => {
      cancelAnimationFrame(frame)
      if (idleHandle !== undefined && typeof scheduler.cancelIdleCallback === 'function') {
        scheduler.cancelIdleCallback(idleHandle)
      }
      clearTimeout(timer)
    }
  }, [])
  return isIdle
}
