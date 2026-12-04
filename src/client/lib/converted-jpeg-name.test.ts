import { expect, it } from 'vitest'

import { convertedJpegName } from './converted-jpeg-name'

it('keeps the base name and swaps only the last extension for .jpg', () => {
  expect(convertedJpegName('IMG_0001.CR3')).toBe('IMG_0001.jpg')
  expect(convertedJpegName('shoot.day1.nef')).toBe('shoot.day1.jpg')
  expect(convertedJpegName('IMG_4521.HEIC')).toBe('IMG_4521.jpg')
  expect(convertedJpegName('no-extension')).toBe('no-extension.jpg')
})
