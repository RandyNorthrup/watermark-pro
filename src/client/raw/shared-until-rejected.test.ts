import { expect, it, vi } from 'vitest'

import { sharedUntilRejected } from './shared-until-rejected'

it('starts once and shares the result while it succeeds', async () => {
  const start = vi.fn(() => Promise.resolve('ready'))
  const ensure = sharedUntilRejected(start)
  await expect(Promise.all([ensure(), ensure()])).resolves.toEqual(['ready', 'ready'])
  await expect(ensure()).resolves.toBe('ready')
  expect(start).toHaveBeenCalledOnce()
})

it('shares a rejection with the callers waiting on it, then starts again', async () => {
  const offline = new Error('Failed to fetch')
  const start = vi.fn<() => Promise<string>>()
  start.mockRejectedValueOnce(offline).mockResolvedValueOnce('ready')
  const ensure = sharedUntilRejected(start)
  const waiting = [ensure(), ensure()]
  for (const attempt of waiting) await expect(attempt).rejects.toBe(offline)
  expect(start).toHaveBeenCalledOnce()
  await expect(ensure()).resolves.toBe('ready')
  await expect(ensure()).resolves.toBe('ready')
  expect(start).toHaveBeenCalledTimes(2)
})
