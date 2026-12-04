/**
 * Each page's browser title names the page (WCAG 2.4.2): the visible heading,
 * already in the interface language, followed by the app name. Pages without
 * a heading keep the app name alone. Set once per rendered navigation, so it
 * never watches the document for changes.
 */
import { APP_NAME } from '../../shared/constants'

const TITLE_SEPARATOR = ' · '

export function syncPageTitle(target: Document = document): void {
  const heading = target.querySelector('h1')?.textContent.replaceAll(/\s+/g, ' ').trim() ?? ''
  target.title = heading === '' ? APP_NAME : `${heading}${TITLE_SEPARATOR}${APP_NAME}`
}

/** Routers that announce finished renders; the app router does. */
interface RenderAnnouncer {
  subscribe: (event: 'onRendered', listener: () => void) => () => void
}

export function followPageHeadings(router: RenderAnnouncer): () => void {
  // After the frame, so a heading rendered in the same commit is in place.
  return router.subscribe('onRendered', () => requestAnimationFrame(() => syncPageTitle()))
}
