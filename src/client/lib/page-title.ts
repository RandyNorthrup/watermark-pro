/**
 * Each page's browser title names the page (WCAG 2.4.2): the visible heading,
 * already in the interface language, followed by the app name. Pages without
 * a heading keep the app name alone. Headings can appear after a request
 * finishes or change with the interface language, so the title follows the
 * document: changes are coalesced into at most one heading lookup per frame.
 */
import { APP_NAME } from '../../shared/constants'

const TITLE_SEPARATOR = ' · '

export function syncPageTitle(target: Document = document): void {
  const heading = target.querySelector('h1')?.textContent.replaceAll(/\s+/g, ' ').trim() ?? ''
  const title = heading === '' ? APP_NAME : `${heading}${TITLE_SEPARATOR}${APP_NAME}`
  if (target.title !== title) target.title = title
}

/** Keeps the title in step with the page's heading; returns the stop function. */
export function followPageHeadings(target: Document = document): () => void {
  const state = { isScheduled: false }
  const observer = new MutationObserver(() => {
    if (state.isScheduled) return
    state.isScheduled = true
    requestAnimationFrame(() => {
      state.isScheduled = false
      syncPageTitle(target)
    })
  })
  observer.observe(target.body, { childList: true, subtree: true, characterData: true })
  syncPageTitle(target)
  return () => observer.disconnect()
}
