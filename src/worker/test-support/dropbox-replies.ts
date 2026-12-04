import { vi } from 'vitest'

/**
 * A `fetch` stand-in that answers Dropbox's token exchange and account lookup
 * the way a successful connection does; callers queue the replies that follow
 * (such as the revocation) on the returned mock.
 */
export function dropboxConnectionFetch() {
  return vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      Response.json({
        access_token: 'dropbox-access',
        refresh_token: 'dropbox-refresh',
        expires_in: 3600,
        token_type: 'Bearer',
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        account_id: 'dropbox-owner',
        email: 'dropbox@example.test',
        name: { display_name: 'Cloud Owner' },
      }),
    )
}
