import { describe, expect, it, vi } from 'vitest'

import { createAppElement, createBootSession, receiveLaunchFiles } from './boot-router'
import { clearLaunchFiles, currentLaunch } from './launch-state'
import { setOfflineUser } from './offline-context'

describe('boot-router', () => {
  it('creates a query client, router, and provider element pair', () => {
    const session = createBootSession()
    expect(session.queryClient).toBeDefined()
    expect(session.router).toBeDefined()
    expect(createAppElement(session)).toBeTruthy()
  })

  it('captures an OS launch lease synchronously before delivery code resolves', async () => {
    clearLaunchFiles()
    setOfflineUser('account-a')
    const file = new File([new Uint8Array([1])], 'sample.png', { type: 'image/png' })
    const read = Promise.withResolvers<File>()
    const navigate = vi.fn().mockResolvedValue(undefined)
    try {
      const pending = receiveLaunchFiles([{ getFile: () => read.promise }], navigate)
      // Lease must already exist synchronously so an immediate account switch cancels it.
      expect(currentLaunch()?.userId).toBe('account-a')
      clearLaunchFiles()
      setOfflineUser('account-b')
      read.resolve(file)
      await pending
      expect(navigate).not.toHaveBeenCalled()
    } finally {
      clearLaunchFiles()
      setOfflineUser(null)
    }
  })
})
