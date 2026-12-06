import { describe, expect, it, vi } from 'vitest'

import { createLumafoilApiClient, LumafoilApiError } from './api-client'

describe('LumafoilApiClient', () => {
  it('sends Bearer authorization against /api/v1/* and never leaks the token in errors', async () => {
    const secretToken = ['lf', 'test', 'fixturekey01', 'a'.repeat(43)].join('_')
    const fetchMock = vi.fn<typeof fetch>((input, init) => {
      let url: string
      if (typeof input === 'string') {
        url = input
      } else {
        url = input instanceof URL ? input.href : input.url
      }
      const headers = new Headers(init?.headers)
      expect(headers.get('authorization')).toBe(`Bearer ${secretToken}`)
      return Promise.resolve(
        url.endsWith('/api/v1/presets')
          ? Response.json({ watermarks: [] }, { status: 200 })
          : Response.json({ error: 'plan_required' }, { status: 403 }),
      )
    })

    const client = createLumafoilApiClient({
      baseUrl: 'https://lumafoil.com/app',
      token: secretToken,
      fetchImpl: fetchMock,
    })

    expect(await client.listPresets()).toEqual([])
    await expect(client.listShares()).rejects.toMatchObject({
      name: 'LumafoilApiError',
      status: 403,
      code: 'plan_required',
    })
    try {
      await client.listShares()
    } catch (error) {
      expect(error).toBeInstanceOf(LumafoilApiError)
      expect((error as Error).message).not.toContain(secretToken)
    }
  })

  it('rejects empty tokens and unsupported URL protocols', () => {
    expect(() =>
      createLumafoilApiClient({ baseUrl: 'https://lumafoil.com', token: ' '.repeat(3) }),
    ).toThrow('LUMAFOIL_API_TOKEN')
    expect(() => createLumafoilApiClient({ baseUrl: 'file:///etc/passwd', token: 'tok' })).toThrow(
      'https://',
    )
  })

  it('sends listPhotos search text under the server search query parameter', async () => {
    const requestedUrls: string[] = []
    const fetchMock = vi.fn<typeof fetch>((input) => {
      let url: string
      if (typeof input === 'string') {
        url = input
      } else {
        url = input instanceof URL ? input.href : input.url
      }
      requestedUrls.push(url)
      return Promise.resolve(Response.json({ photos: [], nextCursor: null }, { status: 200 }))
    })
    const client = createLumafoilApiClient({
      baseUrl: 'https://lumafoil.com',
      token: 'lf_test_token',
      fetchImpl: fetchMock,
    })

    await client.listPhotos({ query: 'wedding', folderId: 'folder-1', cursor: 'next-1' })
    expect(requestedUrls).toHaveLength(1)
    const parsed = new URL(requestedUrls[0]!)
    expect(parsed.pathname).toBe('/api/v1/photos')
    expect(parsed.searchParams.get('search')).toBe('wedding')
    expect(parsed.searchParams.get('query')).toBeNull()
    expect(parsed.searchParams.get('folderId')).toBe('folder-1')
    expect(parsed.searchParams.get('cursor')).toBe('next-1')
  })
})
