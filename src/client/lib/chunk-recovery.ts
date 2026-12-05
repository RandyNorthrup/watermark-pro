/**
 * Recovers once when a lazily loaded module fails to download.
 *
 * Every lazy import in the build goes through Vite's preload helper, which
 * fires `vite:preloadError` when the module or one of its dependencies cannot
 * be fetched ("Failed to fetch dynamically imported module"). A browser keeps
 * that failure for the life of the document, so without a reload the page
 * stays on the error screen even when the network has recovered: a dropped
 * request, a cancelled load just after a navigation, or a release that has
 * replaced the old file names. TanStack Router already reloads once for its
 * own route components; this covers the application's tools, panels and boot
 * modules the same way. The error is still thrown, so nothing renders a
 * half-loaded component while the reload starts.
 *
 * A document that is being left cancels its own pending loads (WebKit does so
 * as the next navigation starts). Those failures are not recovered: a reload
 * then would replace the navigation the user asked for. `beforeunload` marks
 * the document as leaving; a document restored from the back/forward cache
 * (`pageshow`) recovers again. If a navigation is abandoned after
 * `beforeunload`, this document simply shows the error, as before.
 */
import { CHUNK_RELOAD_GUARD_MS } from '../../shared/constants'

/** Session key holding when this tab last reloaded to recover a module. */
const RELOAD_KEY = 'lumafoil:chunk-reload-at'

export interface ChunkRecoveryEnvironment {
  target: Pick<EventTarget, 'addEventListener'>
  /** May throw where session storage is unavailable. */
  storage: () => Pick<Storage, 'getItem' | 'setItem'>
  reload: () => void
  now: () => number
}

function browserEnvironment(): ChunkRecoveryEnvironment {
  return {
    target: window,
    storage: () => window.sessionStorage,
    reload: () => {
      window.location.reload()
    },
    now: () => Date.now(),
  }
}

/**
 * Whether this failure may reload: not within the guard window of the last
 * recovery reload. Without session storage a reload could not be bounded, so
 * the error is shown instead.
 */
function canClaimReload(environment: ChunkRecoveryEnvironment): boolean {
  try {
    const storage = environment.storage()
    const now = environment.now()
    const last = Number(storage.getItem(RELOAD_KEY))
    if (Number.isFinite(last) && now - last < CHUNK_RELOAD_GUARD_MS) return false
    storage.setItem(RELOAD_KEY, String(now))
    return true
  } catch {
    return false
  }
}

export function installChunkLoadRecovery(
  environment: ChunkRecoveryEnvironment = browserEnvironment(),
): void {
  const lifecycle = { isLeaving: false }
  environment.target.addEventListener('beforeunload', () => {
    lifecycle.isLeaving = true
  })
  environment.target.addEventListener('pageshow', () => {
    lifecycle.isLeaving = false
  })
  environment.target.addEventListener('vite:preloadError', () => {
    if (!lifecycle.isLeaving && canClaimReload(environment)) environment.reload()
  })
}
