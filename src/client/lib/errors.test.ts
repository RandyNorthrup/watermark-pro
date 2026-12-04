import { afterEach, describe, expect, it } from 'vitest'

import { API_ERROR_CODE, HTTP_STATUS } from '../../shared/constants'
import { setLocale } from '../i18n'
import { ApiRequestError } from './api'
import { describeAuthError, describeError } from './errors'
import { UserFacingError } from './user-facing-error'

afterEach(async () => {
  await setLocale('en')
})

describe('describeError', () => {
  it('words a known API code in the interface language', async () => {
    await setLocale('de')
    const error = new ApiRequestError('/api/orgs/x', HTTP_STATUS.forbidden, undefined, 'forbidden')
    expect(describeError(error)).toBe('Ihre Rolle erlaubt das nicht.')
    // The English message stays for logs and reports.
    expect(error.message).toBe('Your role does not allow this.')
  })

  it('words every API envelope code without falling back to the request path', () => {
    for (const code of Object.values(API_ERROR_CODE)) {
      const error = new ApiRequestError('/api/secret/path', 400, undefined, code)
      for (const text of [describeError(error), error.message]) {
        expect(text).not.toContain('/api/')
        expect(text).not.toMatch(/^errors\./)
      }
    }
  })

  it('words a known auth code carried on a request error', async () => {
    await setLocale('fr')
    const error = new ApiRequestError(
      '/api/auth/organization/get-invitation',
      HTTP_STATUS.notFound,
      'Invitation not found',
      'INVITATION_NOT_FOUND',
    )
    expect(describeError(error)).toBe(
      'Cette invitation est introuvable. Elle a peut-être expiré ou été révoquée.',
    )
  })

  it('keeps the server message for an unknown code', async () => {
    await setLocale('de')
    const error = new ApiRequestError('/api/x', 400, 'Server wording', 'SOMETHING_NEW')
    expect(describeError(error)).toBe('Server wording')
  })

  it('words a codeless failure by status instead of exposing the path', async () => {
    await setLocale('es')
    expect(describeError(new ApiRequestError('/api/private', 502))).toBe(
      'El servidor no pudo completar la solicitud (error 502). Inténtalo de nuevo.',
    )
    expect(describeError(new ApiRequestError('/api/private', HTTP_STATUS.tooManyRequests))).toBe(
      'Demasiadas solicitudes. Espera un momento.',
    )
    expect(describeError(new ApiRequestError('/api/private', 0))).toBe(
      'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
    )
    expect(describeError(new ApiRequestError('/api/private', HTTP_STATUS.ok))).toBe(
      'Respuesta inesperada del servidor. Inténtalo de nuevo.',
    )
  })

  it('words an app failure with its parameters in the interface language', async () => {
    const error = new UserFacingError('errors.client.cloudEmptyFile', {
      params: { name: 'Leer.png' },
    })
    expect(error.message).toBe('“Leer.png” is empty and cannot be saved.')
    await setLocale('de')
    expect(describeError(error)).toBe('„Leer.png“ ist leer und kann nicht gespeichert werden.')
  })

  it('keeps the message of other errors and translates the fallback', async () => {
    expect(describeError(new Error('plain'))).toBe('plain')
    await setLocale('ja')
    const blank = new Error('placeholder')
    blank.message = ''
    expect(describeError(blank)).toBe('問題が発生しました。もう一度お試しください。')
    expect(describeError('string')).toBe('問題が発生しました。もう一度お試しください。')
  })
})

describe('describeAuthError', () => {
  it('returns null without an error', () => {
    expect(describeAuthError(null)).toBeNull()
  })

  it('words a known Better Auth code in the interface language', async () => {
    await setLocale('de')
    expect(
      describeAuthError({
        code: 'INVALID_EMAIL_OR_PASSWORD',
        message: 'Invalid email or password',
      }),
    ).toBe('Die E-Mail-Adresse oder das Passwort ist falsch.')
  })

  it("words the app's own auth codes", async () => {
    await setLocale('ru')
    expect(describeAuthError({ code: 'WORKSPACE_HAS_CONTENT', message: 'English' })).toBe(
      'Прежде чем удалить рабочее пространство, удалите сохранённое содержимое и дождитесь очистки хранилища.',
    )
  })

  it('keeps the server message for an unknown code', async () => {
    await setLocale('de')
    expect(describeAuthError({ code: 'BRAND_NEW', message: 'Server says no' })).toBe(
      'Server says no',
    )
    expect(describeAuthError({ code: 'constructor', message: 'Not a key' })).toBe('Not a key')
  })

  it('uses the caller fallback, then the translated generic message', async () => {
    await setLocale('it')
    expect(describeAuthError({ code: 'X' }, 'Fallback')).toBe('Fallback')
    expect(describeAuthError({ code: 'X' })).toBe('Si è verificato un problema. Riprova.')
    expect(describeAuthError({ status: HTTP_STATUS.tooManyRequests })).toBe(
      'Troppe richieste. Attendi un momento.',
    )
  })
})
