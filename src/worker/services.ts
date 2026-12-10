/**
 * Per-isolate service container. Everything here depends on the request
 * `env` (bindings and variables), so it is built lazily on the first request
 * and cached for the lifetime of the isolate, keyed on the env object.
 */
import { drizzleAdapter } from 'better-auth/adapters/drizzle'

import type { AccountDeletionStore } from './account-deletion-store'
import type { AccountStore } from './account-store'
import type { ApiTokenStore } from './api-token-store'
import type { AuditStore } from './audit'
import { type Auth, createAuth } from './auth/auth'
import { createBindingRateLimitStorage, type RateLimitStorage } from './auth/rate-limit'
import { revokeAccountCloudConnections } from './cloud/connections'
import type { CloudStore } from './cloud-store'
import { createDrizzleAccountDeletionStore } from './db/account-deletion-store'
import { createDrizzleAccountStore } from './db/account-store'
import { createDrizzleApiTokenStore } from './db/api-token-store'
import { createDrizzleAuditStore } from './db/audit-store'
import { createDatabase, type Database } from './db/client'
import { createDrizzleCloudStore } from './db/cloud-store'
import { createDrizzleFolderStore } from './db/folder-store'
import { createDrizzleGuidanceStore } from './db/guidance-store'
import {
  createDrizzleAssetStore,
  createDrizzlePhotoStore,
  createDrizzleShareStore,
  createDrizzleWatermarkStore,
  createR2ObjectStore,
} from './db/library-stores'
import { createDrizzleObservabilityStore } from './db/observability-store'
import { createDrizzleOrganizationStore } from './db/organization-store'
import { createDrizzlePersonalDataStore } from './db/personal-data-store'
import { createDrizzlePlanStore } from './db/plan-store'
import { createDrizzleRecentStore } from './db/recent-store'
import * as schema from './db/schema'
import { createDrizzleUploadStore } from './db/upload-store'
import { createDrizzleUserStore } from './db/user-store'
import { createDrizzleWorkspaceAccessStore } from './db/workspace-access-store'
import { createDrizzleWorkspacePolicyStore } from './db/workspace-policy-store'
import { createCloudflareEmailSender } from './email/cloudflare'
import { createConsoleEmailSender, type DevMailbox } from './email/console'
import type { EmailSender } from './email/sender'
import { validateEnv, type ValidatedEnv } from './env'
import type { FolderStore } from './folder-store'
import type { GuidanceStore } from './guidance-store'
import type { PersonalDataStore } from './personal-data-store'
import type { PlanStore } from './plan-store'
import type { RecentStore } from './recent-store'
import { parseVersionedSecrets, referralTokenSecrets } from './secrets'
import type {
  AssetStore,
  ObjectStore,
  ObservabilityStore,
  OrganizationStore,
  PhotoStore,
  ShareStore,
  UserStore,
  WatermarkStore,
} from './stores'
import type { UploadStore } from './upload-store'
import type { WorkspaceAccessStore } from './workspace-access-store'
import type { WorkspacePolicyStore } from './workspace-policy-store'

export interface Services {
  plans: PlanStore
  uploads: UploadStore
  config: ValidatedEnv
  db: Database
  auth: Auth
  accounts: AccountStore
  apiTokens: ApiTokenStore
  deletions: AccountDeletionStore
  workspaceAccess: WorkspaceAccessStore
  /** Workspace security policy (strong sign-in), enforced by `requireSession`. */
  workspacePolicies: WorkspacePolicyStore
  cloud: CloudStore
  folders: FolderStore
  guidance: GuidanceStore
  recents: RecentStore
  personalData: PersonalDataStore
  email: EmailSender
  audit: AuditStore
  watermarks: WatermarkStore
  assets: AssetStore
  photos: PhotoStore
  shares: ShareStore
  organizations: OrganizationStore
  users: UserStore
  observability: ObservabilityStore
  objects: ObjectStore
  /** Per-address limiter shared with Better Auth; public routes consume it too. */
  rateLimit: RateLimitStorage
  /** Checks and increments the per-account import-from-URL limit; true when the request may proceed. */
  importLimiter: ImportLimiter
  /** Present only with the console email provider (development and test). */
  devMailbox: DevMailbox | undefined
}

export type ImportLimiter = (key: string) => Promise<boolean>

const cache = new WeakMap<object, Services>()

function createEmailSender(config: ValidatedEnv): {
  email: EmailSender
  devMailbox: DevMailbox | undefined
} {
  switch (config.EMAIL_PROVIDER) {
    case 'console': {
      const mailbox = createConsoleEmailSender()
      return { email: mailbox, devMailbox: mailbox }
    }
    case 'cloudflare': {
      if (config.SEND_EMAIL === undefined) {
        // Unreachable: env validation refines this combination away. Kept as
        // a thrown error rather than a cast so the type system stays honest.
        throw new Error('SEND_EMAIL binding is required for the cloudflare email provider')
      }
      return {
        email: createCloudflareEmailSender(config.SEND_EMAIL, config.EMAIL_FROM),
        devMailbox: undefined,
      }
    }
  }
}

export function buildServices(config: ValidatedEnv): Services {
  const db = createDatabase(config.DB)
  const audit = createDrizzleAuditStore(db)
  const accounts = createDrizzleAccountStore(db, referralTokenSecrets(config))
  const plans = createDrizzlePlanStore(db)
  const workspaceAccess = createDrizzleWorkspaceAccessStore(db)
  const uploads = createDrizzleUploadStore(db)
  const deletions = createDrizzleAccountDeletionStore(db)
  const cloud = createDrizzleCloudStore(db)
  const { email, devMailbox } = createEmailSender(config)
  const rateLimit = createBindingRateLimitStorage(config.AUTH_RATE_LIMITER, config.API_RATE_LIMITER)
  const authSecrets =
    config.BETTER_AUTH_SECRETS === undefined
      ? undefined
      : (parseVersionedSecrets(config.BETTER_AUTH_SECRETS) ?? undefined)
  const auth = createAuth({
    database: drizzleAdapter(db, { provider: 'sqlite', schema }),
    secret: config.BETTER_AUTH_SECRET,
    ...(authSecrets !== undefined && { secrets: authSecrets }),
    appUrl: config.APP_URL,
    email,
    accounts,
    plans,
    reserveWorkspaceInvitation: async (organizationId, actorId, invitationId) =>
      await workspaceAccess.reserveInvitationEmail(organizationId, actorId, invitationId),
    hasWorkspaceContent: async (organizationId) => await uploads.hasContent(organizationId),
    deletions,
    revokeCloudConnections: async (userId) =>
      await revokeAccountCloudConnections({ config, cloud }, userId),
    accountOAuth: {
      ...(config.GOOGLE_AUTH_CLIENT_ID !== undefined &&
        config.GOOGLE_AUTH_CLIENT_SECRET !== undefined && {
          google: {
            clientId: config.GOOGLE_AUTH_CLIENT_ID,
            clientSecret: config.GOOGLE_AUTH_CLIENT_SECRET,
          },
        }),
      ...(config.MICROSOFT_AUTH_CLIENT_ID !== undefined &&
        config.MICROSOFT_AUTH_CLIENT_SECRET !== undefined && {
          microsoft: {
            clientId: config.MICROSOFT_AUTH_CLIENT_ID,
            clientSecret: config.MICROSOFT_AUTH_CLIENT_SECRET,
            tenantId: config.MICROSOFT_AUTH_TENANT_ID,
          },
        }),
    },
    audit,
    rateLimit,
    rateLimitEnabled: true,
    // The console mailbox cannot be enabled in production (env.ts). This keeps
    // disposable local test users possible without opening production admission.
    canSignUpWithoutInvitation: config.APP_ENV !== 'production' && devMailbox !== undefined,
    checkBreachedPasswords: config.APP_ENV === 'production',
    ...(config.TURNSTILE_SECRET_KEY !== undefined && {
      captcha: { secretKey: config.TURNSTILE_SECRET_KEY },
    }),
  })
  return {
    config,
    db,
    auth,
    email,
    accounts,
    apiTokens: createDrizzleApiTokenStore(db),
    deletions,
    workspaceAccess,
    workspacePolicies: createDrizzleWorkspacePolicyStore(db),
    cloud,
    folders: createDrizzleFolderStore(db),
    guidance: createDrizzleGuidanceStore(db),
    recents: createDrizzleRecentStore(db),
    personalData: createDrizzlePersonalDataStore(db),
    uploads,
    plans,
    audit,
    watermarks: createDrizzleWatermarkStore(db),
    assets: createDrizzleAssetStore(db),
    photos: createDrizzlePhotoStore(db),
    shares: createDrizzleShareStore(db),
    organizations: createDrizzleOrganizationStore(db),
    users: createDrizzleUserStore(db),
    observability: createDrizzleObservabilityStore(db),
    objects: createR2ObjectStore(config.BUCKET),
    rateLimit,
    importLimiter: async (key) => {
      const { success } = await config.IMPORT_RATE_LIMITER.limit({ key })
      return success
    },
    devMailbox,
  }
}

/**
 * Returns the services for this env, validating configuration on first use.
 *
 * @throws {EnvValidationError} when the environment is invalid.
 */
export function getServices(rawEnv: object): Services {
  const cached = cache.get(rawEnv)
  if (cached !== undefined) {
    return cached
  }
  const services = buildServices(validateEnv(rawEnv))
  cache.set(rawEnv, services)
  return services
}
