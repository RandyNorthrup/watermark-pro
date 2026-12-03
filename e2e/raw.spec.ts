/**
 * Camera RAW journey against the production build: a person picks a DNG in
 * the editor, it is converted on the device (FlashRaw WASM in a worker), and
 * the watermarked export has the RAW image's size and real marked pixels.
 * The DNG is synthetic (`src/client/raw/test-support/dng.ts`); real camera
 * files are 25–60 MB.
 */
import rasterize from 'sharp'

import { buildDng } from '../src/client/raw/test-support/dng'
import { DEFAULT_TEXT_SPEC } from '../src/shared/watermark'
import { PREVIEW_ORIGIN } from './preview'
import {
  downloadBytes,
  expect,
  expectAccessible,
  expectActiveWorkspace,
  navigateTo,
  pngSize,
  signUpAndVerify,
  test,
} from './support'

const runId = Date.now().toString(36)
const WIDTH = 320
const HEIGHT = 240

test('a camera RAW photo opens in the editor and exports watermarked', async ({
  page,
  request,
}) => {
  await signUpAndVerify(page, request, {
    name: 'Rae Raw',
    email: `raw-${runId}@example.test`,
    password: 'correct horse battery',
  })
  await navigateTo(page, 'Images')
  const dng = buildDng({
    width: WIDTH,
    height: HEIGHT,
    make: 'Lumafoil',
    model: 'Test Camera',
    dateTimeOriginal: '2026:12:02 10:20:30',
    iso: 400,
  })
  await page
    .getByLabel('Open a photo')
    .setInputFiles({ name: 'IMG_0001.DNG', mimeType: '', buffer: Buffer.from(dng) })
  const designer = page.getByRole('tabpanel', { name: 'Watermark', exact: true })
  await designer.getByRole('textbox', { name: 'Text' }).fill('© RAW test')
  const preview = page.getByRole('img', { name: /Photo with the watermark applied/ })
  await expect(preview).toBeVisible()
  await expect(page.getByText(/RAW file couldn't be read|isn't supported yet/)).toHaveCount(0)
  await expectAccessible(page)

  await page.getByRole('button', { name: 'Save Image' }).click()
  await page.getByRole('combobox', { name: 'Format' }).click()
  await page.getByRole('option', { name: 'PNG' }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^IMG_0001/)
  const bytes = await downloadBytes(download)
  expect(pngSize(bytes)).toEqual({ width: WIDTH, height: HEIGHT })
  const pixels = await rasterize(bytes).removeAlpha().raw().toBuffer()
  const rowStart = (HEIGHT / 2) * WIDTH * 3
  // The decoded mosaic is a left-to-right gradient under the mark.
  expect(pixels[rowStart + (WIDTH - 4) * 3] ?? 0).toBeGreaterThan((pixels[rowStart] ?? 0) + 80)
})

test('Bulk converts camera RAW photos and exports each at its own size', async ({
  page,
  request,
}) => {
  const person = {
    name: 'Bulk Raw',
    email: `bulk-raw-${runId}@example.test`,
    password: 'correct horse battery',
  }
  await signUpAndVerify(page, request, person)
  const { organization } = await expectActiveWorkspace(page, person, 'My workspace')
  const response = await page.request.post(`/api/orgs/${organization.id}/watermarks`, {
    headers: { origin: PREVIEW_ORIGIN },
    data: { name: 'Raw stamp', spec: DEFAULT_TEXT_SPEC },
  })
  expect(response.status()).toBe(201)
  await page.reload()
  await navigateTo(page, 'Bulk')
  await page.getByLabel('Add files', { exact: true }).setInputFiles([
    { name: 'wide.NEF', mimeType: '', buffer: Buffer.from(buildDng({ width: 320, height: 200 })) },
    { name: 'tall.cr3', mimeType: '', buffer: Buffer.from(buildDng({ width: 200, height: 320 })) },
  ])
  const list = page.getByRole('list', { name: 'Files In This Batch', exact: true })
  await expect(list.getByRole('listitem')).toHaveCount(2)
  await page.getByRole('checkbox', { name: 'Raw stamp', exact: true }).check()
  await page.getByRole('combobox', { name: 'Format', exact: true }).click()
  await page.getByRole('option', { name: 'PNG', exact: true }).click()
  await page.getByLabel('File names', { exact: true }).fill('{name}-{width}x{height}')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByText(/2 of 2 finished/)).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Download wide-320x200.png', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Download tall-200x320.png', exact: true }),
  ).toBeVisible()
})
