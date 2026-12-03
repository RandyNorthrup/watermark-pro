import { type ReactNode, useDeferredValue } from 'react'

/**
 * Renders `children` in React's interruptible background pass instead of the
 * first commit. The page around it (the canvas, the tool tabs) commits and
 * paints first; the heavy subtree then renders in time-sliced chunks and
 * commits on its own. On phones this turns one long blocking task into
 * several short ones (production-readiness §1a). Before that pass the
 * `placeholder` (nothing by default) stands in.
 */
export function AfterFirstCommit({
  children,
  placeholder = null,
}: {
  children: ReactNode
  placeholder?: ReactNode
}) {
  const isReady = useDeferredValue(true, false)
  return isReady ? children : placeholder
}
