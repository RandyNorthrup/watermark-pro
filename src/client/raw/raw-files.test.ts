import { describe, expect, it } from 'vitest'

import { convertedRawName, isRawFile, RAW_ACCEPT } from './raw-files'

describe('RAW admission', () => {
  it('recognises the major camera formats by extension, in any case', () => {
    for (const name of [
      'a.CR2',
      'b.cr3',
      'c.NEF',
      'd.arw',
      'e.RAF',
      'f.dng',
      'g.orf',
      'h.rw2',
      'i.pef',
      'j.srw',
    ])
      expect(isRawFile({ name })).toBe(true)
  })

  it('leaves ordinary images and look-alikes alone', () => {
    for (const name of ['photo.jpg', 'photo.png', 'notes.cr2.txt', 'cr2', 'photo.heic'])
      expect(isRawFile({ name })).toBe(false)
  })

  it('offers dotted extensions to pickers and names the converted JPEG', () => {
    expect(RAW_ACCEPT.split(',')).toContain('.cr3')
    expect(convertedRawName('IMG_0001.CR3')).toBe('IMG_0001.jpg')
    expect(convertedRawName('shoot.day1.nef')).toBe('shoot.day1.jpg')
  })
})
