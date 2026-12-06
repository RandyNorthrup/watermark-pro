/**
 * Workspace "API & Agents" management panel (Phase 2).
 *
 * Allows Pro and Team members (and the site owner during pre-launch testing)
 * to create least-privilege expiring API tokens, copy the secret once, revoke
 * tokens instantly, and copy ready-to-paste `@lumafoil/mcp` setup snippets.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Copy, ExternalLink, KeyRound, ShieldCheck, Terminal, Trash2 } from 'lucide-react'
import { type SubmitEvent, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  API_TOKEN_EXPIRY_DAYS,
  API_TOKEN_POLICY,
  type ApiTokenCreatedResponse,
  apiTokenCreatedResponseSchema,
  apiTokenCreateRequestSchema,
  type ApiTokenDto,
  type ApiTokenExpiryDays,
  apiTokenListResponseSchema,
  type ApiTokenScope,
} from '../../../shared/api-tokens'
import type { ShellOrganization } from '../../../shared/shell-cache'
import { apiRequest, fetchJson } from '../../lib/api'
import { describeError } from '../../lib/errors'
import { formatDateTime } from '../../lib/format-date'
import {
  buildMcpClientSnippet,
  MCP_CLIENT_TARGETS,
  type McpClientTarget,
} from '../../lib/mcp-snippets'
import { Alert } from '../ui/alert'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Field } from '../ui/field'
import { Input } from '../ui/input'
import { Select } from '../ui/select'
import { Switch } from '../ui/switch'

const COPY_FEEDBACK_MS = 2000

const tokensQueryKey = (organizationId: string) => ['workspace-api-tokens', organizationId] as const
const tokensPath = (organizationId: string) =>
  `/api/orgs/${encodeURIComponent(organizationId)}/api-tokens`

function statusClassName(status: ApiTokenDto['status']): string {
  if (status === 'active') {
    return 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100'
  }
  if (status === 'expired') {
    return 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100'
  }
  return 'bg-surface-raised text-ink-muted'
}

function accessNoticeKey(
  data: { readonly isEnabled: boolean; readonly eligiblePlan: string | null } | undefined,
): 'apiAccess.closedNotice' | 'apiAccess.planRequired' | null {
  if (data === undefined) return null
  if (data.isEnabled) {
    return data.eligiblePlan === null ? 'apiAccess.planRequired' : null
  }
  return 'apiAccess.closedNotice'
}

const STATUS_LABEL_KEY = {
  active: 'apiAccess.status.active',
  expired: 'apiAccess.status.expired',
  revoked: 'apiAccess.status.revoked',
} as const satisfies Record<ApiTokenDto['status'], string>

const HOST_LABEL_KEY = {
  'claude-desktop': 'apiAccess.hosts.claude-desktop',
  cursor: 'apiAccess.hosts.cursor',
  antigravity: 'apiAccess.hosts.antigravity',
  'claude-code': 'apiAccess.hosts.claude-code',
  codex: 'apiAccess.hosts.codex',
} as const satisfies Record<McpClientTarget, string>

export function ApiAccessPanel({ organization }: { organization: ShellOrganization }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const scopesHeadingId = useId()
  const [name, setName] = useState('')
  const [expiresInDays, setExpiresInDays] = useState<ApiTokenExpiryDays>(
    API_TOKEN_POLICY.expiryDaysQuarter,
  )
  const [selectedScopes, setSelectedScopes] = useState<ApiTokenScope[]>([
    'workspace:read',
    'presets:read',
  ])
  const [validationError, setValidationError] = useState<string | null>(null)
  const [revealed, setRevealed] = useState<ApiTokenCreatedResponse | null>(null)
  const [copiedTarget, setCopiedTarget] = useState<'token' | 'snippet' | null>(null)
  const [mcpHost, setMcpHost] = useState<McpClientTarget>('claude-desktop')
  const [allowedDir, setAllowedDir] = useState('/Users/you/Pictures')

  const list = useQuery({
    queryKey: tokensQueryKey(organization.id),
    queryFn: async () => await fetchJson(tokensPath(organization.id), apiTokenListResponseSchema),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    networkMode: 'always',
  })

  const tokenCreateMutation = useMutation({
    networkMode: 'always',
    mutationFn: async (input: {
      name: string
      scopes: ApiTokenScope[]
      expiresInDays: ApiTokenExpiryDays
    }) => {
      const response = await apiRequest(tokensPath(organization.id), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      })
      return apiTokenCreatedResponseSchema.parse(await response.json())
    },
    onSuccess: async (created) => {
      setRevealed(created)
      setName('')
      setValidationError(null)
      await queryClient.invalidateQueries({ queryKey: tokensQueryKey(organization.id) })
    },
  })

  const tokenRevokeMutation = useMutation({
    networkMode: 'always',
    mutationFn: async (tokenId: string) => {
      await apiRequest(`${tokensPath(organization.id)}/${encodeURIComponent(tokenId)}`, {
        method: 'DELETE',
      })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: tokensQueryKey(organization.id) })
    },
  })

  async function copyText(value: string, target: 'token' | 'snippet') {
    await navigator.clipboard.writeText(value)
    setCopiedTarget(target)
    setTimeout(() => {
      setCopiedTarget((current) => (current === target ? null : current))
    }, COPY_FEEDBACK_MS)
  }

  function toggleScope(scope: ApiTokenScope) {
    setSelectedScopes((previous) =>
      previous.includes(scope) ? previous.filter((item) => item !== scope) : [...previous, scope],
    )
  }

  function submitCreate(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const allowed = new Set(list.data?.allowedScopes)
    const validScopes = selectedScopes.filter((scope) => allowed.has(scope))
    if (validScopes.length === 0) {
      setValidationError(t('apiAccess.scopesError'))
      return
    }
    const parsed = apiTokenCreateRequestSchema.safeParse({
      name,
      scopes: validScopes,
      expiresInDays,
    })
    if (!parsed.success) {
      setValidationError(t('apiAccess.nameError'))
      return
    }
    setValidationError(null)
    tokenCreateMutation.mutate(parsed.data)
  }

  const data = list.data
  const activeCount = data?.tokens.filter((token) => token.status === 'active').length ?? 0
  const eligiblePlan = data?.isEnabled === true ? data.eligiblePlan : null
  const noticeKey = accessNoticeKey(data)
  const appOrigin = typeof window === 'undefined' ? 'https://lumafoil.com' : window.location.origin
  const snippet = buildMcpClientSnippet({
    target: mcpHost,
    appUrl: appOrigin,
    token: revealed?.secret,
    allowedDir,
  })

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{t('apiAccess.heading')}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t('apiAccess.description')}</p>
        </div>
        <a
          href="/api/v1/openapi.json"
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface-raised px-3 py-2 text-sm font-medium text-ink hover:bg-surface"
        >
          <ExternalLink aria-hidden="true" className="size-4" />
          {t('apiAccess.openApiLink')}
        </a>
      </header>

      {list.error === null ? null : <Alert tone="error">{describeError(list.error)}</Alert>}
      {list.isPending ? (
        <p role="status" className="text-sm text-ink-muted">
          {t('apiAccess.loading')}
        </p>
      ) : null}

      {noticeKey === null ? null : <Alert tone="info">{t(noticeKey)}</Alert>}

      {revealed === null ? null : (
        <Alert tone="success" title={t('apiAccess.revealTitle')}>
          <div className="mt-2 flex flex-col gap-3">
            <p className="text-sm">{t('apiAccess.revealWarning')}</p>
            <code
              tabIndex={0}
              className="block overflow-x-auto rounded-lg border border-line bg-surface px-3 py-2 font-mono text-xs break-all text-ink focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none"
            >
              {revealed.secret}
            </code>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  void copyText(revealed.secret, 'token')
                }}
              >
                {copiedTarget === 'token' ? (
                  <Check aria-hidden="true" className="size-4" />
                ) : (
                  <Copy aria-hidden="true" className="size-4" />
                )}
                {t(copiedTarget === 'token' ? 'apiAccess.copied' : 'apiAccess.copyToken')}
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={() => setRevealed(null)}>
                {t('apiAccess.dismissReveal')}
              </Button>
            </div>
          </div>
        </Alert>
      )}

      {data === undefined || eligiblePlan === null ? null : (
        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <KeyRound aria-hidden="true" className="size-5 text-brand-600 dark:text-brand-300" />
              {t('apiAccess.createHeading')}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <Badge>{t('apiAccess.planBadge', { plan: eligiblePlan.toUpperCase() })}</Badge>
              <span>
                {t('apiAccess.quotaSummary', {
                  active: activeCount,
                  max: data.maxActiveTokens,
                })}
              </span>
            </div>
          </div>

          <form onSubmit={submitCreate} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_14rem]">
              <Field label={t('apiAccess.nameLabel')}>
                {(controlProps) => (
                  <Input
                    {...controlProps}
                    value={name}
                    maxLength={API_TOKEN_POLICY.nameMaxLength}
                    placeholder={t('apiAccess.namePlaceholder')}
                    onChange={(event) => setName(event.currentTarget.value)}
                  />
                )}
              </Field>
              <Field label={t('apiAccess.expiryLabel')}>
                {(controlProps) => (
                  <Select
                    id={controlProps.id}
                    value={String(expiresInDays)}
                    onChange={(value) => {
                      const next = Number(value)
                      if (API_TOKEN_EXPIRY_DAYS.includes(next as ApiTokenExpiryDays)) {
                        setExpiresInDays(next as ApiTokenExpiryDays)
                      }
                    }}
                    options={API_TOKEN_EXPIRY_DAYS.map((days) => ({
                      value: String(days),
                      label: t('apiAccess.expiryDays', { days }),
                    }))}
                  />
                )}
              </Field>
            </div>

            <fieldset aria-labelledby={scopesHeadingId} className="flex flex-col gap-2">
              <legend id={scopesHeadingId} className="text-sm font-medium text-ink">
                {t('apiAccess.scopesLegend')}
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data.allowedScopes.map((scope) => {
                  const isChecked = selectedScopes.includes(scope)
                  const scopeId = `${scopesHeadingId}-${scope}`
                  return (
                    <div
                      key={scope}
                      className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line bg-surface-raised px-3 py-2 text-sm"
                    >
                      <label htmlFor={scopeId} className="cursor-pointer font-mono text-xs">
                        {scope}
                      </label>
                      <Switch
                        id={scopeId}
                        isChecked={isChecked}
                        onCheckedChange={() => toggleScope(scope)}
                      />
                    </div>
                  )
                })}
              </div>
            </fieldset>

            {validationError === null ? null : <Alert tone="error">{validationError}</Alert>}
            {tokenCreateMutation.error === null ? null : (
              <Alert tone="error">{describeError(tokenCreateMutation.error)}</Alert>
            )}

            <div>
              <Button
                type="submit"
                isPending={tokenCreateMutation.isPending}
                disabled={activeCount >= data.maxActiveTokens}
              >
                {t('apiAccess.createAction')}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {data === undefined ? null : (
        <Card className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">{t('apiAccess.tokensHeading')}</h2>
          {tokenRevokeMutation.error === null ? null : (
            <Alert tone="error">{describeError(tokenRevokeMutation.error)}</Alert>
          )}
          {data.tokens.length === 0 ? (
            <p className="text-sm text-ink-muted">{t('apiAccess.emptyTokens')}</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.tokens.map((token) => (
                <li
                  key={token.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-ink">{token.name}</span>
                      <code className="rounded bg-surface-raised px-1.5 py-0.5 font-mono text-xs text-ink-muted">
                        {token.keyPrefix}
                      </code>
                      <Badge className={statusClassName(token.status)}>
                        {t(STATUS_LABEL_KEY[token.status])}
                      </Badge>
                    </div>
                    <p className="text-xs text-ink-muted">
                      {t('apiAccess.createdBy', { name: token.createdByName })} ·{' '}
                      {t('apiAccess.expiresAt', {
                        date: formatDateTime(new Date(token.expiresAt)),
                      })}{' '}
                      ·{' '}
                      {token.lastUsedAt === null
                        ? t('apiAccess.neverUsed')
                        : t('apiAccess.lastUsedAt', {
                            date: formatDateTime(new Date(token.lastUsedAt)),
                          })}
                    </p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {token.scopes.map((scope) => (
                        <span
                          key={scope}
                          className="rounded-md border border-line px-1.5 py-0.5 font-mono text-xs text-ink-muted"
                        >
                          {scope}
                        </span>
                      ))}
                    </div>
                  </div>
                  {token.status === 'active' ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      isPending={
                        tokenRevokeMutation.isPending && tokenRevokeMutation.variables === token.id
                      }
                      onClick={() => tokenRevokeMutation.mutate(token.id)}
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                      {t('apiAccess.revokeAction')}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <Card className="flex flex-col gap-4">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Terminal aria-hidden="true" className="size-5 text-brand-600 dark:text-brand-300" />
            {t('apiAccess.mcpHeading')}
          </h2>
          <p className="text-sm text-ink-muted">{t('apiAccess.mcpDescription')}</p>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-line bg-surface-raised p-3 text-sm text-ink">
          <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-600" />
          <p>{t('apiAccess.mcpPrivacyNote')}</p>
        </div>

        <Field label={t('apiAccess.allowedDirLabel')} hint={t('apiAccess.allowedDirHint')}>
          {(controlProps) => (
            <Input
              {...controlProps}
              value={allowedDir}
              onChange={(event) => setAllowedDir(event.currentTarget.value)}
            />
          )}
        </Field>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label={t('apiAccess.mcpHeading')}>
          {MCP_CLIENT_TARGETS.map((target) => {
            const isSelected = target === mcpHost
            return (
              <Button
                key={target}
                type="button"
                role="tab"
                aria-selected={isSelected}
                variant={isSelected ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setMcpHost(target)}
              >
                {t(HOST_LABEL_KEY[target])}
              </Button>
            )
          })}
        </div>

        <pre
          tabIndex={0}
          className="overflow-x-auto rounded-xl border border-line bg-surface-raised p-4 font-mono text-xs text-ink focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none"
        >
          <code>{snippet}</code>
        </pre>

        <div aria-live="polite">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              void copyText(snippet, 'snippet')
            }}
          >
            {copiedTarget === 'snippet' ? (
              <Check aria-hidden="true" className="size-4" />
            ) : (
              <Copy aria-hidden="true" className="size-4" />
            )}
            {t(copiedTarget === 'snippet' ? 'apiAccess.copied' : 'apiAccess.copySnippet')}
          </Button>
        </div>
      </Card>
    </div>
  )
}
