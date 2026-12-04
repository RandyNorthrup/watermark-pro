import { passkeyClient } from '@better-auth/passkey/client'
import { adminClient, organizationClient, twoFactorClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'

import { accessControl, roles } from '../../shared/permissions'
import type { ShellOrganization } from '../../shared/shell-cache'
import { createAuthAccountHooks, withAuthAccountBoundary } from './auth-account'

/**
 * Better Auth browser client. Talks to `/api/auth/*` on the same origin, so
 * no base URL is configured. The organization plugin receives the same access
 * control statements as the server so `checkRolePermission` can hide controls
 * a user cannot use; the server remains the only enforcement point.
 */
export const authClient = withAuthAccountBoundary(
  createAuthClient({
    basePath: '/api/auth',
    fetchOptions: createAuthAccountHooks(),
    // Without a redirect option the two-factor plugin leaves the second step to
    // the sign-in page, which asks for the code in place.
    plugins: [
      organizationClient({ ac: accessControl, roles }),
      adminClient(),
      twoFactorClient(),
      passkeyClient(),
    ],
  }),
)

export type { ShellSession as SessionData } from '../../shared/shell-cache'
export type ActiveOrganization = ShellOrganization
