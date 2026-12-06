/** Better Auth's organization and account actions obey the same rendered-account boundary as custom APIs. */
import type { FetchHooks } from 'better-auth/client'

import { ACCOUNT_ID_HEADER } from '../../shared/account-identity'
import { AUTH_RECENT_AUTHENTICATION_REQUIRED } from '../../shared/constants'
import {
  captureOfflineGeneration,
  captureOfflineOwner,
  currentOfflineUser,
} from './offline-context'
import { requestRecentAuthentication } from './recent-authentication'
import { UserFacingError } from './user-facing-error'

const AUTH_ACCOUNT_PATHS = new Set([
  '/account-info',
  '/list-accounts',
  '/link-social',
  '/unlink-account',
  '/update-user',
  '/update-session',
  '/verify-password',
  '/change-email',
  '/change-password',
  '/set-password',
  '/list-sessions',
  '/revoke-session',
  '/revoke-sessions',
  '/revoke-other-sessions',
  '/delete-user',
  '/sign-out',
  // Two-step settings. The code checks (`/two-factor/verify-*`) stay unbound:
  // during sign-in they run before any account is rendered.
  '/two-factor/enable',
  '/two-factor/disable',
  '/two-factor/get-totp-uri',
  '/two-factor/generate-backup-codes',
  // Passkey settings. Passkey sign-in stays unbound for the same reason.
  '/passkey/generate-register-options',
  '/passkey/verify-registration',
  '/passkey/list-user-passkeys',
  '/passkey/delete-passkey',
  '/passkey/update-passkey',
])

const HOOK_NAMES = ['onRequest', 'onResponse', 'onSuccess', 'onError', 'onRetry'] as const

function authPath(input: string): string {
  const methodless = input.replace(/^@(?:get|post|put|patch|delete)\//, '/')
  const url = new URL(methodless, window.location.origin)
  if (url.origin !== window.location.origin)
    throw new Error('Account requests must stay on this site.')
  return url.pathname.replace(/^\/api\/auth(?=\/|$)/, '').replace(/\/+$/, '')
}

function isAccountAction(path: string): boolean {
  return (
    path.startsWith('/organization/') || path.startsWith('/admin/') || AUTH_ACCOUNT_PATHS.has(path)
  )
}

function optionRecord(input: unknown): Record<string, unknown> {
  if (input === undefined || input === null) return {}
  if (typeof input !== 'object' || Array.isArray(input))
    throw new TypeError('Authentication options must be an object')
  return { ...input }
}

/**
 * A `get-session` answer must be empty or one well-formed session, and, while
 * an account is shown, that account's (shared by the client's hooks and
 * `live-session.ts`).
 */
export function assertSessionIdentity(data: unknown, expectedUserId: string | null): void {
  if (data === null) return
  if (typeof data !== 'object' || !('user' in data) || !('session' in data))
    throw new Error('The session response is invalid.')
  const { user, session } = data
  if (user === null && session === null) return
  if (
    user === null ||
    session === null ||
    typeof user !== 'object' ||
    typeof session !== 'object' ||
    !('id' in user) ||
    typeof user.id !== 'string' ||
    !('userId' in session) ||
    session.userId !== user.id
  )
    throw new Error('The session response is invalid.')
  if (expectedUserId !== null && user.id !== expectedUserId)
    throw new UserFacingError('errors.accountChanged')
}

function guardedOptions(
  input: Record<string, unknown>,
  assertCurrent: () => void,
  sessionUserId: string | null | undefined,
): Record<string, unknown> {
  const options = { ...input }
  for (const name of HOOK_NAMES) {
    const callback = options[name]
    if (callback !== undefined && typeof callback !== 'function')
      throw new TypeError('Authentication lifecycle callbacks must be functions')
    options[name] = async (...args: unknown[]) => {
      assertCurrent()
      if (name === 'onSuccess' && sessionUserId !== undefined) {
        const context = optionRecord(args[0])
        assertSessionIdentity(context['data'], sessionUserId)
      }
      const result: unknown =
        callback === undefined ? undefined : Reflect.apply(callback, undefined, args)
      const settled: unknown = await result
      assertCurrent()
      return settled
    }
  }
  return options
}

/** Wrap callbacks before Better Auth inserts its own per-call hook, which precedes global fetch hooks. */
export function withAuthAccountBoundary<T extends object>(client: T): T {
  function wrap<U extends object>(value: U, path: string[]): U {
    const get = (target: U, key: string | symbol, receiver: unknown): unknown => {
      const result: unknown = Reflect.get(target, key, receiver)
      if (typeof key !== 'string' || key === 'then') return result
      const next = [...path, key]
      // SDK atoms/hooks and local permission helpers are not HTTP methods.
      if (
        key === 'hydrateSession' ||
        key === 'checkRolePermission' ||
        (key !== '$fetch' && key.startsWith('$')) ||
        /^use[A-Z]/.test(key)
      )
        return result
      return typeof result === 'function' || (result !== null && typeof result === 'object')
        ? wrap(result, next)
        : result
    }
    if (typeof value !== 'function') return new Proxy(value, { get })
    const callable = value
    return new Proxy(value, {
      get,
      apply(_target, receiver: unknown, args: unknown[]): unknown {
        const isRawFetch = path.length === 1 && path[0] === '$fetch'
        const first = args[0]
        if (isRawFetch && typeof first !== 'string')
          throw new TypeError('Authentication request path must be a string')
        const route =
          isRawFetch && typeof first === 'string'
            ? authPath(first)
            : `/${path.map((part) => part.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)).join('/')}`
        if (route !== '/get-session' && !isAccountAction(route)) {
          const result: unknown = Reflect.apply(callable, receiver, args)
          return result
        }
        return (async () => {
          const sessionUserId = route === '/get-session' ? currentOfflineUser() : undefined
          const owner =
            route === '/get-session' ? captureOfflineGeneration() : captureOfflineOwner()
          const second = optionRecord(args[1])
          const next = [...args]
          if (isRawFetch) next[1] = guardedOptions(second, owner.assertCurrent, sessionUserId)
          else {
            const body = optionRecord(first)
            next[0] = {
              ...body,
              fetchOptions: guardedOptions(
                { ...second, ...optionRecord(body['fetchOptions']) },
                owner.assertCurrent,
                sessionUserId,
              ),
            }
          }
          owner.assertCurrent()
          const response: unknown = Reflect.apply(callable, receiver, next)
          const settled: unknown = await response
          owner.assertCurrent()
          return settled
        })()
      },
    })
  }
  return wrap(client, [])
}

/** Request contexts retain identity through Better Fetch's response and success hooks. */
export function createAuthAccountHooks(): Pick<
  FetchHooks,
  'onRequest' | 'onResponse' | 'onSuccess' | 'onError'
> {
  const owners = new WeakMap<
    object,
    {
      generation: number
      assertCurrent: () => void
      userId?: string
      sessionUserId?: string | null
    }
  >()
  return {
    onRequest(context) {
      const path = authPath(String(context.url))
      if (path === '/get-session') {
        const userId = currentOfflineUser()
        owners.set(context, {
          ...captureOfflineGeneration(),
          sessionUserId: userId,
        })
        const expected = context.headers.get(ACCOUNT_ID_HEADER)
        if (userId === null) context.headers.delete(ACCOUNT_ID_HEADER)
        else {
          if (expected !== null && expected !== userId)
            throw new UserFacingError('errors.accountChanged')
          context.headers.set(ACCOUNT_ID_HEADER, userId)
        }
        return
      }
      if (!isAccountAction(path)) {
        context.headers.delete(ACCOUNT_ID_HEADER)
        return
      }
      const owner = captureOfflineOwner()
      const expected = context.headers.get(ACCOUNT_ID_HEADER)
      if (expected !== null && expected !== owner.userId)
        throw new UserFacingError('errors.accountChanged')
      owners.set(context, owner)
      context.headers.set(ACCOUNT_ID_HEADER, owner.userId)
      owner.assertCurrent()
    },
    onResponse(context) {
      owners.get(context.request)?.assertCurrent()
    },
    onSuccess(context) {
      const owner = owners.get(context.request)
      owner?.assertCurrent()
      if (owner?.sessionUserId !== undefined)
        assertSessionIdentity(context.data, owner.sessionUserId)
      owners.delete(context.request)
    },
    onError(context) {
      const owner = owners.get(context.request)
      owner?.assertCurrent()
      const code: unknown = context.error['code']
      if (code === AUTH_RECENT_AUTHENTICATION_REQUIRED && owner?.userId !== undefined)
        requestRecentAuthentication({
          userId: owner.userId,
          generation: owner.generation,
          assertCurrent: owner.assertCurrent,
        })
      owners.delete(context.request)
    },
  }
}
