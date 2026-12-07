/** Eager route metadata validates untrusted URLs without loading the application's form-schema framework. */
import { z } from 'zod/mini'

import {
  ACCOUNT_DELETED_SEARCH_PARAM,
  EMAIL_MAX_LENGTH,
  MAX_AUTH_ERROR_LENGTH,
  MAX_AUTH_REDIRECT_LENGTH,
} from './constants'
import { invitationIdSchema } from './invitation'

/** URL parsers strip these bytes anywhere in a URL; reject them before origin checks. */
const REDIRECT_STRIPPED_CHARACTERS = ['\r', '\n', '\t'] as const
const MAX_TEMPLATE_KEY_LENGTH = 64

function authCallbackError() {
  return z.optional(z.string().check(z.maxLength(MAX_AUTH_ERROR_LENGTH)))
}

function redirectPath() {
  return z.string().check(
    z.maxLength(MAX_AUTH_REDIRECT_LENGTH),
    z.startsWith('/'),
    z.refine((path) => !path.startsWith('//') && !path.includes('\\')),
    z.refine((path) =>
      REDIRECT_STRIPPED_CHARACTERS.every((character) => !path.includes(character)),
    ),
  )
}

export const accountSearchSchema = z.lazy(() => z.object({ error: authCallbackError() }))
/** Set only by the account deletion flow, to confirm the deletion on arrival. */
export const landingSearchSchema = z.lazy(() =>
  z.object({ [ACCOUNT_DELETED_SEARCH_PARAM]: z.optional(z.boolean()) }),
)
export const loginSearchSchema = z.lazy(() =>
  z.object({
    redirect: z.optional(redirectPath()),
    invitation: z.optional(invitationIdSchema),
    error: authCallbackError(),
  }),
)
export const checkEmailSearchSchema = z.lazy(() =>
  z.object({
    email: z.email('Enter a valid email address').check(z.maxLength(EMAIL_MAX_LENGTH)),
    invitation: z.optional(invitationIdSchema),
  }),
)
export const resetPasswordSearchSchema = z.lazy(() =>
  z.object({
    token: z.optional(z.string()),
    error: z.optional(z.string()),
  }),
)
function presetId() {
  return z.string().check(z.minLength(1))
}

function templateKey() {
  return z.string().check(z.minLength(1), z.maxLength(MAX_TEMPLATE_KEY_LENGTH))
}

export const editorSearchSchema = z.lazy(() => z.object({ preset: z.optional(presetId()) }))
export const folderSearchSchema = z.lazy(() => z.object({ folderId: z.optional(z.uuid()) }))
export const newPresetSearchSchema = z.lazy(() =>
  z.object({
    kind: z.optional(z.literal('qr')),
    template: z.optional(templateKey()),
    folderId: z.optional(z.uuid()),
  }),
)
