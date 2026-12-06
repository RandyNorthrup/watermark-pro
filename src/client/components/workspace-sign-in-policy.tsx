import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ShieldCheck } from 'lucide-react'
import { useDeferredValue, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { workspaceSignInPolicySchema } from '../../shared/workspace-sign-in-policy'
import { fetchJson } from '../lib/api'
import { describeError } from '../lib/errors'
import { Alert } from './ui/alert'
import { Switch } from './ui/switch'

const policyQueryKey = (userId: string, organizationId: string) =>
  ['workspace-sign-in-policy', userId, organizationId] as const
const policyPath = (organizationId: string) =>
  `/api/orgs/${encodeURIComponent(organizationId)}/sign-in-policy`

/**
 * The workspace's strong sign-in requirement. Display only: the server checks
 * the role, a recent sign-in and that the session turning it on was itself
 * signed in with a passkey or an authenticator code.
 */
export function WorkspaceSignInPolicy({
  organizationId,
  userId,
}: {
  organizationId: string
  userId: string
}) {
  const { t } = useTranslation()
  const headingId = useId()
  const hintId = useId()
  const queryClient = useQueryClient()
  const [notice, setNotice] = useState<string | null>(null)
  const policy = useQuery({
    queryKey: policyQueryKey(userId, organizationId),
    queryFn: async () => await fetchJson(policyPath(organizationId), workspaceSignInPolicySchema),
    // Whether this session meets the policy changes after the person signs in
    // again or sets up a method in Account settings, so a cached answer from
    // an earlier visit is never shown as current.
    refetchOnMount: 'always',
    retry: false,
    networkMode: 'always',
  })
  const change = useMutation({
    mutationFn: async (requiresStrongSignIn: boolean) =>
      await fetchJson(policyPath(organizationId), workspaceSignInPolicySchema, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ requiresStrongSignIn }),
      }),
    networkMode: 'always',
    onMutate: () => setNotice(null),
    onSuccess: (result) => {
      queryClient.setQueryData(policyQueryKey(userId, organizationId), result)
      setNotice(
        t(
          result.requiresStrongSignIn
            ? 'workspaceAccess.signInPolicyOnNotice'
            : 'workspaceAccess.signInPolicyOffNotice',
        ),
      )
    },
  })
  const isPolicyShown = useDeferredValue(policy.data !== undefined)
  const data = isPolicyShown ? policy.data : undefined
  const isSetupNeededFirst =
    data !== undefined && data.canManage && !data.requiresStrongSignIn && !data.meetsRequirement
  return (
    <section className="border-t border-line pt-4" aria-labelledby={headingId}>
      <div className="flex items-start gap-3">
        <ShieldCheck aria-hidden="true" className="mt-1 size-5 shrink-0 text-ink-muted" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h2 id={headingId} className="font-semibold">
            {t('workspaceAccess.signInPolicy')}
          </h2>
          {policy.error === null ? null : <Alert tone="error">{describeError(policy.error)}</Alert>}
          {data === undefined ? null : (
            <>
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>{t('workspaceAccess.signInPolicyLabel')}</span>
                <Switch
                  isChecked={data.requiresStrongSignIn}
                  onCheckedChange={(value) => change.mutate(value)}
                  disabled={!data.canManage || isSetupNeededFirst || change.isPending}
                  aria-label={t('workspaceAccess.signInPolicyLabel')}
                  aria-describedby={hintId}
                />
              </label>
              <p id={hintId} className="text-xs text-ink-muted">
                {t(
                  data.canManage
                    ? 'workspaceAccess.signInPolicyHint'
                    : 'workspaceAccess.signInPolicyManagersOnly',
                )}
              </p>
              {isSetupNeededFirst ? (
                <p className="text-sm">
                  {t('workspaceAccess.signInPolicySetUpFirst')}{' '}
                  <Link to="/app/account" className="text-brand-700 underline dark:text-brand-300">
                    {t('workspaceAccess.openAccountSettings')}
                  </Link>
                </p>
              ) : null}
            </>
          )}
          {notice === null ? null : (
            <p role="status" className="text-sm text-ink-muted">
              {notice}
            </p>
          )}
          {change.error === null ? null : <Alert tone="error">{describeError(change.error)}</Alert>}
        </div>
      </div>
    </section>
  )
}
