/**
 * Better Auth configuration.
 *
 * Built by a function rather than a module-level constant because every
 * dependency (database, email, rate limiter, base URL) arrives with the
 * request `env` on Workers. The same builder feeds the Better Auth CLI schema
 * generator with stub dependencies, so the D1 schema can never drift from
 * the runtime configuration.
 */
import { passkey } from '@better-auth/passkey'
import type { BetterAuthOptions } from 'better-auth'
import type { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api'
import { admin } from 'better-auth/plugins/admin'
import { adminAc, userAc } from 'better-auth/plugins/admin/access'
import { haveIBeenPwned } from 'better-auth/plugins/haveibeenpwned'
import { organization } from 'better-auth/plugins/organization'
import { twoFactor } from 'better-auth/plugins/two-factor'
import { z } from 'zod'

import { MEMBERSHIP_COHORT, membershipCohortSchema } from '../../shared/api-accounts'
import {
  APP_NAME,
  AUTH_COOKIE_PREFIX,
  AUTH_RATE_LIMIT,
  DISABLED_AUTH_PATHS,
  INVITATION_TTL_SECONDS,
  OAUTH_STATE_TTL_SECONDS,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  SESSION_EXPIRES_IN_SECONDS,
  SESSION_UPDATE_AGE_SECONDS,
  VERIFICATION_TOKEN_TTL_SECONDS,
} from '../../shared/constants'
import { LOCALE_CODES } from '../../shared/locales'
import { accessControl, roles } from '../../shared/permissions'
import { WORKSPACE_CREATION_KIND, workspaceCapacity } from '../../shared/plans'
import { SITE_ROLE } from '../../shared/site-roles'
import { newOrganizationSchema } from '../../shared/validation'
import { WORKSPACE_ACCESS_POLICY } from '../../shared/workspace-access'
import type { AccountDeletionStore } from '../account-deletion-store'
import type { AccountStore } from '../account-store'
import type { AuditStore } from '../audit'
import type { CloudRevocation } from '../cloud/connections'
import type { EmailSender } from '../email/sender'
import type { PlanStore } from '../plan-store'
import type { VersionedSecret } from '../secrets'
import type { WorkspaceAccessStore } from '../workspace-access-store'
import { accountDeletionHook } from './account-deletion'
import { humanVerificationPlugins } from './human-verification'
import {
  acceptSiteAdmission,
  invitationAdmission,
  validateAccountAdmission,
} from './invitation-admission'
import { authenticationLogger } from './logger'
import type { RateLimitStorage } from './rate-limit'
import { credentialProofForNewSession, strongSignInForNewSession } from './recent-authentication'
import { capSessionRenewal, skipRenewalAtLifetimeEnd } from './session-lifetime'
import { accountSocialProviders, type AccountOAuthConfiguration } from './social-providers'
import { invitationEmail, resetPasswordEmail, verificationEmail } from './templates'

/** Adapter factory shape shared by every Better Auth adapter package. */
export type DatabaseAdapter = ReturnType<typeof drizzleAdapter>

/**
 * The user's saved interface language (M18). Validated against the shipped
 * locales so `updateUser` (via `PATCH /api/me`) can never persist free text.
 */
const localeFieldSchema = z.union(LOCALE_CODES.map((code) => z.literal(code)))

const workspaceInvitationResultSchema = z.object({
  id: z.string(),
  organizationId: z.string(),
  email: z.email(),
})

const ADMIN_AUDIT_ACTIONS: Record<string, string> = {
  '/admin/ban-user': 'admin.user_banned',
  '/admin/unban-user': 'admin.user_unbanned',
  '/admin/set-role': 'admin.role_set',
  '/admin/remove-user': 'admin.user_removed',
  '/admin/revoke-user-sessions': 'admin.sessions_revoked',
}

export interface AuthDependencies {
  /** Better Auth database adapter: drizzle over D1 in production, memory in Node tests. */
  accountOAuth?: AccountOAuthConfiguration | undefined
  accounts: AccountStore
  plans: PlanStore
  hasWorkspaceContent: (organizationId: string) => Promise<boolean>
  database: DatabaseAdapter
  secret: string
  /** Optional versioned rotation ring (`BETTER_AUTH_SECRETS`); entry 0 is active. */
  secrets?: readonly VersionedSecret[] | undefined
  /** Public origin, e.g. https://lumafoil.com */
  appUrl: string
  email: EmailSender
  rateLimit: RateLimitStorage
  /** Mandatory in production; binds admission/recovery challenges to canonical hostname and action. */
  captcha?: { secretKey: string; siteVerifyUrl?: string | undefined } | undefined
  audit: AuditStore
  /** Rate limiting is disabled only for the Node unit tests, which have no binding. */
  rateLimitEnabled: boolean
  /** Explicit fixture bootstrap only; production always uses invitation admission. */
  canSignUpWithoutInvitation?: boolean | undefined
  /**
   * Refuse passwords found in the Have I Been Pwned corpus (only the first five
   * characters of the password's SHA-1 leave the Worker). On in production;
   * off in development and tests, which must not depend on an outside service.
   */
  checkBreachedPasswords?: boolean | undefined
  /** CLI schema generation does not send email; runtime construction supplies the durable guard. */
  reserveWorkspaceInvitation?: WorkspaceAccessStore['reserveInvitationEmail']
  /** Account deletion's policy queries and storage staging (`./account-deletion`). */
  deletions: AccountDeletionStore
  /** Disconnects a deleted account's cloud storage connections, revoking them at the provider. */
  revokeCloudConnections: (userId: string) => Promise<CloudRevocation[]>
}

/** Shown when a new password appears in a known breach. */
export const BREACHED_PASSWORD_MESSAGE =
  'This password has appeared in a data breach. Choose a different password.'

export function buildAuthOptions(deps: AuthDependencies) {
  const appOrigin = new URL(deps.appUrl)
  async function requireSharedWorkspace({ organization }: { organization: { id: string } }) {
    if (await deps.accounts.isPrivateWorkspace(organization.id)) {
      throw new APIError('FORBIDDEN', {
        code: 'PRIVATE_WORKSPACE',
        message: 'Personal workspaces cannot be shared. Create a separate collaboration workspace.',
      })
    }
  }
  return {
    appName: APP_NAME,
    logger: authenticationLogger,
    // Better Call otherwise prints raw non-API errors after Better Auth's logger.
    // Let the outer Worker error handler emit the sanitized diagnostic instead.
    onAPIError: { throw: true },
    baseURL: deps.appUrl,
    // Better Auth endpoints that hand a sign-in provider's access or refresh
    // token to the browser. The app never needs them (cloud storage has its
    // own clients and keeps its tokens on the server).
    disabledPaths: DISABLED_AUTH_PATHS,
    basePath: '/api/auth',
    secret: deps.secret,
    ...(deps.secrets !== undefined && {
      secrets: deps.secrets.map(({ version, value }) => ({ version, value })),
    }),
    trustedOrigins: [appOrigin.origin],
    // Sessions at their absolute end are not rewritten on every request (./session-lifetime).
    database: skipRenewalAtLifetimeEnd(deps.database),
    socialProviders: accountSocialProviders(deps.accountOAuth),
    account: {
      encryptOAuthTokens: true,
      accountLinking: {
        enabled: true,
        // validateUserInfo permits only verified Google recovery for a matching
        // verified existing user with no sign-in methods; other links stay explicit.
        disableImplicitLinking: false,
        trustedProviders: ['google', 'microsoft'],
        allowDifferentEmails: false,
        allowUnlinkingAll: false,
      },
    },
    user: {
      // Deletion needs a recent sign-in (`/delete-user` is a sensitive path in
      // ./recent-authentication), not an emailed link, so accounts that sign in
      // only with Google or Microsoft can delete themselves too. The checks and
      // cleanup live in the `user.delete.before` hook below, which the
      // administrator removal path runs as well.
      deleteUser: { enabled: true },
      validateUserInfo: validateAccountAdmission(
        deps.accounts,
        deps.canSignUpWithoutInvitation === true,
      ),
      additionalFields: {
        membershipCohort: {
          type: 'string',
          required: true,
          input: false,
          defaultValue: MEMBERSHIP_COHORT.pending,
          validator: { input: membershipCohortSchema },
        },
        // Nullable until the user picks a language; the validator rejects any
        // code outside SUPPORTED_LOCALES before it reaches the database.
        locale: {
          type: 'string',
          required: false,
          input: true,
          validator: { input: localeFieldSchema },
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: VERIFICATION_TOKEN_TTL_SECONDS,
      sendResetPassword: async ({ user, url }) => {
        await deps.email.send(resetPasswordEmail(user.email, url))
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      expiresIn: VERIFICATION_TOKEN_TTL_SECONDS,
      sendVerificationEmail: async ({ user, url }) => {
        await deps.email.send(verificationEmail(user.email, url))
      },
    },
    session: {
      expiresIn: SESSION_EXPIRES_IN_SECONDS,
      updateAge: SESSION_UPDATE_AGE_SECONDS,
      additionalFields: {
        credentialVerifiedAt: { type: 'date', required: false, input: false },
        // Set only by a passkey or second-factor sign-in (./recent-authentication).
        strongSignInAt: { type: 'date', required: false, input: false },
      },
    },
    rateLimit: {
      enabled: deps.rateLimitEnabled,
      window: AUTH_RATE_LIMIT.windowSeconds,
      max: AUTH_RATE_LIMIT.max,
      customStorage: deps.rateLimit,
    },
    advanced: {
      cookiePrefix: AUTH_COOKIE_PREFIX,
      cookies: { state: { attributes: { maxAge: OAUTH_STATE_TTL_SECONDS } } },
      useSecureCookies: appOrigin.protocol === 'https:',
      defaultCookieAttributes: {
        sameSite: 'lax',
        httpOnly: true,
        path: '/',
      },
      ipAddress: {
        ipAddressHeaders: ['cf-connecting-ip'],
      },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session, context) => {
            const credentialVerifiedAt = await credentialProofForNewSession(context?.path)
            const strongSignInAt = strongSignInForNewSession(
              context?.path,
              session['strongSignInAt'],
            )
            const previous =
              context == null || credentialVerifiedAt === null
                ? null
                : await getSessionFromCtx(context)
            const selection: unknown = previous?.session['activeOrganizationId']
            let activeOrganizationId: string | null = null
            if (typeof selection === 'string' && previous?.user.id === session.userId) {
              const membership = await context?.context.adapter.findOne({
                model: 'member',
                where: [
                  { field: 'organizationId', value: selection },
                  { field: 'userId', value: session.userId },
                ],
              })
              if (membership != null) activeOrganizationId = selection
            }
            return {
              data: { ...session, credentialVerifiedAt, strongSignInAt, activeOrganizationId },
            }
          },
        },
        update: { before: capSessionRenewal },
      },
      // Identity tokens are used during callback verification only. Better Auth's
      // encryptOAuthTokens protects access/refresh tokens but does not transform
      // every idToken write path, so do not persist identity-token claims at all.
      account: {
        create: { before: (account) => Promise.resolve({ data: { ...account, idToken: null } }) },
        update: { before: (account) => Promise.resolve({ data: { ...account, idToken: null } }) },
      },
      user: {
        delete: {
          before: accountDeletionHook({
            accounts: deps.accounts,
            deletions: deps.deletions,
            hasWorkspaceContent: deps.hasWorkspaceContent,
            revokeCloudConnections: deps.revokeCloudConnections,
            audit: deps.audit,
          }),
        },
        update: {
          after: async (user) => {
            if ('banned' in user && user['banned'] === true)
              await deps.accounts.revokePendingAdmissions(user.id)
            if ('role' in user && user['role'] === SITE_ROLE.user)
              await deps.accounts.revokePendingAdministratorAdmissions(user.id)
          },
        },
        create: {
          before: (user) =>
            Promise.resolve({
              data: { ...user, image: null, membershipCohort: MEMBERSHIP_COHORT.pending },
            }),
          after: async (user, context) => {
            await acceptSiteAdmission(
              deps.accounts,
              context?.headers,
              user,
              // The existing bypass admits disposable private fixtures only.
              // Public launch uses a separate policy after quotas are certified.
              deps.canSignUpWithoutInvitation === true
                ? MEMBERSHIP_COHORT.private
                : MEMBERSHIP_COHORT.public,
            )
            await deps.audit.append({
              actorUserId: user.id,
              actorName: user.name,
              action: 'user.signed_up',
              targetType: 'user',
              targetId: user.id,
            })
          },
        },
      },
    },
    plugins: [
      organization({
        ac: accessControl,
        roles,
        creatorRole: 'owner',
        schema: {
          organization: {
            additionalFields: {
              creationOwnerId: { type: 'string', required: false, input: false, returned: false },
              creationKind: {
                type: 'string',
                required: true,
                input: false,
                returned: false,
                defaultValue: WORKSPACE_CREATION_KIND.shared,
                validator: { input: z.enum(WORKSPACE_CREATION_KIND) },
              },
            },
          },
        },
        invitationExpiresIn: INVITATION_TTL_SECONDS,
        cancelPendingInvitationsOnReInvite: true,
        requireEmailVerificationOnInvitation: true,
        membershipLimit: async (_user, organization) =>
          workspaceCapacity(await deps.plans.get(organization.id)).members,
        // Delivery runs in our awaited after-hook: Better Auth's built-in
        // email callback swallows failures and otherwise returns false success.
        organizationHooks: {
          beforeCreateOrganization: async ({ organization, user }) => {
            const parsed = newOrganizationSchema.safeParse(organization)
            if (!parsed.success || parsed.data.slug.startsWith('personal-')) {
              throw new APIError('BAD_REQUEST', {
                code: 'INVALID_WORKSPACE',
                message: 'Use a valid workspace name and a non-reserved slug.',
              })
            }
            if (!(await deps.accounts.canCreateSharedWorkspace(user.id)))
              throw new APIError('FORBIDDEN', {
                code: 'WORKSPACE_CREATION_QUOTA',
                message: 'Shared workspace creation is unavailable for this account.',
              })
            return {
              data: {
                ...parsed.data,
                creationOwnerId: user.id,
                creationKind: WORKSPACE_CREATION_KIND.shared,
              },
            }
          },
          beforeAddMember: requireSharedWorkspace,
          beforeRemoveMember: requireSharedWorkspace,
          beforeUpdateMemberRole: requireSharedWorkspace,
          beforeCreateInvitation: requireSharedWorkspace,
          beforeAcceptInvitation: requireSharedWorkspace,
          beforeDeleteOrganization: async (data) => {
            await requireSharedWorkspace(data)
            if (await deps.hasWorkspaceContent(data.organization.id)) {
              throw new APIError('CONFLICT', {
                code: 'WORKSPACE_HAS_CONTENT',
                message:
                  'Remove saved content and finish storage cleanup before deleting the workspace.',
              })
            }
          },
          afterCreateOrganization: async ({ organization: org, user }) => {
            await deps.audit.append({
              organizationId: org.id,
              actorUserId: user.id,
              actorName: user.name,
              action: 'organization.created',
              targetType: 'organization',
              targetId: org.id,
            })
          },
          afterUpdateOrganization: async ({ organization: org, user }) => {
            if (org !== null) {
              await deps.audit.append({
                organizationId: org.id,
                actorUserId: user.id,
                actorName: user.name,
                action: 'organization.updated',
                targetType: 'organization',
                targetId: org.id,
              })
            }
          },
          afterDeleteOrganization: async ({ organization: org, user }) => {
            await deps.audit.append({
              organizationId: org.id,
              actorUserId: user.id,
              actorName: user.name,
              action: 'organization.deleted',
              targetType: 'organization',
              targetId: org.id,
            })
          },
          afterCreateInvitation: async ({ invitation, inviter }) => {
            await deps.audit.append({
              organizationId: invitation.organizationId,
              actorUserId: inviter.id,
              actorName: inviter.name,
              action: 'invitation.created',
              targetType: 'invitation',
              targetId: invitation.id,
              metadata: { email: invitation.email, role: invitation.role },
            })
          },
          afterCancelInvitation: async ({ invitation, cancelledBy }) => {
            await deps.audit.append({
              organizationId: invitation.organizationId,
              actorUserId: cancelledBy.id,
              actorName: cancelledBy.name,
              action: 'invitation.cancelled',
              targetType: 'invitation',
              targetId: invitation.id,
            })
          },
          afterAcceptInvitation: async ({ invitation, member, user }) => {
            await deps.audit.append({
              organizationId: invitation.organizationId,
              actorUserId: user.id,
              actorName: user.name,
              action: 'invitation.accepted',
              targetType: 'member',
              targetId: member.id,
              metadata: { role: member.role },
            })
          },
          afterUpdateMemberRole: async ({ member, previousRole, user }) => {
            await deps.audit.append({
              organizationId: member.organizationId,
              actorUserId: user.id,
              actorName: user.name,
              action: 'member.role_updated',
              targetType: 'member',
              targetId: member.id,
              metadata: { from: previousRole, to: member.role },
            })
          },
          afterRemoveMember: async ({ member, user }) => {
            await deps.audit.append({
              organizationId: member.organizationId,
              actorUserId: user.id,
              actorName: user.name,
              action: 'member.removed',
              targetType: 'member',
              targetId: member.id,
            })
          },
        },
      }),
      admin({
        defaultRole: SITE_ROLE.user,
        adminRoles: [SITE_ROLE.owner, SITE_ROLE.admin],
        roles: { owner: adminAc, admin: adminAc, user: userAc },
      }),
      ...humanVerificationPlugins(deps.captcha, appOrigin.hostname),
      haveIBeenPwned({
        enabled: deps.checkBreachedPasswords === true,
        customPasswordCompromisedMessage: BREACHED_PASSWORD_MESSAGE,
      }),
      // Authenticator-app codes with single-use backup codes. Turning it on
      // takes effect only after a code from the app is confirmed; repeated
      // wrong codes lock the account temporarily (the plugin's defaults).
      twoFactor({ issuer: APP_NAME }),
      // Passkeys sign in without a password. The device must verify the person
      // (biometric or PIN), so a passkey is two factors in one and a passkey
      // sign-in counts as full credential proof (recent-authentication.ts).
      passkey({
        rpID: appOrigin.hostname,
        rpName: APP_NAME,
        authenticatorSelection: { userVerification: 'required', residentKey: 'required' },
      }),
    ],
    hooks: {
      before: invitationAdmission(deps.accounts, deps.canSignUpWithoutInvitation === true),
      // Platform-admin actions are not covered by the organization hooks; record them here.
      after: createAuthMiddleware(async (ctx) => {
        if (
          ctx.path === '/organization/invite-member' &&
          !(ctx.context.returned instanceof APIError)
        ) {
          const invitation = workspaceInvitationResultSchema.parse(ctx.context.returned)
          const actor = ctx.context.session?.user
          if (actor === undefined) throw new APIError('FORBIDDEN')
          if (deps.reserveWorkspaceInvitation === undefined)
            throw new Error('Workspace invitation budget is not configured')
          const isAllowed = await deps.reserveWorkspaceInvitation(
            invitation.organizationId,
            actor.id,
            invitation.id,
          )
          if (!isAllowed)
            throw new APIError(
              'TOO_MANY_REQUESTS',
              {
                code: 'WORKSPACE_INVITATION_LIMIT',
                message: 'Too many workspace invitations. Try again in one hour.',
              },
              { 'retry-after': String(WORKSPACE_ACCESS_POLICY.sendWindowSeconds) },
            )
          const workspace = await ctx.context.adapter.findOne<{ name: string }>({
            model: 'organization',
            where: [{ field: 'id', value: invitation.organizationId }],
          })
          if (workspace === null) throw new APIError('FORBIDDEN')
          await deps.email.send(
            invitationEmail(
              invitation.email,
              workspace.name,
              actor.name,
              `${appOrigin.origin}/accept-invitation/${invitation.id}`,
            ),
          )
          return
        }
        const action = ADMIN_AUDIT_ACTIONS[ctx.path]
        const actor = ctx.context.session?.user
        if (action === undefined || actor === undefined) {
          return
        }
        const body: unknown = ctx.body
        const target =
          typeof body === 'object' &&
          body !== null &&
          'userId' in body &&
          typeof body.userId === 'string'
            ? body.userId
            : ''
        const role =
          typeof body === 'object' &&
          body !== null &&
          'role' in body &&
          typeof body.role === 'string'
            ? body.role
            : undefined
        await deps.audit.append({
          actorUserId: actor.id,
          actorName: actor.name,
          action,
          targetType: 'user',
          targetId: target,
          ...(role !== undefined && { metadata: { role } }),
        })
      }),
    },
  } satisfies BetterAuthOptions
}
