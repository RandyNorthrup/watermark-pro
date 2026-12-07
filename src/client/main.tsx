import { adoptCookieLocale, hasInterfaceLanguage, initI18n } from './i18n'
import { installChunkLoadRecovery, recoverFromChunkLoadError } from './lib/chunk-recovery'
import { applyTheme, readTheme, watchSystemTheme } from './lib/theme'
import { yieldToMain } from './lib/yield-to-main'
import '@fontsource-variable/inter'
import './styles/app.css'

const rootElement = document.querySelector('#root')
if (rootElement === null) {
  throw new Error('No #root.')
}

applyTheme(readTheme())
watchSystemTheme()
// The /app error screen reloads once for a module that failed to download;
// this tracks whether the document is being left (`lib/chunk-recovery.ts`).
installChunkLoadRecovery()

// Desktop file handling (installed PWA): the OS opens the app with the files
// the user chose. One photo goes to the editor, several to the bulk tool.
interface LaunchParams {
  files?: readonly FileSystemFileHandle[]
}
const launchWindow = window as unknown as {
  launchQueue?: { setConsumer: (consumer: (params: LaunchParams) => void) => void }
}

/**
 * Loads one staged boot module, routing download failures through bounded chunk
 * recovery and returning null so startup falls back to the non-React failure
 * screen instead of stalling on the static skeleton.
 */
async function loadBootStage<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load()
  } catch (error) {
    recoverFromChunkLoadError(error)
    return null
  }
}

/**
 * Whether the interface can render: its catalogue loaded, or English already
 * did. Rendering regardless of the outcome means a catalogue hiccup cannot
 * leave a blank page (i18next falls back to English on its own).
 */
async function canRenderInterface(): Promise<boolean> {
  try {
    await initI18n()
    return true
  } catch {
    return hasInterfaceLanguage()
  }
}

/**
 * Settles once the route load does. A failed load still renders (the router
 * loads again on mount) and reaches the global error handlers like any
 * uncaught error.
 */
async function settleRouteLoad(router: { load: () => Promise<void> }): Promise<void> {
  try {
    await router.load()
  } catch (error) {
    globalThis.reportError(error)
  }
}

async function renderBootFailure(rootElement: Element): Promise<void> {
  try {
    const { showBootFailure } = await import('./lib/boot-failure')
    showBootFailure(rootElement)
  } catch {
    rootElement.textContent = 'Lumafoil could not load. Reconnect, then reload.'
  }
}

/**
 * Startup runs as short tasks rather than one ~130 ms evaluation spike:
 * 1) Entry evaluates theme + i18next (~60 kB, zero Zod) and starts fetching the
 *    language catalogue immediately,
 * 2) Zod JITless configuration evaluates in its own task before any schema or
 *    auth client constructs,
 * 3) QueryClient + TanStack Router evaluate next and begin route admission,
 * 4) React DOM evaluates in its own task (`boot-mount.tsx`) in parallel with
 *    the session/bootstrap request (PLAN.md §5.5 mobile blocking-time budget).
 */
async function boot(rootElement: Element): Promise<void> {
  await yieldToMain()
  const interfaceReady = canRenderInterface()

  const bootRouter = await loadBootStage(async () => await import('./lib/boot-router'))
  if (bootRouter === null) {
    await renderBootFailure(rootElement)
    return
  }
  await yieldToMain()

  // The private route installs offline services before admission, including an
  // in-app navigation from sign-in. Public startup does not restore private data.
  const session = bootRouter.createBootSession()
  const { router } = session
  await yieldToMain()

  // The routes for this URL need their code as soon as the session check
  // that gates them finishes; start both downloads now rather than in turn.
  // One fewer round trip on a phone (PLAN.md §5.5).
  const matchedRoutes = router
    .matchRoutes(window.location.pathname)
    .map((match) => router.routesById[match.routeId])
  for (const route of matchedRoutes) {
    void router.loadRouteChunk(route)
  }
  await yieldToMain()

  // Route admission does not depend on translated UI. Start its session and data
  // requests while React DOM loads, retaining the same route guards.
  const routeSettled = settleRouteLoad(router)

  launchWindow.launchQueue?.setConsumer((params) => {
    void import('./lib/launch-files').then(({ receiveLaunchFiles }) =>
      receiveLaunchFiles(params.files ?? [], (to) => router.navigate({ to })),
    )
  })

  const [canRender, bootMount] = await Promise.all([
    interfaceReady,
    loadBootStage(async () => await import('./lib/boot-mount')),
    routeSettled,
  ])
  if (canRender && bootMount !== null) {
    await yieldToMain()
    bootMount.mountApp(rootElement, bootRouter.createAppElement(session))
    await yieldToMain()
    // Web Share Target (Android) and production error reporting stay off the
    // critical boot bundle and initial paint path.
    if (import.meta.env.PROD) {
      void import('./lib/report-error')
        .then(({ installErrorReporting }) => {
          installErrorReporting()
        })
        .catch(() => {
          // Best-effort reporting must not surface an unhandled rejection.
        })
    }
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/share-target-sw.js', { scope: '/share-target' })
    }
    await adoptCookieLocale()
    return
  }
  await renderBootFailure(rootElement)
}

// A startup failure reaches the production error reporter as an unhandled rejection.
void boot(rootElement)
