import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { fetchJson } from './api'
import { cn } from './cn'
import { initialsOf } from './initials'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('initialsOf', () => {
  it('takes the first letter of the first two words', () => {
    expect(initialsOf('Ada Lovelace')).toBe('AL')
    expect(initialsOf('  grace   brewster murray hopper ')).toBe('GB')
    expect(initialsOf('')).toBe('')
  })
})

describe('cn', () => {
  it('merges conditional classes and resolves tailwind conflicts', () => {
    expect(cn('px-2', false, 'px-4', { hidden: true })).toBe('px-4 hidden')
  })
})

describe('fetchJson', () => {
  const schema = z.object({ ok: z.boolean() })

  it('validates a successful payload', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({ ok: true }))),
    )
    await expect(fetchJson('/api/thing', schema)).resolves.toEqual({ ok: true })
  })

  it('throws ApiRequestError with the status on failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('', { status: 403 }))),
    )
    await expect(fetchJson('/api/thing', schema)).rejects.toMatchObject({
      name: 'ApiRequestError',
      status: 403,
      path: '/api/thing',
    })
  })

  it('rejects payloads that do not match the schema', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({ ok: 'yes' }))),
    )
    await expect(fetchJson('/api/thing', schema)).rejects.toBeInstanceOf(z.ZodError)
  })
})
