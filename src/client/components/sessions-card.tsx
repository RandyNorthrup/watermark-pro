/**
 * Every place this account is signed in, newest activity first, with this
 * device marked. Each other session can be signed out, or all of them at once;
 * signing out elsewhere is protective, so it needs no fresh password.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Laptop, Smartphone } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { ApiRequestError } from '../lib/api'
import { describeError } from '../lib/errors'
import { formatDateTime } from '../lib/format-date'
import { loadAuthClient } from '../lib/load-auth-client'
import { describeDevice } from '../lib/user-agent'
import { Alert } from './ui/alert'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Card } from './ui/card'

const MOBILE_SYSTEMS = new Set(['iPhone', 'iPad', 'Android'])

function sessionsKey(userId: string) {
  return ['sessions', userId] as const
}

export function SessionsCard({
  userId,
  currentSessionId,
}: {
  userId: string
  currentSessionId: string
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const sessions = useQuery({
    queryKey: sessionsKey(userId),
    queryFn: async () => {
      const authClient = await loadAuthClient()
      const result = await authClient.listSessions()
      if (result.error !== null)
        throw new ApiRequestError(
          '/api/auth/list-sessions',
          result.error.status,
          result.error.message,
        )
      return result.data
    },
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: sessionsKey(userId) })
  const signOutOne = useMutation({
    mutationFn: async (token: string) => {
      const authClient = await loadAuthClient()
      const result = await authClient.revokeSession({ token })
      if (result.error !== null)
        throw new ApiRequestError(
          '/api/auth/revoke-session',
          result.error.status,
          result.error.message,
        )
    },
    onSettled: refresh,
  })
  const signOutOthers = useMutation({
    mutationFn: async () => {
      const authClient = await loadAuthClient()
      const result = await authClient.revokeOtherSessions()
      if (result.error !== null)
        throw new ApiRequestError(
          '/api/auth/revoke-other-sessions',
          result.error.status,
          result.error.message,
        )
    },
    onSettled: refresh,
  })
  const ordered = (sessions.data ?? []).toSorted((first, second) => {
    if (first.id === currentSessionId) return -1
    if (second.id === currentSessionId) return 1
    return new Date(second.updatedAt).getTime() - new Date(first.updatedAt).getTime()
  })
  const hasOthers = ordered.some((session) => session.id !== currentSessionId)
  const failure = sessions.error ?? signOutOne.error ?? signOutOthers.error
  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{t('accountAuth.sessions.title')}</h2>
          <p className="text-sm text-ink-muted">{t('accountAuth.sessions.description')}</p>
        </div>
        {hasOthers ? (
          <Button
            variant="secondary"
            disabled={signOutOthers.isPending}
            onClick={() => signOutOthers.mutate()}
          >
            {t('accountAuth.sessions.signOutOthers')}
          </Button>
        ) : null}
      </div>
      {failure === null ? null : <Alert tone="error">{describeError(failure)}</Alert>}
      {sessions.isPending ? (
        // Shaped like the current device's row, which is always listed, so the
        // cards below do not move when the list arrives.
        <div
          role="status"
          className="glass-control flex min-h-11 items-center gap-3 rounded-xl border px-3 py-2 text-sm"
        >
          <Laptop aria-hidden="true" className="size-5 shrink-0 opacity-0" />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-ink-muted">{t('accountAuth.sessions.loading')}</p>
            <p aria-hidden="true" className="text-xs">
              &nbsp;
            </p>
          </div>
        </div>
      ) : (
        <ul aria-label={t('accountAuth.sessions.title')} className="flex flex-col gap-2 text-sm">
          {ordered.map((session) => {
            const { browser, system } = describeDevice(session.userAgent)
            const name =
              browser === null || system === null
                ? (browser ?? system ?? t('accountAuth.sessions.unknownDevice'))
                : t('accountAuth.sessions.device', { browser, system })
            const Icon = system !== null && MOBILE_SYSTEMS.has(system) ? Smartphone : Laptop
            const isCurrent = session.id === currentSessionId
            return (
              <li
                key={session.id}
                className="glass-control flex min-h-11 flex-wrap items-center gap-3 rounded-xl border px-3 py-2"
              >
                <Icon aria-hidden="true" className="size-5 shrink-0 text-ink-muted" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{name}</p>
                  <p className="text-xs text-ink-muted">
                    {t('accountAuth.sessions.lastActive', {
                      date: formatDateTime(new Date(session.updatedAt)),
                    })}
                  </p>
                </div>
                {isCurrent ? (
                  <Badge>{t('accountAuth.sessions.thisDevice')}</Badge>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('accountAuth.sessions.signOutNamed', { name })}
                    disabled={signOutOne.isPending}
                    onClick={() => signOutOne.mutate(session.token)}
                  >
                    {t('accountAuth.sessions.signOut')}
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
