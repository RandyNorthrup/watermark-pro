/**
 * Passkeys on this account: add one (named after this device unless renamed),
 * rename or remove each. Adding or removing needs a recent sign-in; the
 * server refuses otherwise and the shared re-sign-in prompt appears.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound } from 'lucide-react'
import { type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { PASSKEY_NAME_MAX_LENGTH } from '../../shared/constants'
import { ApiRequestError } from '../lib/api'
import { describeAuthError, describeError } from '../lib/errors'
import { formatDateTime } from '../lib/format-date'
import { loadAuthClient } from '../lib/load-auth-client'
import { isPasskeyCancellation } from '../lib/passkeys'
import { describeDevice } from '../lib/user-agent'
import { Alert } from './ui/alert'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Card } from './ui/card'
import { Input } from './ui/input'

function passkeysKey(userId: string) {
  return ['passkeys', userId] as const
}

/** Thrown for a refused passkey action so the card shows the translated reason. */
class PasskeyActionError extends Error {
  readonly description: string | null

  constructor(description: string | null) {
    super(description ?? 'cancelled')
    this.description = description
  }
}

export function PasskeysCard({ userId }: { userId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null)
  const [confirmingRemoval, setConfirmingRemoval] = useState<string | null>(null)
  const passkeys = useQuery({
    queryKey: passkeysKey(userId),
    queryFn: async () => {
      const authClient = await loadAuthClient()
      const result = await authClient.passkey.listUserPasskeys()
      if (result.error !== null)
        throw new ApiRequestError(
          '/api/auth/passkey/list-user-passkeys',
          result.error.status,
          result.error.message,
        )
      return result.data
    },
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: passkeysKey(userId) })
  const add = useMutation({
    mutationFn: async () => {
      const authClient = await loadAuthClient()
      const { browser, system } = describeDevice(navigator.userAgent)
      const name =
        browser === null || system === null
          ? t('accountAuth.passkeys.defaultName')
          : t('accountAuth.sessions.device', { browser, system })
      const result = await authClient.passkey.addPasskey({ name })
      if (result.error !== null)
        throw new PasskeyActionError(
          isPasskeyCancellation(result.error) ? null : describeAuthError(result.error),
        )
    },
    onSettled: refresh,
  })
  const rename = useMutation({
    mutationFn: async (input: { id: string; name: string }) => {
      const authClient = await loadAuthClient()
      const result = await authClient.passkey.updatePasskey(input)
      if (result.error !== null) throw new PasskeyActionError(describeAuthError(result.error))
    },
    onSuccess: () => setRenaming(null),
    onSettled: refresh,
  })
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const authClient = await loadAuthClient()
      const result = await authClient.passkey.deletePasskey({ id })
      if (result.error !== null) throw new PasskeyActionError(describeAuthError(result.error))
    },
    onSuccess: () => setConfirmingRemoval(null),
    onSettled: refresh,
  })
  /** Each action replaces the previous one's outcome, so an old error never lingers. */
  function startAction() {
    add.reset()
    rename.reset()
    remove.reset()
  }
  // A cancelled device prompt leaves an error with no description; it must not
  // hide a later failure, so only errors worth a message are considered.
  const failure = [passkeys.error, add.error, rename.error, remove.error].find(
    (error) =>
      error !== null && !(error instanceof PasskeyActionError && error.description === null),
  )
  let failureMessage: string | null = null
  if (failure instanceof PasskeyActionError) failureMessage = failure.description
  else if (failure !== undefined && failure !== null) failureMessage = describeError(failure)

  function submitRename(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (renaming === null) return
    const name = renaming.name.trim()
    if (name === '') return
    startAction()
    rename.mutate({ id: renaming.id, name })
  }

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <KeyRound
            aria-hidden="true"
            className="mt-1 size-5 shrink-0 text-brand-700 dark:text-brand-300"
          />
          <div>
            <h2 className="text-xl font-semibold">{t('accountAuth.passkeys.title')}</h2>
            <p className="text-sm text-ink-muted">{t('accountAuth.passkeys.description')}</p>
          </div>
        </div>
        <Button
          variant="secondary"
          isPending={add.isPending}
          onClick={() => {
            startAction()
            add.mutate()
          }}
        >
          {t('accountAuth.passkeys.add')}
        </Button>
      </div>
      {failureMessage === null ? null : <Alert tone="error">{failureMessage}</Alert>}
      {add.isSuccess ? <Alert tone="success">{t('accountAuth.passkeys.added')}</Alert> : null}
      {passkeys.isPending ? <p role="status">{t('accountAuth.passkeys.loading')}</p> : null}
      {passkeys.data?.length === 0 ? (
        <p className="text-sm text-ink-muted">{t('accountAuth.passkeys.empty')}</p>
      ) : null}
      {passkeys.data === undefined || passkeys.data.length === 0 ? null : (
        <ul aria-label={t('accountAuth.passkeys.title')} className="flex flex-col gap-2 text-sm">
          {passkeys.data.map((passkey) => {
            const name = passkey.name ?? t('accountAuth.passkeys.defaultName')
            const isRenaming = renaming?.id === passkey.id
            return (
              <li
                key={passkey.id}
                className="glass-control flex min-h-11 flex-wrap items-center gap-3 rounded-xl border px-3 py-2"
              >
                {isRenaming ? (
                  <form
                    onSubmit={submitRename}
                    className="flex flex-1 flex-wrap items-center gap-2"
                  >
                    <Input
                      aria-label={t('accountAuth.passkeys.nameLabel')}
                      value={renaming.name}
                      maxLength={PASSKEY_NAME_MAX_LENGTH}
                      className="min-w-40 flex-1"
                      onChange={(event) => {
                        setRenaming({ id: passkey.id, name: event.target.value })
                      }}
                    />
                    <Button type="submit" size="sm" isPending={rename.isPending}>
                      {t('accountAuth.passkeys.save')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setRenaming(null)}
                    >
                      {t('accountAuth.passkeys.cancel')}
                    </Button>
                  </form>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{name}</p>
                      <p className="text-xs text-ink-muted">
                        {t('accountAuth.passkeys.created', {
                          date: formatDateTime(new Date(passkey.createdAt)),
                        })}
                      </p>
                    </div>
                    <Badge>
                      {t(
                        passkey.backedUp
                          ? 'accountAuth.passkeys.synced'
                          : 'accountAuth.passkeys.deviceOnly',
                      )}
                    </Badge>
                    {confirmingRemoval === passkey.id ? (
                      <div className="flex items-center gap-2">
                        <span>{t('accountAuth.passkeys.confirmRemove')}</span>
                        <Button
                          size="sm"
                          variant="danger"
                          isPending={remove.isPending}
                          onClick={() => {
                            startAction()
                            remove.mutate(passkey.id)
                          }}
                        >
                          {t('accountAuth.passkeys.remove')}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmingRemoval(null)}
                        >
                          {t('accountAuth.passkeys.cancel')}
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={t('accountAuth.passkeys.renameNamed', { name })}
                          onClick={() => setRenaming({ id: passkey.id, name })}
                        >
                          {t('accountAuth.passkeys.rename')}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={t('accountAuth.passkeys.removeNamed', { name })}
                          onClick={() => setConfirmingRemoval(passkey.id)}
                        >
                          {t('accountAuth.passkeys.remove')}
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
