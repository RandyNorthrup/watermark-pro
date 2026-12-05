import { describe, expect, it, vi } from 'vitest'

import { CHUNK_RELOAD_GUARD_MS } from '../../shared/constants'
import { installChunkLoadRecovery } from './chunk-recovery'

type SessionStore = Pick<Storage, 'getItem' | 'setItem'>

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
  const failModule = () => {
    target.dispatchEvent(new Event('vite:preloadError', { cancelable: true }))
  }
  return { target, clock, reload, failModule }
}

describe('chunk-load recovery', () => {
  it('reloads once when a lazily loaded module fails, without hiding the error', () => {
    const { target, reload } = setup()
    const event = new Event('vite:preloadError', { cancelable: true })
    target.dispatchEvent(event)
    // Not cancelled: Vite still throws, so no half-loaded component renders.
    expect(event.defaultPrevented).toBe(false)
    expect(reload).toHaveBeenCalledOnce()
  })

  it('shows the error instead of reloading again within the guard window', () => {
    const { clock, reload, failModule } = setup()
    failModule()
    clock.now += CHUNK_RELOAD_GUARD_MS - 1
    failModule()
    expect(reload).toHaveBeenCalledOnce()
    clock.now += 1
    failModule()
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('never reloads when the reload cannot be bounded', () => {
    const { reload, failModule } = setup({ getItem: refuseStorage, setItem: refuseStorage })
    failModule()
    expect(reload).not.toHaveBeenCalled()
  })

  it('leaves the loads a departing document cancels alone, so the navigation proceeds', () => {
    const { target, reload, failModule } = setup()
    target.dispatchEvent(new Event('beforeunload'))
    failModule()
    expect(reload).not.toHaveBeenCalled()
    // Restored from the back/forward cache: the document is current again.
    target.dispatchEvent(new Event('pageshow'))
    failModule()
    expect(reload).toHaveBeenCalledOnce()
  })

  it('ignores other failures', () => {
    const { target, reload } = setup()
    target.dispatchEvent(new Event('error'))
    expect(reload).not.toHaveBeenCalled()
  })
})
