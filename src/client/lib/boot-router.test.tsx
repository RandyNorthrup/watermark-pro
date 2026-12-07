import { describe, expect, it } from 'vitest'

import { createAppElement, createBootSession } from './boot-router'

describe('boot-router', () => {
  it('creates a query client, router, and provider element pair', () => {
    const session = createBootSession()
    expect(session.queryClient).toBeDefined()
    expect(session.router).toBeDefined()
    expect(createAppElement(session)).toBeTruthy()
  })
})
