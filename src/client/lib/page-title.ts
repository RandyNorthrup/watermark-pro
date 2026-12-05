/**
 * Each page's browser title names the page (WCAG 2.4.2): the visible heading,
 * already in the interface language, followed by the app name. Pages without
 * a heading keep the app name alone. Headings can appear after a request
 * finishes or change with the interface language, so the title follows the
 * document: changes are coalesced into at most one heading lookup per frame.
 * Every page layout calls `usePageTitles`, so this lives in their route
 * chunks rather than the application shell; one follower runs per document.
 * The app name is the document's own title when following starts
 * (`index.html`).
 */
import { useEffect } from 'react'

const TITLE_SEPARATOR = ' · '

export function syncPageTitle(appName: string, target: Document = document): void {
  const heading = target.querySelector('h1')?.textContent.replaceAll(/\s+/g, ' ').trim() ?? ''
  const title = heading === '' ? appName : `${heading}${TITLE_SEPARATOR}${appName}`
  if (target.title !== title) target.title = title
}

/** Keeps the title in step with the page's heading; returns the stop function. */
export function followPageHeadings(target: Document = document): () => void {
  const appName = target.title
  const state = { isScheduled: false }
  const observer = new MutationObserver(() => {
    if (state.isScheduled) return
    state.isScheduled = true
    requestAnimationFrame(() => {
      state.isScheduled = false
      syncPageTitle(appName, target)
    })
  })
  observer.observe(target.body, { childList: true, subtree: true, characterData: true })
  syncPageTitle(appName, target)
  return () => observer.disconnect()
}

const follower = { isRunning: false }

/** Starts following the page heading once per document; every page layout calls it. */
export function usePageTitles(): void {
  useEffect(() => {
    if (follower.isRunning) return
    follower.isRunning = true
    followPageHeadings()
  }, [])
}
