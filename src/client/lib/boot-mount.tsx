/** Stage 2 of staged client boot: React DOM mount inside a time-sliced transition. */
import { type ReactNode, StrictMode, startTransition } from 'react'
import { createRoot } from 'react-dom/client'

/**
 * Mounts the application root inside a React transition so the first render
 * yields between units instead of blocking a phone's main thread (PLAN.md §5.5).
 */
export function mountApp(rootElement: Element, app: ReactNode): void {
  const root = createRoot(rootElement)
  startTransition(() => {
    root.render(import.meta.env.DEV ? <StrictMode>{app}</StrictMode> : app)
  })
}
