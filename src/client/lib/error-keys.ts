/**
 * Catalogue keys for the error codes the server sends. API routes answer with
 * the `{ error }` envelope; Better Auth and the app's auth hooks answer with an
 * upper-case `code` beside an English `message`. Codes missing here keep the
 * server's English message, so a new server code still says something useful
 * until it gains a key.
 */
import type { ApiError } from '../../shared/api-core'
import {
  ACCOUNT_DELETION_ERROR,
  API_ERROR_CODE,
  AUTH_RECENT_AUTHENTICATION_REQUIRED,
} from '../../shared/constants'
import type { MessageKey } from './user-facing-error'

const API_ERROR_KEYS = {
  [API_ERROR_CODE.notFound]: 'errors.api.notFound',
  [API_ERROR_CODE.internalError]: 'errors.api.internalError',
  [API_ERROR_CODE.invalidConfiguration]: 'errors.api.invalidConfiguration',
  [API_ERROR_CODE.unauthenticated]: 'errors.api.unauthenticated',
  [API_ERROR_CODE.forbidden]: 'errors.api.forbidden',
  [API_ERROR_CODE.validation]: 'errors.api.validation',
  [API_ERROR_CODE.rateLimited]: 'errors.api.rateLimited',
  [API_ERROR_CODE.conflict]: 'errors.api.conflict',
  [API_ERROR_CODE.payloadTooLarge]: 'errors.api.payloadTooLarge',
  [API_ERROR_CODE.unsupportedMedia]: 'errors.api.unsupportedMedia',
  [API_ERROR_CODE.quotaExceeded]: 'errors.api.quotaExceeded',
  [API_ERROR_CODE.invitationQuotaExceeded]: 'errors.api.invitationQuotaExceeded',
  [API_ERROR_CODE.recentAuthenticationRequired]: 'errors.api.recentAuthenticationRequired',
  [API_ERROR_CODE.unsupportedUrl]: 'errors.api.unsupportedUrl',
  [API_ERROR_CODE.strongSignInRequired]: 'errors.api.strongSignInRequired',
  [API_ERROR_CODE.strongSignInSetupRequired]: 'errors.api.strongSignInSetupRequired',
  [API_ERROR_CODE.planRequired]: 'errors.api.planRequired',
} as const satisfies Record<ApiError['error'], MessageKey>

/** Better Auth's codes the app's screens can reach, then the app's own auth codes. */
const AUTH_ERROR_KEYS = {
  INVALID_EMAIL_OR_PASSWORD: 'errors.auth.invalidEmailOrPassword',
  INVALID_EMAIL: 'errors.auth.invalidEmail',
  INVALID_PASSWORD: 'errors.auth.invalidPassword',
  USER_ALREADY_EXISTS: 'errors.auth.userAlreadyExists',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'errors.auth.userAlreadyExists',
  PASSWORD_TOO_SHORT: 'errors.auth.passwordTooShort',
  PASSWORD_TOO_LONG: 'errors.auth.passwordTooLong',
  PASSWORD_COMPROMISED: 'errors.auth.passwordCompromised',
  EMAIL_NOT_VERIFIED: 'errors.auth.emailNotVerified',
  EMAIL_ALREADY_VERIFIED: 'errors.auth.emailAlreadyVerified',
  INVALID_TOKEN: 'errors.auth.invalidToken',
  TOKEN_EXPIRED: 'errors.auth.tokenExpired',
  USER_NOT_FOUND: 'errors.auth.userNotFound',
  USER_EMAIL_NOT_FOUND: 'errors.auth.userEmailNotFound',
  SESSION_EXPIRED: 'errors.auth.sessionExpired',
  FAILED_TO_CREATE_USER: 'errors.auth.failedToCreateUser',
  FAILED_TO_CREATE_SESSION: 'errors.auth.failedToCreateSession',
  FAILED_TO_GET_USER_INFO: 'errors.auth.failedToGetUserInfo',
  SOCIAL_ACCOUNT_ALREADY_LINKED: 'errors.auth.accountAlreadyLinked',
  LINKED_ACCOUNT_ALREADY_EXISTS: 'errors.auth.accountAlreadyLinked',
  PROVIDER_NOT_FOUND: 'errors.auth.providerNotFound',
  BANNED_USER: 'errors.auth.bannedUser',
  INVALID_CAPTCHA_RESPONSE: 'errors.auth.humanVerificationRequired',
  MISSING_RESPONSE: 'errors.auth.humanVerificationRequired',
  VERIFICATION_FAILED: 'errors.auth.humanVerificationFailed',
  HUMAN_VERIFICATION_UNAVAILABLE: 'errors.auth.humanVerificationUnavailable',
  NO_ACTIVE_ORGANIZATION: 'errors.auth.noActiveWorkspace',
  ORGANIZATION_ALREADY_EXISTS: 'errors.auth.workspaceSlugTaken',
  ORGANIZATION_SLUG_ALREADY_TAKEN: 'errors.auth.workspaceSlugTaken',
  ORGANIZATION_NOT_FOUND: 'errors.auth.workspaceNotFound',
  YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS: 'errors.auth.workspaceLimitReached',
  ORGANIZATION_MEMBERSHIP_LIMIT_REACHED: 'errors.auth.membershipLimitReached',
  INVITATION_NOT_FOUND: 'errors.auth.invitationNotFound',
  FAILED_TO_RETRIEVE_INVITATION: 'errors.auth.invitationNotFound',
  YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION: 'errors.auth.invitationWrongRecipient',
  EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
    'errors.auth.invitationNeedsVerifiedEmail',
  INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION: 'errors.auth.inviterLeft',
  INVITATION_LIMIT_REACHED: 'errors.auth.invitationLimitReached',
  USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION: 'errors.auth.alreadyMember',
  USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION: 'errors.auth.alreadyInvited',
  YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION: 'errors.auth.inviteNotAllowed',
  YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER: 'errors.auth.onlyOwnerCannotLeave',
  MEMBER_NOT_FOUND: 'errors.auth.memberNotFound',
  YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER: 'errors.auth.memberRemoveNotAllowed',
  YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER: 'errors.auth.memberUpdateNotAllowed',
  ACCOUNT_CHANGED: 'errors.accountChanged',
  ACCOUNT_IDENTITY_PROTECTED: 'errors.auth.accountIdentityProtected',
  SITE_MANAGEMENT_PROTECTED: 'errors.auth.siteManagementProtected',
  IMPERSONATION_DISABLED: 'errors.auth.impersonationDisabled',
  IDENTITY_SCOPES_ONLY: 'errors.auth.identityScopesOnly',
  INVITATION_REQUIRED: 'errors.auth.invitationRequired',
  [AUTH_RECENT_AUTHENTICATION_REQUIRED]: 'errors.api.recentAuthenticationRequired',
  WORKSPACE_ACCESS_DENIED: 'errors.auth.workspaceAccessDenied',
  PRIVATE_WORKSPACE: 'errors.auth.privateWorkspace',
  INVALID_WORKSPACE: 'errors.auth.invalidWorkspace',
  WORKSPACE_CREATION_QUOTA: 'errors.auth.workspaceCreationUnavailable',
  WORKSPACE_INVITATION_LIMIT: 'errors.auth.workspaceInvitationLimit',
  WORKSPACE_HAS_CONTENT: 'errors.auth.workspaceHasContent',
  INVALID_CODE: 'errors.auth.twoFactorInvalidCode',
  INVALID_BACKUP_CODE: 'errors.auth.twoFactorInvalidBackupCode',
  ACCOUNT_TEMPORARILY_LOCKED: 'errors.auth.twoFactorLocked',
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: 'errors.auth.twoFactorTooManyAttempts',
  INVALID_TWO_FACTOR_COOKIE: 'errors.auth.twoFactorExpired',
  PASSKEY_NOT_FOUND: 'errors.auth.passkeyNotFound',
  AUTHENTICATION_FAILED: 'errors.auth.passkeyFailed',
  CHALLENGE_NOT_FOUND: 'errors.auth.passkeyExpired',
  ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED: 'errors.auth.passkeyAlreadyAdded',
  FAILED_TO_VERIFY_REGISTRATION: 'errors.auth.passkeyRegistrationFailed',
  UNABLE_TO_CREATE_SESSION: 'errors.auth.failedToCreateSession',
  [ACCOUNT_DELETION_ERROR.siteOwner]: 'errors.auth.accountDeletionSiteOwner',
  [ACCOUNT_DELETION_ERROR.personalWorkspaceShared]: 'errors.auth.accountDeletionPersonalShared',
  [ACCOUNT_DELETION_ERROR.soleOwner]: 'errors.auth.accountDeletionSoleOwner',
  [ACCOUNT_DELETION_ERROR.workspaceHasContent]: 'errors.auth.accountDeletionWorkspaceHasContent',
  [ACCOUNT_DELETION_ERROR.pending]: 'errors.auth.accountDeletionPending',
} as const satisfies Record<string, MessageKey>

// Maps, so a code such as `constructor` never resolves through the prototype.
const apiErrorKeys: ReadonlyMap<string, MessageKey> = new Map(Object.entries(API_ERROR_KEYS))
const authErrorKeys: ReadonlyMap<string, MessageKey> = new Map(Object.entries(AUTH_ERROR_KEYS))

/** The key for an API envelope code or an auth code, or null when the code is unknown. */
export function errorKeyForCode(code: string | null | undefined): MessageKey | null {
  return code === null || code === undefined
    ? null
    : (apiErrorKeys.get(code) ?? authErrorKeys.get(code) ?? null)
}
