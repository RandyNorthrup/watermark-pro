import { keepPreviousData, useInfiniteQuery, useMutation } from '@tanstack/react-query'
import { type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  AUDIT_EXPORT_FORMATS,
  AUDIT_POLICY,
  auditFilterSchema,
  type AuditExportFormat,
  type AuditFilters,
} from '../../shared/audit'
import { HTTP_STATUS } from '../../shared/constants'
import { useActiveOrganization } from '../lib/active-organization'
import { ApiRequestError } from '../lib/api'
import { auditPagesQueryOptions, downloadAuditExport } from '../lib/audit'
import { describeError } from '../lib/errors'
import { AuditTable } from './audit-table'
import { Alert } from './ui/alert'
import { Button } from './ui/button'
import { Card } from './ui/card'
import { Field } from './ui/field'
import { Input } from './ui/input'
import { Spinner } from './ui/spinner'

function useAuditPages(organizationId: string, filters: AuditFilters) {
  return useInfiniteQuery({
    ...auditPagesQueryOptions(organizationId, filters),
    enabled: organizationId !== '',
    // Changing a filter keeps the current rows (and the form) on screen until the new ones arrive.
    placeholderData: keepPreviousData,
  })
}

type AuditPagesQuery = ReturnType<typeof useAuditPages>

function isForbidden(error: Error | null): boolean {
  return error instanceof ApiRequestError && error.status === HTTP_STATUS.forbidden
}

/**
 * The workspace audit page: newest-first history with "Load more", action and
 * date filters, and CSV/JSON export. It lives outside the route file so its
 * schemas stay out of the boot chunk (the route file is part of the shell).
 */
export function AuditPage() {
  const { t } = useTranslation()
  const organization = useActiveOrganization()
  const organizationId = organization?.id ?? ''

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">{t('audit.heading')}</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {t('audit.description', { name: organization?.name ?? t('audit.thisOrganization') })}
        </p>
      </header>
      {/* Keyed so a workspace switch drops the filters and never shows the previous workspace's rows. */}
      <AuditHistory key={organizationId} organizationId={organizationId} />
    </div>
  )
}

function AuditHistory({ organizationId }: { organizationId: string }) {
  const [filters, setFilters] = useState<AuditFilters>({})
  const query = useAuditPages(organizationId, filters)
  return (
    <>
      {query.isPending || isForbidden(query.error) ? null : (
        <AuditTools organizationId={organizationId} filters={filters} onFilter={setFilters} />
      )}
      <AuditBody query={query} isFiltered={Object.keys(filters).length > 0} />
    </>
  )
}

interface FilterDraft {
  action: string
  from: string
  to: string
}

const EMPTY_DRAFT: FilterDraft = { action: '', from: '', to: '' }

/** Start of a local calendar day (`YYYY-MM-DD` from a date input), `days` later. */
function localDayStart(value: string, days = 0): string {
  const date = new Date(`${value}T00:00:00`)
  date.setDate(date.getDate() + days)
  return date.toISOString()
}

/** The "To" day is inclusive on screen, so the bound sent is the start of the next day. */
function draftFilters(draft: FilterDraft) {
  const action = draft.action.trim()
  return auditFilterSchema.safeParse({
    ...(action !== '' && { action }),
    ...(draft.from !== '' && { from: localDayStart(draft.from) }),
    ...(draft.to !== '' && { before: localDayStart(draft.to, 1) }),
  })
}

function AuditTools({
  organizationId,
  filters,
  onFilter,
}: {
  organizationId: string
  filters: AuditFilters
  onFilter: (filters: AuditFilters) => void
}) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const [errors, setErrors] = useState<{ action?: string; range?: string }>({})
  const exporter = useMutation({
    mutationFn: async (format: AuditExportFormat) => {
      await downloadAuditExport(organizationId, format, filters)
    },
  })

  const apply = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsed = draftFilters(draft)
    if (parsed.success) {
      setErrors({})
      onFilter(parsed.data)
      return
    }
    const paths = new Set(parsed.error.issues.map((issue) => issue.path[0]))
    setErrors({
      ...(paths.has('action') && { action: t('audit.filterActionInvalid') }),
      ...(paths.has('before') && { range: t('audit.filterRangeInvalid') }),
    })
  }
  const clear = () => {
    setDraft(EMPTY_DRAFT)
    setErrors({})
    onFilter({})
  }

  return (
    <Card className="flex flex-col gap-4">
      <h2 id="audit-tools-heading" className="text-lg font-semibold">
        {t('audit.toolsHeading')}
      </h2>
      <form
        aria-labelledby="audit-tools-heading"
        className="grid gap-x-4 sm:grid-cols-3"
        noValidate
        onSubmit={apply}
      >
        <Field
          label={t('audit.filterAction')}
          hint={t('audit.filterActionHint')}
          error={errors.action}
        >
          {(control) => (
            <Input
              {...control}
              value={draft.action}
              maxLength={AUDIT_POLICY.actionFilterMaxLength}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => {
                setDraft({ ...draft, action: event.target.value })
              }}
            />
          )}
        </Field>
        <Field label={t('audit.filterFrom')}>
          {(control) => (
            <Input
              {...control}
              type="date"
              value={draft.from}
              max={draft.to === '' ? undefined : draft.to}
              onChange={(event) => {
                setDraft({ ...draft, from: event.target.value })
              }}
            />
          )}
        </Field>
        <Field label={t('audit.filterTo')} error={errors.range}>
          {(control) => (
            <Input
              {...control}
              type="date"
              value={draft.to}
              min={draft.from === '' ? undefined : draft.from}
              onChange={(event) => {
                setDraft({ ...draft, to: event.target.value })
              }}
            />
          )}
        </Field>
        <div className="flex flex-wrap gap-2 sm:col-span-3">
          <Button type="submit">{t('audit.applyFilters')}</Button>
          <Button type="button" variant="secondary" onClick={clear}>
            {t('audit.clearFilters')}
          </Button>
        </div>
      </form>
      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <p className="text-sm text-ink-muted">{t('audit.exportHint')}</p>
        <div className="flex flex-wrap gap-2">
          {AUDIT_EXPORT_FORMATS.map((format) => (
            <Button
              key={format}
              variant="secondary"
              isPending={exporter.isPending && exporter.variables === format}
              disabled={exporter.isPending}
              onClick={() => {
                exporter.mutate(format)
              }}
            >
              {format === 'csv' ? t('audit.exportCsv') : t('audit.exportJson')}
            </Button>
          ))}
        </div>
        {exporter.isError ? (
          <Alert tone="error" title={t('audit.exportErrorTitle')}>
            {describeError(exporter.error)}
          </Alert>
        ) : null}
      </div>
    </Card>
  )
}

function AuditBody({ query, isFiltered }: { query: AuditPagesQuery; isFiltered: boolean }) {
  const { t } = useTranslation()
  if (query.isPending) {
    return <Spinner className="size-6" label={t('audit.loading')} />
  }
  if (query.isLoadingError) {
    return (
      <Alert tone="error" title={t('audit.loadErrorTitle')}>
        {isForbidden(query.error) ? t('audit.noAccess') : describeError(query.error)}
      </Alert>
    )
  }
  const entries = query.data.pages.flatMap((page) => page.entries)
  return (
    <>
      {query.isError ? (
        // A failed "Load more" or background refresh keeps the rows already shown.
        <Alert tone="error" title={t('audit.loadErrorTitle')}>
          {describeError(query.error)}
        </Alert>
      ) : null}
      {entries.length === 0 ? (
        <Card>
          <p className="text-sm text-ink-muted">
            {isFiltered ? t('audit.noMatches') : t('audit.empty')}
          </p>
        </Card>
      ) : (
        <AuditTable
          caption={t('audit.tableCaption')}
          entries={entries}
          detailHeading={t('audit.detailsHeading')}
          renderDetail={(entry) => (
            <td className="px-4 py-3 text-ink-muted">
              {entry.metadata === null ? '' : formatMetadata(entry.metadata)}
            </td>
          )}
        />
      )}
      {query.hasNextPage ? (
        <Button
          variant="secondary"
          className="self-center"
          isPending={query.isFetchingNextPage}
          onClick={() => {
            void query.fetchNextPage()
          }}
        >
          {t('audit.loadMore')}
        </Button>
      ) : null}
    </>
  )
}

function formatMetadata(metadata: Record<string, unknown>): string {
  return Object.entries(metadata)
    .map(([key, value]) => `${key}: ${typeof value === 'string' ? value : JSON.stringify(value)}`)
    .join(' · ')
}
