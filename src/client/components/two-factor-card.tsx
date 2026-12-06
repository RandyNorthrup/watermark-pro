/**
 * Two-step sign-in settings. Turning it on asks for the password, shows the
 * authenticator QR code (and the key for typing in by hand) with one-time
 * backup codes, and only takes effect once a code from the app confirms the
 * setup. Every change asks for the password again; the server also requires
 * a recent sign-in, and the shared re-sign-in prompt handles that refusal.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import { lazy, Suspense, type SubmitEvent, useDeferredValue, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ApiRequestError } from '../lib/api'
import { describeAuthError, describeError } from '../lib/errors'
import { loadAuthClient } from '../lib/load-auth-client'
import { PasswordField } from './auth-fields'
import { Alert } from './ui/alert'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Card } from './ui/card'

const BackupCodes = lazy(async () => {
  const module = await import('./two-factor-backup-codes')
  return { default: module.BackupCodes }
})

const TwoFactorSetup = lazy(async () => {
  const module = await import('./two-factor-setup')
  return { default: module.TwoFactorSetup }
})

type PasswordAction = 'enable' | 'disable' | 'codes'

type Step =
  | { kind: 'idle'; notice: 'enabled' | 'disabled' | null }
  | { kind: 'password'; action: PasswordAction }
  | { kind: 'setup'; totpURI: string; backupCodes: string[] }
  | { kind: 'codes'; backupCodes: string[] }

const IDLE: Step = { kind: 'idle', notice: null }

function statusKey(userId: string) {
  return ['two-factor', userId] as const
}

export function TwoFactorCard({ userId, hasPassword }: { userId: string; hasPassword: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [step, setStep] = useState<Step>(IDLE)
  const status = useQuery({
    queryKey: statusKey(userId),
    queryFn: async () => {
      const authClient = await loadAuthClient()
      const result = await authClient.getSession({ query: { disableCookieCache: true } })
      if (result.error !== null)
        throw new ApiRequestError(
          '/api/auth/get-session',
          result.error.status,
          result.error.message,
        )
      return result.data?.user.twoFactorEnabled === true
    },
  })
  const isStatusReady = useDeferredValue(status.data !== undefined)
  const isEnabled = isStatusReady && status.data === true

  async function refresh(notice: 'enabled' | 'disabled' | null) {
    await queryClient.invalidateQueries({ queryKey: statusKey(userId) })
    setStep({ kind: 'idle', notice })
  }

  let body
  if (step.kind === 'password') {
    body = (
      <PasswordStep
        action={step.action}
        onCancel={() => setStep(IDLE)}
        onDone={async (next) => {
          if (next === null) await refresh('disabled')
          else setStep(next)
        }}
      />
    )
  } else if (step.kind === 'setup') {
    body = (
      <Suspense fallback={null}>
        <TwoFactorSetup
          totpURI={step.totpURI}
          backupCodes={step.backupCodes}
          onConfirmed={() => refresh('enabled')}
          onCancel={() => setStep(IDLE)}
        />
      </Suspense>
    )
  } else if (step.kind === 'codes') {
    body = (
      <div className="flex flex-col gap-3">
        <p className="text-sm">{t('accountAuth.twoFactor.newCodesReady')}</p>
        <Suspense fallback={null}>
          <BackupCodes codes={step.backupCodes} />
        </Suspense>
        <div>
          <Button onClick={() => setStep(IDLE)}>{t('accountAuth.twoFactor.done')}</Button>
        </div>
      </div>
    )
  } else if (hasPassword) {
    body = (
      <div className="flex flex-col gap-3">
        {step.notice === null ? null : (
          <Alert tone="success">
            {t(
              step.notice === 'enabled'
                ? 'accountAuth.twoFactor.enabledNotice'
                : 'accountAuth.twoFactor.disabledNotice',
            )}
          </Alert>
        )}
        <div className="flex flex-wrap gap-2">
          {isEnabled ? (
            <>
              <Button
                variant="secondary"
                onClick={() => setStep({ kind: 'password', action: 'codes' })}
              >
                {t('accountAuth.twoFactor.newCodes')}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setStep({ kind: 'password', action: 'disable' })}
              >
                {t('accountAuth.twoFactor.turnOff')}
              </Button>
            </>
          ) : (
            <Button
              disabled={status.isPending}
              onClick={() => setStep({ kind: 'password', action: 'enable' })}
            >
              {t('accountAuth.twoFactor.turnOn')}
            </Button>
          )}
        </div>
      </div>
    )
  } else {
    body = <p className="text-sm text-ink-muted">{t('accountAuth.twoFactor.needsPassword')}</p>
  }

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldCheck
            aria-hidden="true"
            className="mt-1 size-5 shrink-0 text-brand-700 dark:text-brand-300"
          />
          <div>
            <h2 className="text-xl font-semibold">{t('accountAuth.twoFactor.title')}</h2>
            <p className="text-sm text-ink-muted">{t('accountAuth.twoFactor.description')}</p>
          </div>
        </div>
        <Badge
          aria-hidden={status.isPending ? true : undefined}
          className={status.isPending ? 'invisible' : undefined}
        >
          {t(isEnabled ? 'accountAuth.twoFactor.statusOn' : 'accountAuth.twoFactor.statusOff')}
        </Badge>
      </div>
      {status.isError ? <Alert tone="error">{describeError(status.error)}</Alert> : null}
      {body}
    </Card>
  )
}

const ACTION_LABELS = {
  enable: 'accountAuth.twoFactor.turnOn',
  disable: 'accountAuth.twoFactor.turnOff',
  codes: 'accountAuth.twoFactor.newCodes',
} as const satisfies Record<PasswordAction, string>

/** Confirms the password, then runs the action; `null` means two-step sign-in is now off. */
function PasswordStep({
  action,
  onCancel,
  onDone,
}: {
  action: PasswordAction
  onCancel: () => void
  onDone: (next: Step | null) => Promise<void>
}) {
  const { t } = useTranslation()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)

  async function run(): Promise<
    Step | null | { error: { code?: string | undefined; message?: string | undefined } }
  > {
    const authClient = await loadAuthClient()
    if (action === 'enable') {
      const result = await authClient.twoFactor.enable({ password, method: 'totp' })
      if (result.error !== null) return { error: result.error }
      // Emailed codes are not configured on the server, so setup is always an authenticator app.
      if (result.data.method !== 'totp')
        throw new Error('Two-step setup returned no authenticator key.')
      return { kind: 'setup', totpURI: result.data.totpURI, backupCodes: result.data.backupCodes }
    }
    if (action === 'codes') {
      const result = await authClient.twoFactor.generateBackupCodes({ password })
      return result.error === null
        ? { kind: 'codes', backupCodes: result.data.backupCodes }
        : { error: result.error }
    }
    const result = await authClient.twoFactor.disable({ password })
    return result.error === null ? null : { error: result.error }
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (password === '') {
      setError(t('accountAuth.twoFactor.passwordRequired'))
      return
    }
    setIsPending(true)
    setError(null)
    try {
      const next = await run()
      if (next !== null && 'error' in next) {
        setError(describeAuthError(next.error))
        return
      }
      await onDone(next)
    } catch (error_) {
      setError(describeError(error_))
    } finally {
      setIsPending(false)
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} noValidate className="flex flex-col gap-3">
      <p className="text-sm">{t('accountAuth.twoFactor.confirmPassword')}</p>
      <PasswordField
        value={password}
        error={error ?? undefined}
        autoComplete="current-password"
        onChange={setPassword}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          isPending={isPending}
          variant={action === 'disable' ? 'danger' : 'primary'}
        >
          {t(ACTION_LABELS[action])}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          {t('accountAuth.twoFactor.cancel')}
        </Button>
      </div>
    </form>
  )
}
