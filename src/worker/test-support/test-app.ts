import { memoryAdapter } from 'better-auth/adapters/memory'

import { createAuth } from '../auth/auth'
import { type RateLimitStorage, unlimitedRateLimitStorage } from '../auth/rate-limit'
import type { AccountOAuthConfiguration } from '../auth/social-providers'
import { revokeAccountCloudConnections } from '../cloud/connections'
import { createConsoleEmailSender, type DevMailbox } from '../email/console'
import { validateEnv } from '../env'
import { createApp } from '../index'
import { parseVersionedSecrets, referralTokenSecrets } from '../secrets'
import type { ImportLimiter, Services } from '../services'
import { createMemoryAccountDeletionStore } from './memory-account-deletion-store'
import { createMemoryAccountStore } from './memory-account-store'
import { createMemoryApiTokenStore } from './memory-api-token-store'
import { createMemoryAuditStore } from './memory-audit-store'
import { createMemoryCloudStore } from './memory-cloud-store'
import { createMemoryFolderStore } from './memory-folder-store'
import { createMemoryGuidanceStore } from './memory-guidance-store'
import { createMemoryPersonalDataStore } from './memory-personal-data-store'
import { createMemoryPlanStore } from './memory-plan-store'
import { createMemoryRecentStore } from './memory-recent-store'
import {
  createMemoryAssetStore,
  createMemoryObjectStore,
  createMemoryObservabilityStore,
  createMemoryOrganizationStore,
  createMemoryUserStore,
  createMemoryPhotoStore,
  createMemoryShareStore,
  createMemoryWatermarkStore,
} from './memory-stores'
import { createMemoryUploadStore } from './memory-upload-store'
import { createMemoryWorkspaceAccessStore } from './memory-workspace-access-store'
import { createMemoryWorkspacePolicyStore } from './memory-workspace-policy-store'

export const TEST_APP_URL = 'http://localhost:5273'
export const TEST_SECRET = 'test-secret-with-at-least-thirty-two-characters'

/**
 * Binding placeholder. The memory adapter never touches these and the env
 * validator only checks that a binding is an object, so an empty object
 * stands in. The `never` cast is the single place test code pretends to hold
 * a Cloudflare binding.
 */
function notABinding(): never {
  return {} as never
}

/**
 * The generated `Env` carries only the non-secret vars from wrangler.jsonc
 * (typegen deliberately ignores .dev.vars); tests add the secrets they set.
 */
export type TestEnv = Env & {
  BETTER_AUTH_SECRET: string
  BETTER_AUTH_SECRETS?: string
  SHARE_TOKEN_SECRET?: string
  SHARE_TOKEN_PREVIOUS_SECRET?: string
  REFERRAL_TOKEN_SECRET?: string
  REFERRAL_TOKEN_PREVIOUS_SECRET?: string
  GOOGLE_PICKER_API_KEY?: string
  TURNSTILE_SITE_KEY?: string
  TURNSTILE_SECRET_KEY?: string
  CLOUD_TOKEN_SECRET?: string
  CLOUD_TOKEN_PREVIOUS_SECRET?: string
  GOOGLE_CLOUD_CLIENT_SECRET?: string
  MICROSOFT_CLOUD_CLIENT_SECRET?: string
  DROPBOX_APP_SECRET?: string
  API_TOKEN_SECRET?: string
  API_TOKEN_PREVIOUS_SECRET?: string
  API_ACCESS_ENABLED?: 'true' | 'false'
}

export function createTestEnv(overrides: Partial<TestEnv> = {}): TestEnv {
  return {
    APP_ENV: 'test',
    APP_URL: TEST_APP_URL,
    BETTER_AUTH_SECRET: TEST_SECRET,
    EMAIL_PROVIDER: 'console',
    EMAIL_FROM: 'no-reply@example.test',
    DB: notABinding(),
    BUCKET: notABinding(),
    SEND_EMAIL: notABinding(),
    AUTH_RATE_LIMITER: notABinding(),
    API_RATE_LIMITER: notABinding(),
    IMPORT_RATE_LIMITER: notABinding(),
    ASSETS: notABinding(),
    ...overrides,
  }
}

export interface TestHarness {
  plans: ReturnType<typeof createMemoryPlanStore>
  app: ReturnType<typeof createApp>
  env: TestEnv
  services: Services
  mailbox: DevMailbox
  audit: ReturnType<typeof createMemoryAuditStore>
  objects: ReturnType<typeof createMemoryObjectStore>
}

export interface TestHarnessOptions {
  cloudConnections?:
    | Partial<
        Pick<
          TestEnv,
          | 'CLOUD_TOKEN_SECRET'
          | 'CLOUD_TOKEN_PREVIOUS_SECRET'
          | 'GOOGLE_CLOUD_CLIENT_SECRET'
          | 'MICROSOFT_CLOUD_CLIENT_SECRET'
          | 'DROPBOX_APP_SECRET'
          | 'GOOGLE_OAUTH_CLIENT_ID'
          | 'MICROSOFT_CLIENT_ID'
          | 'DROPBOX_APP_KEY'
        >
      >
    | undefined
  /** Overrides domain-separated token and auth-rotation secrets for tests. */
  secrets?:
    | Partial<
        Pick<
          TestEnv,
          | 'BETTER_AUTH_SECRET'
          | 'BETTER_AUTH_SECRETS'
          | 'SHARE_TOKEN_SECRET'
          | 'SHARE_TOKEN_PREVIOUS_SECRET'
          | 'REFERRAL_TOKEN_SECRET'
          | 'REFERRAL_TOKEN_PREVIOUS_SECRET'
        >
      >
    | undefined
  accountOAuth?: AccountOAuthConfiguration | undefined
  /** Exercise real production signup admission rather than the fixture bootstrap. */
  invitationOnly?: boolean | undefined
  /** Replaces the never-limiting default, for tests that exercise 429 paths. */
  rateLimit?: RateLimitStorage | undefined
  /** Replaces the always-allow import limiter, for tests that exercise the 429 path. */
  importLimiter?: ImportLimiter | undefined
  /** Turns on the production breached-password check; the test stubs the range API. */
  checkBreachedPasswords?: boolean | undefined
  /** Enables Turnstile with the given secret; verification calls go to `siteVerifyUrl`. */
  captcha?: { secretKey: string; siteVerifyUrl: string; siteKey: string } | undefined
  /** Sets cloud-import picker vars, for tests that assert /api/config publishes them. */
  cloudImport?:
    | Partial<
        Pick<
          TestEnv,
          | 'GOOGLE_OAUTH_CLIENT_ID'
          | 'GOOGLE_PICKER_API_KEY'
          | 'GOOGLE_PICKER_APP_ID'
          | 'MICROSOFT_CLIENT_ID'
          | 'DROPBOX_APP_KEY'
        >
      >
    | undefined
  /** Configures Pro/Team API access flags and key rotation secrets in tests. */
  apiAccess?:
    | Partial<
        Pick<TestEnv, 'API_ACCESS_ENABLED' | 'API_TOKEN_SECRET' | 'API_TOKEN_PREVIOUS_SECRET'>
      >
    | undefined
}

export function createTestHarness(options: TestHarnessOptions = {}): TestHarness {
  const env = createTestEnv({
    ...(options.captcha !== undefined && {
      TURNSTILE_SITE_KEY: options.captcha.siteKey,
      TURNSTILE_SECRET_KEY: options.captcha.secretKey,
    }),
    ...options.cloudImport,
    ...options.cloudConnections,
    ...options.secrets,
    ...options.apiAccess,
  })
  const config = validateEnv(env)
  const mailbox = createConsoleEmailSender()
  const audit = createMemoryAuditStore()
  const tables = {
    user: [],
    session: [],
    account: [],
    verification: [],
    organization: [],
    member: [],
    invitation: [],
    twoFactor: [],
    passkey: [],
  }
  const accounts = createMemoryAccountStore(tables, referralTokenSecrets(config))
  const plans = createMemoryPlanStore(tables, accounts)
  const apiTokens = createMemoryApiTokenStore(tables, audit, plans)
  const workspaceAccess = createMemoryWorkspaceAccessStore(tables, audit, plans)
  const assets = createMemoryAssetStore()
  const photos = createMemoryPhotoStore()
  const organizations = createMemoryOrganizationStore(tables)
  const watermarks = createMemoryWatermarkStore(audit)
  const uploads = createMemoryUploadStore({
    assets,
    photos,
    organizations,
    audit,
    watermarks,
    plans,
  })
  const shares = createMemoryShareStore()
  const cloud = createMemoryCloudStore()
  const deletions = createMemoryAccountDeletionStore(tables, {
    accounts,
    uploads,
    photos,
    assets,
    watermarks,
    shares,
  })
  const authSecrets =
    config.BETTER_AUTH_SECRETS === undefined
      ? undefined
      : (parseVersionedSecrets(config.BETTER_AUTH_SECRETS) ?? undefined)
  const auth = createAuth({
    database: memoryAdapter(tables),
    secret: config.BETTER_AUTH_SECRET,
    ...(authSecrets !== undefined && { secrets: authSecrets }),
    appUrl: config.APP_URL,
    email: mailbox,
    accounts,
    plans,
    reserveWorkspaceInvitation: async (organizationId, actorId, invitationId) =>
      await workspaceAccess.reserveInvitationEmail(organizationId, actorId, invitationId),
    accountOAuth: options.accountOAuth,
    hasWorkspaceContent: async (organizationId) => await uploads.hasContent(organizationId),
    deletions,
    revokeCloudConnections: async (userId) =>
      await revokeAccountCloudConnections({ config, cloud }, userId),
    audit,
    rateLimit: unlimitedRateLimitStorage,
    rateLimitEnabled: false,
    canSignUpWithoutInvitation: options.invitationOnly !== true,
    checkBreachedPasswords: options.checkBreachedPasswords === true,
    ...(options.captcha !== undefined && {
      captcha: {
        secretKey: options.captcha.secretKey,
        siteVerifyUrl: options.captcha.siteVerifyUrl,
      },
    }),
  })
  const objects = createMemoryObjectStore()
  const services: Services = {
    plans,
    config,
    db: notABinding(),
    auth,
    email: mailbox,
    accounts,
    apiTokens,
    deletions,
    audit,
    workspaceAccess,
    workspacePolicies: createMemoryWorkspacePolicyStore(tables, audit),
    cloud,
    folders: createMemoryFolderStore(tables, photos, watermarks, audit),
    personalData: createMemoryPersonalDataStore(tables),
    guidance: createMemoryGuidanceStore(),
    recents: createMemoryRecentStore(),
    watermarks,
    assets,
    photos,
    uploads,
    shares,
    organizations,
    users: createMemoryUserStore(tables),
    observability: createMemoryObservabilityStore(),
    objects,
    rateLimit: options.rateLimit ?? unlimitedRateLimitStorage,
    importLimiter: options.importLimiter ?? (() => Promise.resolve(true)),
    devMailbox: mailbox,
  }
  const app = createApp({ resolveServices: () => services })
  return { app, env, services, mailbox, audit, objects, plans }
}
