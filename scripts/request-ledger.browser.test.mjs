import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { after, test } from 'node:test'

import { chromium } from '@playwright/test'

import { trackPageRequests } from './lib/request-ledger.mjs'

const SETTLE_DEADLINE_MS = 10_000
const POLL_MS = 50
const WORKER_PATH = '/worker.js'

/** Worker script responses wait until the test releases them, oldest first. */
const held = []
const arrivals = []
const server = createServer((request, response) => {
  if (request.url?.startsWith(WORKER_PATH)) {
    held.push({ url: request.url, response })
    for (const resolve of arrivals.splice(0)) resolve()
    return
  }
  response.writeHead(200, { 'content-type': 'text/html' })
  response.end('<!doctype html><title>Request ledger</title>')
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const origin = `http://127.0.0.1:${String(server.address().port)}`
const browser = await chromium.launch()

after(async () => {
  await browser.close()
  for (const { response } of held.splice(0)) response.destroy()
  server.close()
})

async function workerRequested() {
  await new Promise((resolve) => {
    arrivals.push(resolve)
  })
}

/** Answers the oldest waiting request for `script`. */
function release(script) {
  const index = held.findIndex((request) => request.url === script)
  assert.notEqual(index, -1, 'a worker script request is waiting')
  const [{ response }] = held.splice(index, 1)
  response.writeHead(200, { 'content-type': 'text/javascript' })
  response.end('self.onmessage = () => {}')
}

async function openPage() {
  const page = await browser.newPage()
  const raw = {
    finished: 0,
    failed: 0,
    activity: 0,
    failures: 0,
    browserFailures: [],
    navigations: [],
  }
  page.on('requestfinished', (request) => {
    if (new URL(request.url()).pathname === WORKER_PATH) raw.finished += 1
  })
  page.on('requestfailed', (request) => {
    if (new URL(request.url()).pathname === WORKER_PATH) raw.failed += 1
  })
  const ledger = await trackPageRequests(page, {
    describe: (request) => ({ url: new URL(request.url()).pathname }),
    onActivity: () => {
      raw.activity += 1
    },
    onFailed: () => {
      raw.failures += 1
    },
    onNavigationRequested: (navigation) => {
      raw.navigations.push(navigation)
    },
    onBrowserFailure: (failure) => {
      raw.browserFailures.push(failure)
    },
  })
  await page.goto(origin)
  return { page, ledger, raw }
}

async function startWorker(page, script, name) {
  const requested = workerRequested()
  await page.evaluate(`globalThis[${JSON.stringify(name)}] = new Worker(${JSON.stringify(script)})`)
  await requested
}

async function terminateWorker(page, name) {
  await page.evaluate(`globalThis[${JSON.stringify(name)}].terminate()`)
}

async function openCount(ledger, expected) {
  const deadline = Date.now() + SETTLE_DEADLINE_MS
  while (ledger.snapshot().open.length !== expected && Date.now() < deadline)
    await new Promise((resolve) => setTimeout(resolve, POLL_MS))
  return ledger.snapshot().open.length
}

test('chromium: a worker terminated before its script arrives no longer holds the page open', async () => {
  const { page, ledger, raw } = await openPage()
  const script = `${WORKER_PATH}?case=early`
  try {
    await startWorker(page, script, 'early')
    assert.equal(await openCount(ledger, 1), 1, 'the live load is open')
    await terminateWorker(page, 'early')
    // Chromium destroys the worker's target once the script response arrives.
    release(script)
    assert.equal(await openCount(ledger, 0), 0)
    assert.equal(ledger.snapshot().abandoned.length, 1)
    // The defect this ledger exists for: Playwright never ends that request.
    assert.equal(raw.finished + raw.failed, 0)
    assert.equal(raw.failures, 0)
    assert.ok(raw.activity > 0, 'request activity reaches the settle clock')
  } finally {
    await page.close()
  }
})

test('chromium: a live worker still loading its script holds the page open until it loads', async () => {
  const { page, ledger } = await openPage()
  const script = `${WORKER_PATH}?case=live`
  try {
    await startWorker(page, script, 'live')
    await page.waitForTimeout(POLL_MS * 10)
    assert.equal(ledger.snapshot().open.length, 1)
    release(script)
    assert.equal(await openCount(ledger, 0), 0)
    assert.equal(ledger.snapshot().abandoned.length, 0)
  } finally {
    await page.close()
  }
})

test('chromium: abandoned and normally closed workers never excuse a later load of the same script', async () => {
  const { page, ledger } = await openPage()
  const script = `${WORKER_PATH}?case=repeat`
  try {
    const loadedWorker = page.waitForEvent('worker')
    await startWorker(page, script, 'loaded')
    assert.equal(await openCount(ledger, 1), 1)
    release(script)
    assert.equal(await openCount(ledger, 0), 0)
    const worker = await loadedWorker
    const closed = new Promise((resolve) => {
      worker.once('close', resolve)
    })
    await terminateWorker(page, 'loaded')
    await closed
    await startWorker(page, script, 'abandoned')
    assert.equal(await openCount(ledger, 1), 1)
    await terminateWorker(page, 'abandoned')
    // Chromium destroys the worker's target once the script response arrives.
    release(script)
    assert.equal(await openCount(ledger, 0), 0)
    assert.equal(ledger.snapshot().abandoned.length, 1)
    await startWorker(page, script, 'later')
    assert.equal(await openCount(ledger, 1), 1)
    await page.waitForTimeout(POLL_MS * 10)
    assert.equal(ledger.snapshot().open.length, 1, 'the later load is still open')
    release(script)
    assert.equal(await openCount(ledger, 0), 0)
    assert.equal(ledger.snapshot().abandoned.length, 1)
  } finally {
    await page.close()
  }
})

test("chromium: a cancelled page load reports the browser's own reason", async () => {
  const { page, ledger, raw } = await openPage()
  const script = `${WORKER_PATH}?case=cancelled`
  try {
    const requested = workerRequested()
    await page.evaluate(
      `globalThis.cancel = new AbortController(); fetch(${JSON.stringify(script)}, { signal: globalThis.cancel.signal }).catch(() => {}); undefined`,
    )
    await requested
    assert.equal(await openCount(ledger, 1), 1)
    assert.deepEqual(raw.browserFailures, [])
    await page.evaluate('globalThis.cancel.abort()')
    assert.equal(await openCount(ledger, 0), 0)
    assert.equal(raw.browserFailures.length, 1)
    const [failure] = raw.browserFailures
    assert.equal(new URL(failure.url).pathname, WORKER_PATH)
    assert.equal(failure.type, 'Fetch')
    assert.equal(failure.errorText, 'net::ERR_ABORTED')
    assert.equal(failure.canceled, true)
    assert.ok(failure.afterMs >= 0)
    release(script)
  } finally {
    await page.close()
  }
})

test("chromium: a reload the page asks for is reported; the test's own navigation is not", async () => {
  const { page, raw } = await openPage()
  try {
    await page.goto(`${origin}/second`)
    assert.deepEqual(raw.navigations, [])
    const loaded = page.waitForEvent('load')
    await page.evaluate('setTimeout(() => location.reload(), 0); undefined')
    await loaded
    assert.equal(raw.navigations.length, 1)
    assert.equal(raw.navigations[0].reason, 'reload')
    assert.equal(new URL(raw.navigations[0].url).pathname, '/second')
  } finally {
    await page.close()
  }
})
