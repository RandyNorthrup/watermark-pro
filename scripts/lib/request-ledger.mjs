/**
 * The requests a page has started and the browser has not finished, for the
 * screenshot settle guard (`scripts/screenshots.mjs`).
 *
 * Chromium reports a dedicated worker's script request on the page, but its
 * completion on the worker's own debugging session. A worker terminated before
 * its script arrives (a component that started one and unmounted at once)
 * never gets that session, so Playwright fires neither `requestfinished` nor
 * `requestfailed` for the request and it would stay open forever. The browser
 * still says when the worker is gone: its target is destroyed, and the target
 * id is the script request's id. Each destroyed worker that Playwright never
 * surfaced as a `Worker` is one abandoned load of its script URL. Abandoned
 * loads are counted per URL rather than guessed per request, so a later load
 * of the same script still holds navigation until it really finishes.
 */
const MS_PER_SECOND = 1000

function increment(counts, key) {
  counts.set(key, (counts.get(key) ?? 0) + 1)
}

function createRequestLedger() {
  const pending = new Map()
  /** Page-level request ids the browser has not finished, with their URLs. */
  const browserRequests = new Map()
  const workerTargets = new Set()
  const destroyedWorkers = new Map()
  const closedWorkers = new Map()

  function abandonedLoads(url) {
    return (destroyedWorkers.get(url) ?? 0) - (closedWorkers.get(url) ?? 0)
  }

  return {
    started(request, entry) {
      pending.set(request, entry)
    },
    /** Returns the request's entry, if it was still open. */
    ended(request) {
      const entry = pending.get(request)
      pending.delete(request)
      return entry
    },
    entry(request) {
      return pending.get(request)
    },
    /** Chromium page-session `Network.requestWillBeSent`. */
    browserRequestStarted(requestId, url) {
      browserRequests.set(requestId, url)
    },
    /** Chromium page-session `Network.loadingFinished` or `Network.loadingFailed`. */
    browserRequestEnded(requestId) {
      browserRequests.delete(requestId)
    },
    /** Chromium `Target.targetCreated` for a dedicated worker. */
    workerTargetCreated(targetId) {
      workerTargets.add(targetId)
    },
    /** Chromium `Target.targetDestroyed`; returns the script URL if it was a worker's. */
    targetDestroyed(targetId) {
      if (!workerTargets.delete(targetId)) return
      const url = browserRequests.get(targetId)
      browserRequests.delete(targetId)
      if (url !== undefined) increment(destroyedWorkers, url)
      return url
    },
    /** Playwright `Worker` close: that worker's script load was reported normally. */
    workerClosed(url) {
      increment(closedWorkers, url)
    },
    /** Open entries, and the entries standing for loads whose worker is already gone. */
    snapshot() {
      const remaining = new Map()
      const open = []
      const abandoned = []
      for (const [request, entry] of pending) {
        const url = request.url()
        const allowance = remaining.get(url) ?? abandonedLoads(url)
        if (allowance > 0) {
          abandoned.push(entry)
          remaining.set(url, allowance - 1)
        } else {
          open.push(entry)
          remaining.set(url, allowance)
        }
      }
      return { open, abandoned }
    },
  }
}

/**
 * Tracks `page`'s requests from now on. `describe` turns a Playwright request
 * into its diagnostic entry; `onActivity` runs whenever a request starts or
 * ends; `onFailed` receives each failed request with its entry. In Chromium,
 * `onBrowserFailure` receives the browser's own report of each failed load and
 * `onNavigationRequested` each cross-document navigation the page itself asked
 * for (a script reload or location change, never the test's own `goto`). Must
 * be awaited before the page navigates, so Chromium's events cover every request.
 */
export async function trackPageRequests(
  page,
  { describe, onActivity, onFailed, onBrowserFailure, onNavigationRequested },
) {
  const ledger = createRequestLedger()
  /** Chromium request id → what its failure report needs, kept until the load ends. */
  const starts = new Map()
  page.on('request', (request) => {
    ledger.started(request, describe(request))
    onActivity()
  })
  page.on('requestfinished', (request) => {
    ledger.ended(request)
    onActivity()
  })
  page.on('requestfailed', (request) => {
    onFailed(request, ledger.ended(request))
    onActivity()
  })
  page.on('worker', (worker) => {
    worker.on('close', () => {
      ledger.workerClosed(worker.url())
      onActivity()
    })
  })
  if (page.context().browser()?.browserType().name() === 'chromium') {
    const session = await page.context().newCDPSession(page)
    session.on(
      'Network.requestWillBeSent',
      ({ requestId, request, type, initiator, timestamp }) => {
        ledger.browserRequestStarted(requestId, request.url)
        starts.set(requestId, { url: request.url, type, initiator: initiator.type, timestamp })
      },
    )
    session.on('Network.responseReceived', ({ requestId, response }) => {
      const start = starts.get(requestId)
      if (start !== undefined) start.fromServiceWorker = response.fromServiceWorker === true
    })
    session.on('Network.loadingFinished', ({ requestId }) => {
      ledger.browserRequestEnded(requestId)
      starts.delete(requestId)
    })
    session.on('Network.loadingFailed', (event) => {
      ledger.browserRequestEnded(event.requestId)
      const start = starts.get(event.requestId)
      starts.delete(event.requestId)
      if (start !== undefined)
        onBrowserFailure({
          ...start,
          errorText: event.errorText,
          canceled: event.canceled === true,
          blockedReason: event.blockedReason,
          afterMs: Math.round((event.timestamp - start.timestamp) * MS_PER_SECOND),
        })
    })
    session.on('Target.targetCreated', ({ targetInfo }) => {
      if (targetInfo.type === 'worker') ledger.workerTargetCreated(targetInfo.targetId)
    })
    session.on('Target.targetDestroyed', ({ targetId }) => {
      if (ledger.targetDestroyed(targetId) !== undefined) onActivity()
    })
    const frames = { main: null }
    session.on('Page.frameRequestedNavigation', ({ frameId, reason, url, disposition }) => {
      if (frameId === frames.main) onNavigationRequested({ reason, url, disposition })
    })
    await session.send('Network.enable')
    await session.send('Target.setDiscoverTargets', { discover: true })
    await session.send('Page.enable')
    const { frameTree } = await session.send('Page.getFrameTree')
    frames.main = frameTree.frame.id
  }
  return {
    entry: (request) => ledger.entry(request),
    snapshot: () => ledger.snapshot(),
  }
}
