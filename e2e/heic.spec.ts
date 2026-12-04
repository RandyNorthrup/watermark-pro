/**
 * HEIC journey against the production build: a person picks an iPhone-style
 * HEIC photo in the editor and in Bulk, it is converted on the device (the
 * browser's own decoder where it has one, libheif WASM in a worker otherwise),
 * and the watermarked exports have the photo's size and its real pixels. The
 * fixture is a 96x64 blue-to-red gradient made with macOS `sips`.
 */
import { readFile } from 'node:fs/promises'

import rasterize from 'sharp'

import { DEFAULT_TEXT_SPEC } from '../src/shared/watermark'
import { PREVIEW_ORIGIN } from './preview'
import {
  downloadBytes,
  downloadEditorExport,
  expect,
  expectAccessible,
  expectActiveWorkspace,
  navigateTo,
  pngSize,
  signUpAndVerify,
  test,
} from './support'

const runId = Date.now().toString(36)
const WIDTH = 96
const HEIGHT = 64
const FIXTURE = new URL('../src/client/heic/test-support/gradient-camera.heic', import.meta.url)

test('a HEIC photo opens in the editor and exports watermarked', async ({ page, request }) => {
  await signUpAndVerify(page, request, {
    name: 'Hana Heic',
    email: `heic-${runId}@example.test`,
    password: 'correct horse battery',
  })
  await navigateTo(page, 'Images')
  await page
    .getByLabel('Open a photo')
    .setInputFiles({ name: 'IMG_4521.HEIC', mimeType: '', buffer: await readFile(FIXTURE) })
  const designer = page.getByRole('tabpanel', { name: 'Watermark', exact: true })
  await designer.getByRole('textbox', { name: 'Text' }).fill('© HEIC test')
  await expect(page.getByRole('img', { name: /Photo with the watermark applied/ })).toBeVisible()
  await expect(page.getByText(/HEIC photo couldn't be read|is not an image/)).toHaveCount(0)
  await expectAccessible(page)

  const download = await downloadEditorExport(page, 'PNG')
  expect(download.suggestedFilename()).toMatch(/^IMG_4521/)
  const bytes = await downloadBytes(download)
  expect(pngSize(bytes)).toEqual({ width: WIDTH, height: HEIGHT })
  const pixels = await rasterize(bytes).removeAlpha().raw().toBuffer()
  const rowStart = 2 * WIDTH * 3
  // Blue on the left, red on the right: the photo's own pixels, upright.
  expect(pixels[rowStart + 2] ?? 0).toBeGreaterThan((pixels[rowStart] ?? 0) + 100)
  const rightPixel = rowStart + (WIDTH - 3) * 3
  expect(pixels[rightPixel] ?? 0).toBeGreaterThan((pixels[rightPixel + 2] ?? 0) + 100)
})

test('Bulk converts HEIC photos and exports each at its own size', async ({ page, request }) => {
  const person = {
    name: 'Bulk Heic',
    email: `bulk-heic-${runId}@example.test`,
    password: 'correct horse battery',
  }
  await signUpAndVerify(page, request, person)
  const { organization } = await expectActiveWorkspace(page, person, 'My workspace')
  const response = await page.request.post(`/api/orgs/${organization.id}/watermarks`, {
    headers: { origin: PREVIEW_ORIGIN },
    data: { name: 'Heic stamp', spec: DEFAULT_TEXT_SPEC },
  })
  expect(response.status()).toBe(201)
  await page.reload()
  await navigateTo(page, 'Bulk')
  const heic = await readFile(FIXTURE)
  await page.getByLabel('Add files', { exact: true }).setInputFiles([
    { name: 'first.HEIC', mimeType: '', buffer: heic },
    { name: 'second.heif', mimeType: 'image/heif', buffer: heic },
  ])
  const list = page.getByRole('list', { name: 'Files In This Batch', exact: true })
  await expect(list.getByRole('listitem')).toHaveCount(2)
  await page.getByRole('checkbox', { name: 'Heic stamp', exact: true }).check()
  await page.getByRole('combobox', { name: 'Format', exact: true }).click()
  await page.getByRole('option', { name: 'PNG', exact: true }).click()
  await page.getByLabel('File names', { exact: true }).fill('{name}-{width}x{height}')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByText(/2 of 2 finished/)).toBeVisible()
  for (const name of ['first-96x64.png', 'second-96x64.png'])
    await expect(page.getByRole('button', { name: `Download ${name}`, exact: true })).toBeVisible()
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download first-96x64.png', exact: true }).click()
  expect(pngSize(await downloadBytes(await pending))).toEqual({ width: WIDTH, height: HEIGHT })
})
