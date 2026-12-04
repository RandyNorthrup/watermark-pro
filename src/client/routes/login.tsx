import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { z } from 'zod'

import { loginSearchSchema } from '../../shared/client-search'
import { signInSchema } from '../../shared/validation'
import { EmailField, PasswordField } from '../components/auth-fields'
import { AuthLayout } from '../components/auth-layout'
import { PasskeySignIn } from '../components/passkey-sign-in'
import { SocialAuth } from '../components/social-auth'
import { Turnstile } from '../components/turnstile'
import { TwoFactorChallenge } from '../components/two-factor-challenge'
import { Alert } from '../components/ui/alert'
import { Button } from '../components/ui/button'
import { authClient } from '../lib/auth-client'
import { describeAuthError, describeError } from '../lib/errors'
import { activateOfflineAccount } from '../lib/offline-account'
import { clearPendingInvitation, pendingInvitation } from '../lib/pending-invitation'
import { useCaptcha } from '../lib/use-captcha'
import { useFormErrors } from '../lib/use-form-errors'

export const Route = createFileRoute('/login')({
  validateSearch: (search) => loginSearchSchema.parse(search),
  component: LoginPage,
})

function LoginPage() {
  type SignInValues = z.infer<typeof signInSchema>
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { redirect, invitation: linkedInvitation, error: oauthError } = Route.useSearch()
  const invitation = linkedInvitation ?? pendingInvitation()
  const [values, setValues] = useState<SignInValues>({ email: '', password: '' })
  const [isPending, setIsPending] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [needsVerification, setNeedsVerification] = useState(false)
  const [needsSecondFactor, setNeedsSecondFactor] = useState(false)
  const { errors, validate } = useFormErrors<SignInValues>()
  const captcha = useCaptcha()

  async function finishSignIn(userId: string) {
    // Query keys are organization-scoped. A different account must never inherit
    // the previous account's in-memory local overlays, even in a shared workspace.
    try {
      await activateOfflineAccount(queryClient, userId)
    } catch (error) {
      setServerError(describeError(error))
      return
    }
    clearPendingInvitation()
    queryClient.clear()
    await navigate({ to: redirect ?? '/app' })
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = validate(signInSchema, values)
    if (parsed === null || !captcha.isReady) return
    setIsPending(true)
    setServerError(null)
    setNeedsVerification(false)
    try {
      const result = await authClient.signIn.email(
        { email: parsed.email, password: parsed.password },
        { headers: captcha.headers },
      )
      if (result.error !== null) {
        if (result.error.code === 'EMAIL_NOT_VERIFIED') {
          setNeedsVerification(true)
        } else {
          setServerError(describeAuthError(result.error))
        }
        return
      }
      if ('twoFactorRedirect' in result.data) {
        setNeedsSecondFactor(true)
        return
      }
      await finishSignIn(result.data.user.id)
    } catch (error) {
      setServerError(describeError(error))
    } finally {
      captcha.reset()
      setIsPending(false)
    }
  }

  return (
    <AuthLayout
      title={t('auth.login.title')}
      description={t('auth.login.description')}
      footer={
        <>
          {t(invitation === undefined ? 'auth.inviteOnly.body' : 'auth.login.footerPrompt')}{' '}
          {invitation === undefined ? null : (
            <Link
              to="/signup"
              search={{ invitation }}
              className="font-medium text-brand-600 dark:text-brand-300"
            >
              {t('auth.login.createAccount')}
            </Link>
          )}
        </>
      }
    >
      {oauthError === undefined ? null : (
        <Alert tone="error">
          {t(
            oauthError === 'email_not_verified'
              ? 'accountAuth.verifyEmail'
              : 'accountAuth.signInError',
          )}
        </Alert>
      )}
      {captcha.isUnavailable ? (
        <Alert tone="error">{t('auth.humanCheck.unavailable')}</Alert>
      ) : null}
      {captcha.siteKey === null ? null : (
        <Turnstile key={captcha.generation} siteKey={captcha.siteKey} onToken={captcha.onToken} />
      )}
      {needsSecondFactor ? (
        <>
          {serverError === null ? null : <Alert tone="error">{serverError}</Alert>}
          <TwoFactorChallenge
            onVerified={finishSignIn}
            onCancel={() => {
              setNeedsSecondFactor(false)
              setValues({ ...values, password: '' })
            }}
          />
        </>
      ) : (
        <>
          <SocialAuth invitation={invitation} callbackURL={redirect} captcha={captcha} />
          <PasskeySignIn onSignedIn={finishSignIn} onError={setServerError} />
          <form
            onSubmit={(event) => void handleSubmit(event)}
            noValidate
            className="flex flex-col gap-4"
          >
            {serverError === null ? null : <Alert tone="error">{serverError}</Alert>}
            {needsVerification ? (
              <Alert tone="info" title={t('auth.login.verifyTitle')}>
                {t('auth.login.verifyBody', { email: values.email })}{' '}
                <Link
                  to="/check-email"
                  search={{ email: values.email }}
                  className="font-medium underline"
                >
                  {t('auth.login.resendIt')}
                </Link>
              </Alert>
            ) : null}
            <EmailField
              autoComplete="email webauthn"
              value={values.email}
              error={errors.email}
              onChange={(email) => {
                setValues({ ...values, email })
              }}
            />
            <PasswordField
              value={values.password}
              error={errors.password}
              autoComplete="current-password"
              onChange={(password) => {
                setValues({ ...values, password })
              }}
            />
            <div className="flex items-center justify-between">
              <Link to="/forgot-password" className="text-sm text-ink-muted hover:text-ink">
                {t('auth.login.forgotPassword')}
              </Link>
              <Button type="submit" isPending={isPending} disabled={!captcha.isReady}>
                {t('auth.login.submit')}
              </Button>
            </div>
          </form>
        </>
      )}
    </AuthLayout>
  )
}
