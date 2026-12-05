/**
 * Self-service account deletion. The person reads what is deleted and what
 * is kept, types their email address, then confirms. The server requires a
 * sign-in from the last few minutes (the shared re-sign-in prompt handles
 * that refusal) and refuses deletion that would strand other people's access;
 * those refusals are shown here in the interface language. On success this
 * device's offline data is cleared like a sign-out and the landing page says
 * the account is gone.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { UserX } from 'lucide-react'
import { type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ApiRequestError } from '../lib/api'
import { describeError } from '../lib/errors'
import { loadAuthClient } from '../lib/load-auth-client'
import { clearOfflineAccount } from '../lib/offline-account'
import { hasOfflineDatabase } from '../lib/offline-context'
import { beginPageExit, cancelPageExit } from '../lib/page-exit'
import { UserFacingError } from '../lib/user-facing-error'
import { Alert } from './ui/alert'
import { Button } from './ui/button'
import { Card } from './ui/card'
import { Field } from './ui/field'
import { Input } from './ui/input'

/** A full page load: nothing of the deleted account stays in memory. The session
 * observer stands aside while it is pending (lib/page-exit.ts). */
function loadPage(href: string) {
  window.location.replace(href)
}

export function AccountDeletionCard({
  userId,
  email,
  isSiteOwner,
  leave = loadPage,
}: {
  userId: string
  email: string
  isSiteOwner: boolean
  /** Opens the landing page once the account is gone. */
  leave?: (href: string) => void
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const router = useRouter()
  const [isConfirming, setIsConfirming] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const isConfirmed = confirmation.trim().toLowerCase() === email.toLowerCase()
  const deletion = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      // Like sign-out: changes still waiting on this device would be lost.
      if (hasOfflineDatabase()) {
        const { pendingOperations } = await import('../lib/offline-database')
        const pending = await pendingOperations(userId)
        if (pending.length > 0) throw new UserFacingError('accountAuth.deletion.pendingWork')
      }
      const authClient = await loadAuthClient()
      const result = await authClient.deleteUser({})
      if (result.error !== null)
        throw new ApiRequestError(
          '/api/auth/delete-user',
          result.error.status,
          result.error.message,
          result.error.code ?? null,
        )
      // Clearing empties the session; the /app layout's observer must not
      // start its own move to the sign-in page before this page is replaced.
      beginPageExit()
      try {
        await clearOfflineAccount(queryClient, userId)
      } catch (error) {
        cancelPageExit()
        throw error
      }
      leave(router.buildLocation({ to: '/', search: { accountDeleted: true } }).href)
    },
  })

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isConfirmed) deletion.mutate()
  }

  let action
  if (isSiteOwner) {
    action = <p className="text-sm text-ink-muted">{t('accountAuth.deletion.siteOwner')}</p>
  } else if (isConfirming) {
    action = (
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        <Field label={t('accountAuth.deletion.confirmLabel', { email })}>
          {(props) => (
            <Input
              {...props}
              type="email"
              autoComplete="off"
              value={confirmation}
              disabled={deletion.isPending}
              onChange={(event) => setConfirmation(event.currentTarget.value)}
            />
          )}
        </Field>
        {deletion.isError ? <Alert tone="error">{describeError(deletion.error)}</Alert> : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            variant="danger"
            disabled={!isConfirmed}
            isPending={deletion.isPending}
          >
            {t('accountAuth.deletion.confirm')}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={deletion.isPending}
            onClick={() => {
              setIsConfirming(false)
              setConfirmation('')
              deletion.reset()
            }}
          >
            {t('accountAuth.deletion.cancel')}
          </Button>
        </div>
      </form>
    )
  } else {
    action = (
      <div>
        <Button variant="danger" onClick={() => setIsConfirming(true)}>
          {t('accountAuth.deletion.start')}
        </Button>
      </div>
    )
  }

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex items-start gap-3">
        <UserX
          aria-hidden="true"
          className="mt-1 size-5 shrink-0 text-rose-600 dark:text-rose-400"
        />
        <div>
          <h2 className="text-xl font-semibold">{t('accountAuth.deletion.title')}</h2>
          <p className="text-sm text-ink-muted">{t('accountAuth.deletion.description')}</p>
        </div>
      </div>
      <p className="text-sm">{t('accountAuth.deletion.removes')}</p>
      <p className="text-sm text-ink-muted">{t('accountAuth.deletion.keeps')}</p>
      {action}
    </Card>
  )
}
