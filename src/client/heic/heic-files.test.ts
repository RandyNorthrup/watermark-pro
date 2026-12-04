import { expect, it } from 'vitest'

import { HEIC_ACCEPT, isHeicFile } from './heic-files'

it('recognises HEIC and HEIF by extension in any case, or by reported type', () => {
  for (const file of [
    { name: 'IMG_4521.HEIC', type: '' },
    { name: 'photo.heif', type: '' },
    { name: 'upload', type: 'image/heic' },
    { name: 'upload', type: 'image/heif' },
  ])
    expect(isHeicFile(file)).toBe(true)
  for (const file of [
    { name: 'photo.jpg', type: 'image/jpeg' },
    { name: 'notes.heic.txt', type: 'text/plain' },
    { name: 'heic', type: '' },
  ])
    expect(isHeicFile(file)).toBe(false)
})

it('offers both extensions and both types to file pickers', () => {
  expect(HEIC_ACCEPT.split(',')).toEqual(['.heic', '.heif', 'image/heic', 'image/heif'])
})
