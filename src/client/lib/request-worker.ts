/**
 * One lazily started dedicated worker answering numbered requests, as the RAW
 * and HEIC decoders use. A crashed worker (for example out of memory) fails
 * every waiting request with the caller's crash response and is replaced on
 * the next request.
 */
/** A request message without the id this helper assigns (kept per union member). */
type WithoutId<Message> = Message extends unknown ? Omit<Message, 'id'> : never

export function requestWorker<Message extends { id: number }, Response extends { id: number }>(
  start: () => Worker,
  crashed: (id: number, message: string) => Response,
): (request: WithoutId<Message>) => Promise<Response> {
  const state: { worker: Worker | null; nextId: number } = { worker: null, nextId: 0 }
  const pending = new Map<number, (response: Response) => void>()
  function worker(): Worker {
    if (state.worker !== null) return state.worker
    const started = start()
    started.addEventListener('message', (event: MessageEvent<Response>) => {
      const resolve = pending.get(event.data.id)
      pending.delete(event.data.id)
      resolve?.(event.data)
    })
    started.addEventListener('error', (event) => {
      state.worker = null
      for (const [id, resolve] of pending) resolve(crashed(id, event.message))
      pending.clear()
    })
    state.worker = started
    return started
  }
  return async (request) => {
    state.nextId += 1
    const id = state.nextId
    return await new Promise<Response>((resolve) => {
      pending.set(id, resolve)
      worker().postMessage({ id, ...request })
    })
  }
}
