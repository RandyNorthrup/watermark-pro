import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { downloads } from '../test-support/fake-download'
import { downloadAuditExport } from './audit'
import { setOfflineUser } from './offline-context'

vi.mock('./download', () => import('../test-support/fake-download'))

const FILE_NAME = 'lumafoil-audit-log-2026-12-05.csv'

/** Serves the export headers at once and the body only when the test says so. */
function stubStreamingExport() {
  const body: { controller: ReadableStreamDefaultController<Uint8Array> | null } = {
    controller: null,
  }
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      body.controller = controller
    },
  })
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(() =>
      Promise.resolve(
        new Response(stream, {
          headers: { 'content-disposition': `attachment; filename="${FILE_NAME}"` },
        }),
      ),
    ),
  )
  return {
    started: () => body.controller !== null,
    finish: () => {
      body.controller?.enqueue(new TextEncoder().encode('"createdAt"\r\n'))
      body.controller?.close()
    },
  }
}

beforeEach(() => {
  setOfflineUser('user-1')
  downloads.mockClear()
})

afterEach(() => {
  setOfflineUser(null)
  vi.unstubAllGlobals()
})

it('saves the streamed file under the name the server gave it', async () => {
  const server = stubStreamingExport()
  const done = downloadAuditExport('org-1', 'csv', {})
  await vi.waitFor(() => expect(server.started()).toBe(true))
  server.finish()
  await done
  expect(downloads).toHaveBeenCalledWith(expect.any(Blob), FILE_NAME)
})

it('saves nothing when another account takes over while the file streams', async () => {
  const server = stubStreamingExport()
  const done = downloadAuditExport('org-1', 'csv', {})
  await vi.waitFor(() => expect(server.started()).toBe(true))
  setOfflineUser('user-2')
  server.finish()
  await expect(done).rejects.toThrow()
  expect(downloads).not.toHaveBeenCalled()
})
