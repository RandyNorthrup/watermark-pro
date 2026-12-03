/**
 * Runs `start` once and shares its promise with every caller, but forgets a
 * rejection, so the next call starts again. The RAW worker's WASM download
 * uses it: a failed download (offline, dropped connection) is retried when the
 * next RAW file is picked instead of failing until the app is reloaded.
 */
export function sharedUntilRejected<T>(start: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null
  async function attempt(): Promise<T> {
    try {
      return await start()
    } catch (error) {
      pending = null
      throw error
    }
  }
  return () => {
    pending ??= attempt()
    return pending
  }
}
