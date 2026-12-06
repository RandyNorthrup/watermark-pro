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
})
