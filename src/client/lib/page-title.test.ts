import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { APP_NAME } from '../../shared/constants'
import { followPageHeadings, syncPageTitle } from './page-title'

const stops: (() => void)[] = []

beforeEach(() => {
  document.title = APP_NAME
})

afterEach(() => {
  for (const stop of stops.splice(0)) stop()
  document.body.replaceChildren()
})

describe('page titles', () => {
  it('names the page after its heading, then the app', () => {
    document.body.innerHTML = '<main><h1>  Watermark\n Library </h1></main>'
    syncPageTitle(APP_NAME)
    expect(document.title).toBe('Watermark Library · Lumafoil')
  })

  it('keeps the app name for a page without a heading', () => {
    document.body.innerHTML = '<main><p>Loading</p></main>'
    syncPageTitle(APP_NAME)
    expect(document.title).toBe('Lumafoil')
  })

  it('follows a heading that appears after a request finishes', async () => {
    document.body.innerHTML = '<main><p role="status">Loading</p></main>'
    stops.push(followPageHeadings())
    expect(document.title).toBe('Lumafoil')
    await new Promise((resolve) => setTimeout(resolve, 20))
    const main = document.querySelector('main')
    if (main === null) throw new Error('fixture missing')
    main.innerHTML = '<h1>Shared photo</h1>'
    await expect.poll(() => document.title).toBe('Shared photo · Lumafoil')
  })

  it('follows a heading whose text changes, as when the language changes', async () => {
    document.body.innerHTML = '<main><h1>Account settings</h1></main>'
    stops.push(followPageHeadings())
    expect(document.title).toBe('Account settings · Lumafoil')
    const heading = document.querySelector('h1')?.firstChild
    if (heading === null || heading === undefined) throw new Error('fixture missing')
    heading.textContent = 'Kontoeinstellungen'
    await expect.poll(() => document.title).toBe('Kontoeinstellungen · Lumafoil')
  })
})
