import { startTransition, useEffect, useState } from 'react'

/** Fallback delay before non-critical background shell work runs without `requestIdleCallback`. */
const IDLE_FALLBACK_DELAY_MS = 150
/** Upper bound so background offline preparation and tour checks always start even on busy pages. */
const IDLE_CALLBACK_TIMEOUT_MS = 4000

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
 * True once the document has finished its initial load, the first frame has
 * painted, and the main thread has an idle window. Keeps background shell work
 * (offline preparation, first-use tour checks) from competing with the active
 * route's initial load and hydration on slow connections and phones.
 */
export function useIsIdle(): boolean {
  const [isIdle, setIdle] = useState(false)
  useEffect(() => {
    let frame: number | undefined
    let idleHandle: number | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    const scheduler = globalThis as unknown as IdleScheduler
    const schedule = () => {
      frame = requestAnimationFrame(() => {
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
    }
    if (document.readyState === 'complete') {
      schedule()
    } else {
      window.addEventListener('load', schedule, { once: true })
    }
    return () => {
      window.removeEventListener('load', schedule)
      if (frame !== undefined) cancelAnimationFrame(frame)
      if (idleHandle !== undefined && typeof scheduler.cancelIdleCallback === 'function') {
        scheduler.cancelIdleCallback(idleHandle)
      }
      clearTimeout(timer)
    }
  }, [])
  return isIdle
}
