/** A certificate exception is restricted to the run's exact public key, never global trust. */
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'
import { test } from 'node:test'

import { chromium } from '@playwright/test'

import { createAuditCertificate } from './lib/audit-certificate.mjs'
import { launchAuditChrome } from './lib/audit-chrome.mjs'
import { startCompressingProxy } from './lib/compressing-proxy.mjs'

test('owned Chromium accepts the pinned HTTP2 certificate and rejects a different untrusted key', async () => {
  const upstream = createServer((_request, response) => {
    response.setHeader('content-type', 'text/html')
    response.end('<!doctype html><title>Loopback TLS proof</title><main>Real proxy response</main>')
  })
  // Everything is created inside the try so a setup failure (for example no
  // OpenSSL 3 on PATH) still closes what was opened; a listening server left
  // behind kept the test process, and the whole quality gate, from exiting.
  let trusted
  let wrong
  let correctProxy
  let wrongProxy
  let browser
  let chrome
  let stage = 'setup'
  try {
    await new Promise((resolve) => upstream.listen(0, '127.0.0.1', resolve))
    const address = upstream.address()
    assert.ok(address !== null && typeof address !== 'string')
    const origin = 'http://127.0.0.1:' + String(address.port)
    trusted = await createAuditCertificate()
    wrong = await createAuditCertificate()
    correctProxy = await startCompressingProxy({ upstream: origin, port: 0, tls: trusted })
    wrongProxy = await startCompressingProxy({ upstream: origin, port: 0, tls: wrong })
    stage = 'chrome-launch'
    assert.notEqual(trusted.browserFlag, wrong.browserFlag)
    assert.match(trusted.browserFlag, /^--ignore-certificate-errors-spki-list=/)
    const profile = path.join(trusted.directory, 'browser')
    await mkdir(profile)
    chrome = await launchAuditChrome({
      userDataDir: profile,
      chromePath: chromium.executablePath(),
      chromeFlags: ['--headless=new', trusted.browserFlag],
    })
    console.info('Audit certificate owned browser:', JSON.stringify({ pid: chrome.pid, profile }))
    stage = 'cdp-connect'
    browser = await chromium.connectOverCDP('http://127.0.0.1:' + String(chrome.port))
    stage = 'tls-assertions'
    const context = browser.contexts()[0]
    assert.ok(context)
    const page = await context.newPage()
    const response = await page.goto(correctProxy.origin)
    assert.equal(response.status(), 200)
    assert.equal(await page.locator('main').textContent(), 'Real proxy response')
    assert.equal(
      await page.evaluate(() => performance.getEntriesByType('navigation')[0].nextHopProtocol),
      'h2',
    )
    const rejected = await context.newPage()
    await assert.rejects(rejected.goto(wrongProxy.origin), /ERR_CERT_AUTHORITY_INVALID/)
    await rejected.close()
    const back = await page.reload()
    assert.equal(back.status(), 200)
  } catch (error) {
    const name = ['Error', 'AssertionError', 'TimeoutError', 'TypeError', 'RangeError'].includes(
      error.name,
    )
      ? error.name
      : 'unknown-error'
    console.error('Audit certificate observation:', JSON.stringify({ stage, name }))
    throw error
  } finally {
    await browser?.close()
    await chrome?.kill()
    await correctProxy?.close()
    await wrongProxy?.close()
    await trusted?.dispose()
    await wrong?.dispose()
    if (upstream.listening) await new Promise((resolve) => upstream.close(resolve))
  }
})
