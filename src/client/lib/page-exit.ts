/**
 * Marks that the application is about to replace this document with a full
 * page load of its own (after deleting the account), so observers that would
 * otherwise move the page somewhere else stand aside.
 *
 * Deleting the account clears the query cache; the `/app` layout's session
 * observer then finds no session and starts a client-side move to the sign-in
 * page, loading its route module. The full page load that follows cancels that
 * module load in WebKit, and the router's own recovery for a failed route
 * module reloads the page it was moving to, which replaces the intended
 * landing page with the sign-in page.
 */

const exit = { isPending: false }

/** Starts a deliberate exit; call before the work that empties the session. */
export function beginPageExit(): void {
  exit.isPending = true
}

/** Abandons the exit (the work before it failed), so observers act again. */
export function cancelPageExit(): void {
  exit.isPending = false
}

/** Whether this document is about to be replaced by the application itself. */
export function isPageExitPending(): boolean {
  return exit.isPending
}
