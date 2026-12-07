import { act } from 'react'
import { describe, expect, it } from 'vitest'

import { mountApp } from './boot-mount'

describe('mountApp', () => {
  it('mounts the provided React element into the root container', () => {
    const container = document.createElement('div')
    document.body.append(container)
    try {
      act(() => {
        mountApp(container, <p data-testid="mounted">Ready</p>)
      })
      expect(container.querySelector('[data-testid="mounted"]')?.textContent).toBe('Ready')
    } finally {
      container.remove()
    }
  })
})
