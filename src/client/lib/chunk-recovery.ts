/**
 * Recovers once when a module the page needs could not be downloaded.
 *
 * A browser keeps a failed module import for the life of the document, so a
 * page that reached its error screen with "Failed to fetch dynamically
 * imported module" stays there even when the network has recovered: a
 * dropped request, a load cancelled just after a navigation, or a release
 * that replaced the old file names. TanStack Router already reloads once for
 * its own route components; the application's tools, panels and boot modules
 * reach the `/app` error boundary instead, which asks this module to reload.
 *
 * Only errors that reach the error screen recover. A failed speculative
 * preload that nothing waits on (`vite:preloadError` alone) does not reload a
 * working page; when the module is then needed, its import fails there.
 *
 * A reload is bounded: a second failure within `CHUNK_RELOAD_GUARD_MS` shows
 * the error, and without session storage the error is shown at once. A
 * document that is being left cancels its own pending loads (WebKit does so as
 * the next navigation starts) and never reloads: that would replace the
 * navigation the user asked for. `beforeunload` and `pagehide` mark it as
 * leaving, and while leaving, `vite:preloadError` is cancelled so Vite does not
 * rethrow the aborted module error into TanStack Router's `lazyRouteComponent`
 * (which would otherwise call `window.location.reload()` unconditionally and
 * hijack the outgoing navigation). A back/forward restore (`pageshow`) makes
 * the document current again.
 */
import { CHUNK_RELOAD_GUARD_MS } from '../../shared/constants'

/** Session key holding when this tab last reloaded to recover a module. */
const RELOAD_KEY = 'lumafoil:chunk-reload-at'

/** How Chromium, Firefox and WebKit word a failed module import (as TanStack Router matches them). */
const CHUNK_LOAD_MESSAGES = [
  'Failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'Importing a module script failed',
] as const

export interface ChunkRecoveryEnvironment {
  target: Pick<EventTarget, 'addEventListener'>
  /** May throw where session storage is unavailable. */
  storage: () => Pick<Storage, 'getItem' | 'setItem'>
  reload: () => void
  now: () => number
}

interface ChunkRecovery {
  environment: ChunkRecoveryEnvironment
  isLeaving: boolean
}

const installed: { recovery: ChunkRecovery | null } = { recovery: null }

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

/** Whether `error` is a module that could not be downloaded. */
export function isChunkLoadError(error: unknown): boolean {
  return (
    error instanceof Error &&
    CHUNK_LOAD_MESSAGES.some((message) => error.message.startsWith(message))
  )
}

/** Whether this failure may reload: not within the guard window of the last recovery reload. */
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

/** Tracks whether this document is being left; called once at startup. */
export function installChunkLoadRecovery(
  environment: ChunkRecoveryEnvironment = browserEnvironment(),
): void {
  const recovery: ChunkRecovery = { environment, isLeaving: false }
  const markLeaving = () => {
    recovery.isLeaving = true
  }
  environment.target.addEventListener('beforeunload', markLeaving)
  environment.target.addEventListener('pagehide', markLeaving)
  environment.target.addEventListener('pageshow', () => {
    recovery.isLeaving = false
  })
  environment.target.addEventListener('vite:preloadError', (event) => {
    if (recovery.isLeaving) event.preventDefault()
  })
  installed.recovery = recovery
}

/** For an error screen: reloads once when `error` is a failed module download. */
export function recoverFromChunkLoadError(error: unknown): void {
  const recovery = installed.recovery
  if (
    recovery === null ||
    recovery.isLeaving ||
    !isChunkLoadError(error) ||
    !canClaimReload(recovery.environment)
  )
    return
  recovery.environment.reload()
}
