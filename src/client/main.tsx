import './lib/zod-config'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'

import { adoptCookieLocale, hasInterfaceLanguage, initI18n } from './i18n'
import type { mountApp as MountApp } from './lib/boot-mount'
import { installChunkLoadRecovery, recoverFromChunkLoadError } from './lib/chunk-recovery'
import { receiveLaunchFiles } from './lib/launch-files'
import { createQueryClient } from './lib/query-client'
import { applyTheme, readTheme, watchSystemTheme } from './lib/theme'
import { yieldToMain } from './lib/yield-to-main'
import { createAppRouter } from './router'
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
async function settleRouteLoad(router: ReturnType<typeof createAppRouter>): Promise<void> {
  try {
    await router.load()
  } catch (error) {
    globalThis.reportError(error)
  }
}

/**
 * Loads the React DOM boot stage, routing download failures through bounded
 * chunk recovery and returning null so startup falls back to the non-React
 * failure screen instead of stalling on the static skeleton.
 */
async function loadBootMount(): Promise<typeof MountApp | null> {
  try {
    const { mountApp } = await import('./lib/boot-mount')
    return mountApp
  } catch (error) {
    recoverFromChunkLoadError(error)
    return null
  }
}

/**
 * Startup runs as short tasks rather than one: router and i18n evaluate first,
 * then `react-dom/client` evaluates in a separate task (`boot-mount.tsx`) while
 * the language catalogue and route session check are already in flight. Each
 * yield lets a phone paint and respond in between (PLAN.md §5.5 mobile
 * blocking-time budget).
 */
async function boot(rootElement: Element): Promise<void> {
  await yieldToMain()
  const queryClient = createQueryClient()
  // The private route installs offline services before admission, including an
  // in-app navigation from sign-in. Public startup does not restore private data.
  const router = createAppRouter(queryClient)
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
  // requests while the language catalogue loads, retaining the same route guards.
  const routeSettled = settleRouteLoad(router)

  launchWindow.launchQueue?.setConsumer((params) => {
    void receiveLaunchFiles(params.files ?? [], (to) => router.navigate({ to }))
  })

  // Load the interface language and React DOM in parallel with the route load so
  // `react-dom/client` evaluates in its own short task instead of lengthening
  // initial module evaluation. The static skeleton stays painted until ready.
  const [canRender, mountApp] = await Promise.all([
    canRenderInterface(),
    loadBootMount(),
    routeSettled,
  ])
  if (canRender && mountApp !== null) {
    await yieldToMain()
    mountApp(
      rootElement,
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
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
  try {
    const { showBootFailure } = await import('./lib/boot-failure')
    showBootFailure(rootElement)
  } catch {
    rootElement.textContent = 'Lumafoil could not load. Reconnect, then reload.'
  }
}

// A startup failure reaches the production error reporter as an unhandled rejection.
void boot(rootElement)
