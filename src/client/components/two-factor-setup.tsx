/**
 * Setting up two-step sign-in: scan the code (or type the key), keep the
 * backup codes, then prove the app works by entering one of its codes. The
 * server turns two-step sign-in on only when that code is right, so a
 * half-finished setup can never lock anyone out.
 */
import { type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { describeAuthError } from '../lib/errors'
import { loadAuthClient } from '../lib/load-auth-client'
import { QrCode } from './qr-code'
import { BackupCodes } from './two-factor-backup-codes'
import { Button } from './ui/button'
import { Field } from './ui/field'
import { Input } from './ui/input'

const KEY_GROUP = /.{1,4}/g

/** The key from the authenticator link, in groups of four for typing by hand. */
function manualKey(totpURI: string): string {
  const secret = new URL(totpURI).searchParams.get('secret') ?? ''
  return secret.match(KEY_GROUP)?.join(' ') ?? ''
}

export function TwoFactorSetup({
  totpURI,
  backupCodes,
  onConfirmed,
  onCancel,
}: {
  totpURI: string
  backupCodes: readonly string[]
  onConfirmed: () => Promise<void>
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [isPending, setIsPending] = useState(false)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const entered = code.replaceAll(/\s/g, '')
    if (entered === '') {
      setError(t('accountAuth.twoFactor.challenge.codeRequired'))
      return
    }
    setIsPending(true)
    setError(undefined)
    try {
      const authClient = await loadAuthClient()
      const result = await authClient.twoFactor.verifyTotp({ code: entered })
      if (result.error !== null) {
        setError(describeAuthError(result.error))
        return
      }
      await onConfirmed()
    } finally {
      setIsPending(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">{t('accountAuth.twoFactor.setup.scanTitle')}</h3>
        <p className="text-sm text-ink-muted">{t('accountAuth.twoFactor.setup.scanBody')}</p>
        <div className="flex flex-wrap items-center gap-4">
          <QrCode
            content={totpURI}
            label={t('accountAuth.twoFactor.setup.qrLabel')}
            className="size-44 shrink-0 rounded-lg border border-line"
          />
          <div className="min-w-0 text-sm">
            <p className="text-ink-muted">{t('accountAuth.twoFactor.setup.manualKey')}</p>
            <p className="mt-1 font-mono text-base tracking-wider break-all select-all">
              {manualKey(totpURI)}
            </p>
          </div>
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">{t('accountAuth.twoFactor.setup.saveTitle')}</h3>
        <BackupCodes codes={backupCodes} />
      </section>
      <form
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
        className="flex flex-col gap-3"
      >
        <h3 className="font-semibold">{t('accountAuth.twoFactor.setup.confirmTitle')}</h3>
        <Field label={t('accountAuth.twoFactor.challenge.codeLabel')} error={error}>
          {(control) => (
            <Input
              {...control}
              value={code}
              autoComplete="one-time-code"
              inputMode="numeric"
              className="max-w-40"
              onChange={(event) => {
                setCode(event.target.value)
              }}
            />
          )}
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" isPending={isPending}>
            {t('accountAuth.twoFactor.setup.confirm')}
          </Button>
          <Button type="button" variant="secondary" onClick={onCancel}>
            {t('accountAuth.twoFactor.cancel')}
          </Button>
        </div>
      </form>
    </div>
  )
}
