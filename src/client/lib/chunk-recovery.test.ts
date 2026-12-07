import { describe, expect, it, vi } from 'vitest'

import { CHUNK_RELOAD_GUARD_MS } from '../../shared/constants'
import {
  installChunkLoadRecovery,
  isChunkLoadError,
  recoverFromChunkLoadError,
} from './chunk-recovery'

type SessionStore = Pick<Storage, 'getItem' | 'setItem'>

const CHROMIUM_FAILURE = new TypeError(
  'Failed to fetch dynamically imported module: https://lumafoil.example/assets/tool.js',
)

function memoryStore(): SessionStore {
  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value)
    },
  }
}

function refuseStorage(): never {
  throw new DOMException('Storage is disabled', 'SecurityError')
}

function setup(store: SessionStore = memoryStore()) {
  const target = new EventTarget()
  const clock = { now: 1_000_000 }
  const reload = vi.fn()
  installChunkLoadRecovery({ target, storage: () => store, reload, now: () => clock.now })
  return { target, clock, reload }
}

describe('chunk-load recovery', () => {
  it('recognises a failed module download in each browser, and nothing else', () => {
    expect(isChunkLoadError(CHROMIUM_FAILURE)).toBe(true)
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(
      isChunkLoadError(new TypeError('error loading dynamically imported module: /assets/x.js')),
    ).toBe(true)
    expect(isChunkLoadError(new Error('Network request failed'))).toBe(false)
    expect(isChunkLoadError('Failed to fetch dynamically imported module')).toBe(false)
  })

  it('reloads once for a failed module download that reached the error screen', () => {
    const { reload } = setup()
    recoverFromChunkLoadError(CHROMIUM_FAILURE)
    expect(reload).toHaveBeenCalledOnce()
  })

  it('never reloads for other errors', () => {
    const { reload } = setup()
    recoverFromChunkLoadError(new Error('Forbidden'))
    expect(reload).not.toHaveBeenCalled()
  })

  it('shows the error instead of reloading again within the guard window', () => {
    const { clock, reload } = setup()
    recoverFromChunkLoadError(CHROMIUM_FAILURE)
    clock.now += CHUNK_RELOAD_GUARD_MS - 1
    recoverFromChunkLoadError(CHROMIUM_FAILURE)
    expect(reload).toHaveBeenCalledOnce()
    clock.now += 1
    recoverFromChunkLoadError(CHROMIUM_FAILURE)
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('never reloads when the reload cannot be bounded', () => {
    const { reload } = setup({ getItem: refuseStorage, setItem: refuseStorage })
    recoverFromChunkLoadError(CHROMIUM_FAILURE)
    expect(reload).not.toHaveBeenCalled()
  })

  it('leaves a departing document alone, so the navigation proceeds', () => {
    const { target, reload } = setup()
    target.dispatchEvent(new Event('beforeunload'))
    recoverFromChunkLoadError(CHROMIUM_FAILURE)
    expect(reload).not.toHaveBeenCalled()
    // Restored from the back/forward cache: the document is current again.
    target.dispatchEvent(new Event('pageshow'))
    recoverFromChunkLoadError(CHROMIUM_FAILURE)
    expect(reload).toHaveBeenCalledOnce()
  })

  it('cancels vite:preloadError only while the document is leaving', () => {
    const { target } = setup()
    const whileActive = new Event('vite:preloadError', { cancelable: true })
    target.dispatchEvent(whileActive)
    expect(whileActive.defaultPrevented).toBe(false)

    target.dispatchEvent(new Event('beforeunload'))
    const whileLeaving = new Event('vite:preloadError', { cancelable: true })
    target.dispatchEvent(whileLeaving)
    expect(whileLeaving.defaultPrevented).toBe(true)

    target.dispatchEvent(new Event('pageshow'))
    const afterRestore = new Event('vite:preloadError', { cancelable: true })
    target.dispatchEvent(afterRestore)
    expect(afterRestore.defaultPrevented).toBe(false)

    target.dispatchEvent(new Event('pagehide'))
    const onPageHide = new Event('vite:preloadError', { cancelable: true })
    target.dispatchEvent(onPageHide)
    expect(onPageHide.defaultPrevented).toBe(true)
  })
})
