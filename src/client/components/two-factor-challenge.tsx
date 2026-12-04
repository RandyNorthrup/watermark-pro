/**
 * The second sign-in step for accounts with two-step sign-in on: the code
 * from an authenticator app, or one of the saved backup codes. The password
 * step already happened; the server holds that state in a short-lived cookie,
 * so this step only sends the code.
 */
import { type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { describeAuthError } from '../lib/errors'
import { loadAuthClient } from '../lib/load-auth-client'
import { Alert } from './ui/alert'
import { Button } from './ui/button'
import { Field } from './ui/field'
import { Input } from './ui/input'
import { Switch } from './ui/switch'

export function TwoFactorChallenge({
  onVerified,
  onCancel,
}: {
  /** Receives the signed-in account's id once the code is accepted. */
  onVerified: (userId: string) => Promise<void>
  onCancel: () => void
}) {
  type Method = 'authenticator' | 'backup'
  const { t } = useTranslation()
  const [method, setMethod] = useState<Method>('authenticator')
  const [code, setCode] = useState('')
  const [shouldTrustDevice, setShouldTrustDevice] = useState(false)
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isAuthenticator = method === 'authenticator'

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const entered = code.replaceAll(/\s/g, '')
    if (entered === '') {
      setError(t('accountAuth.twoFactor.challenge.codeRequired'))
      return
    }
    setIsPending(true)
    setError(null)
    try {
      const authClient = await loadAuthClient()
      const input = { code: entered, trustDevice: shouldTrustDevice }
      const result = isAuthenticator
        ? await authClient.twoFactor.verifyTotp(input)
        : await authClient.twoFactor.verifyBackupCode(input)
      if (result.error !== null) {
        setError(describeAuthError(result.error))
        return
      }
      await onVerified(result.data.user.id)
    } finally {
      setIsPending(false)
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} noValidate className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">{t('accountAuth.twoFactor.challenge.title')}</h2>
        <p className="mt-1 text-sm text-ink-muted">
          {t(
            isAuthenticator
              ? 'accountAuth.twoFactor.challenge.authenticatorBody'
              : 'accountAuth.twoFactor.challenge.backupBody',
          )}
        </p>
      </div>
      {error === null ? null : <Alert tone="error">{error}</Alert>}
      <Field
        label={t(
          isAuthenticator
            ? 'accountAuth.twoFactor.challenge.codeLabel'
            : 'accountAuth.twoFactor.challenge.backupLabel',
        )}
      >
        {(control) => (
          <Input
            {...control}
            // Re-mounted when the method changes so the right keyboard opens.
            key={method}
            value={code}
            autoFocus
            autoComplete={isAuthenticator ? 'one-time-code' : 'off'}
            inputMode={isAuthenticator ? 'numeric' : 'text'}
            spellCheck={false}
            autoCapitalize="characters"
            onChange={(event) => {
              setCode(event.target.value)
            }}
          />
        )}
      </Field>
      <label className="flex items-center gap-3 text-sm">
        <Switch
          isChecked={shouldTrustDevice}
          onCheckedChange={setShouldTrustDevice}
          aria-label={t('accountAuth.twoFactor.challenge.trustDevice')}
        />
        {t('accountAuth.twoFactor.challenge.trustDevice')}
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setMethod(isAuthenticator ? 'backup' : 'authenticator')
            setCode('')
            setError(null)
          }}
        >
          {t(
            isAuthenticator
              ? 'accountAuth.twoFactor.challenge.useBackup'
              : 'accountAuth.twoFactor.challenge.useAuthenticator',
          )}
        </Button>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={onCancel}>
            {t('accountAuth.twoFactor.challenge.cancel')}
          </Button>
          <Button type="submit" isPending={isPending}>
            {t('accountAuth.twoFactor.challenge.submit')}
          </Button>
        </div>
      </div>
    </form>
  )
}
