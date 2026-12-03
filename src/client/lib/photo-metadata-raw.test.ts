/**
 * An unreadable camera RAW yields empty metadata, as malformed EXIF in a JPEG
 * does, so Bulk admits the rest of the batch and the bad file fails on its own
 * when it is converted. Anything else (the RAW module failing to load) still
 * rejects. The RAW reader is controlled; its error class is the real one.
 */
import { afterEach, expect, it, vi } from 'vitest'

import { EMPTY_PHOTO_METADATA } from '../../shared/metadata'
import type * as RawClient from '../raw/raw-client'
import { RawReadError, readRawMetadata } from '../raw/raw-client'
import { readPhotoMetadata } from './photo-metadata'

vi.mock('../raw/raw-client', async (importOriginal) => ({
  ...(await importOriginal<typeof RawClient>()),
  readRawMetadata: vi.fn(),
}))

afterEach(() => {
  vi.mocked(readRawMetadata).mockReset()
})

const nef = new File([new Uint8Array(8)], 'broken.NEF', { type: '' })

it.each(['damaged', 'unsupported', 'memory', 'failed'] as const)(
  'returns empty metadata for a %s RAW instead of rejecting the batch',
  async (failure) => {
    vi.mocked(readRawMetadata).mockRejectedValue(new RawReadError(failure, 'unreadable'))
    await expect(readPhotoMetadata(nef)).resolves.toEqual(EMPTY_PHOTO_METADATA)
  },
)

it('still rejects when the failure is not a RAW read error', async () => {
  const failure = new TypeError('Failed to fetch dynamically imported module')
  vi.mocked(readRawMetadata).mockRejectedValue(failure)
  await expect(readPhotoMetadata(nef)).rejects.toBe(failure)
})
