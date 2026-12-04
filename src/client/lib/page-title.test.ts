import { describe, expect, it, vi } from 'vitest'

import { followPageHeadings, syncPageTitle } from './page-title'

const unsubscribe = vi.fn()

describe('page titles', () => {
  it('names the page after its heading, then the app', () => {
    document.body.innerHTML = '<main><h1>  Saved\n Watermarks </h1></main>'
    syncPageTitle()
    expect(document.title).toBe('Saved Watermarks · Lumafoil')
  })

  it('keeps the app name for a page without a heading', () => {
    document.body.innerHTML = '<main><p>Loading</p></main>'
    syncPageTitle()
    expect(document.title).toBe('Lumafoil')
  })

  it('updates after each rendered navigation', () => {
    const listeners: (() => void)[] = []
    const router = {
      subscribe: (_event: 'onRendered', listener: () => void) => {
        listeners.push(listener)
        return unsubscribe
      },
    }
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      callback(0)
      return 0
    })
    followPageHeadings(router)
    document.body.innerHTML = '<h1>Account settings</h1>'
    for (const listener of listeners) listener()
    expect(document.title).toBe('Account settings · Lumafoil')
    vi.unstubAllGlobals()
  })
})
