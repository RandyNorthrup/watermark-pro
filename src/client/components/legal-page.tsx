import { Link } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'

import { APP_SOURCE_URL } from '../../shared/constants'
import { LEGAL_LINKS } from '../../shared/legal/constants'
import { BrandMark } from './brand-mark'
import { ThemeToggle } from './theme-toggle'
import { Card } from './ui/card'

/** A two-column table in a legal section; the first cell of each row heads that row. */
export interface LegalTable {
  readonly columns: readonly [string, string]
  readonly rows: readonly (readonly [string, string])[]
}

/**
 * One titled block of a legal page: a heading, one or more paragraphs and,
 * optionally, a table followed by more paragraphs.
 */
export interface LegalSection {
  readonly heading: string
  readonly paragraphs: readonly string[]
  readonly table?: LegalTable
  readonly closing?: readonly string[]
}

const LINK_CLASS = 'underline underline-offset-4 hover:text-ink'

/** Named links a legal paragraph may wrap text in, e.g. `<support>…</support>`. */
const PARAGRAPH_LINKS = {
  support: <a href={LEGAL_LINKS.support} className={LINK_CLASS} />,
  security: <a href={LEGAL_LINKS.security} className={LINK_CLASS} />,
  turnstile: <a href={LEGAL_LINKS.turnstile} className={LINK_CLASS} />,
  authorities: <a href={LEGAL_LINKS.supervisoryAuthorities} className={LINK_CLASS} />,
  ico: <a href={LEGAL_LINKS.ukSupervisoryAuthority} className={LINK_CLASS} />,
}

function LegalParagraph({ text }: { readonly text: string }) {
  return (
    <p className="max-w-prose text-ink-muted">
      <Trans defaults={text} components={PARAGRAPH_LINKS} />
    </p>
  )
}

function LegalSectionTable({
  table,
  labelledBy,
}: {
  readonly table: LegalTable
  readonly labelledBy: string
}) {
  const [itemColumn, detailColumn] = table.columns
  return (
    <table
      aria-labelledby={labelledBy}
      className="w-full table-fixed border-collapse text-start text-sm [overflow-wrap:anywhere]"
    >
      <thead>
        <tr className="border-b border-line">
          <th scope="col" className="w-2/5 py-2 pe-3 text-start font-semibold">
            {itemColumn}
          </th>
          <th scope="col" className="py-2 text-start font-semibold">
            {detailColumn}
          </th>
        </tr>
      </thead>
      <tbody>
        {table.rows.map(([item, detail]) => (
          <tr key={item} className="border-b border-line align-top">
            <th scope="row" className="py-2 pe-3 text-start font-medium">
              {item}
            </th>
            <td className="py-2 text-ink-muted">{detail}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export interface LegalPageProps {
  readonly title: string
  readonly lastUpdated: string
  readonly intro: string
  readonly sections: readonly LegalSection[]
  /** The other legal page, linked at the foot so the pair is navigable. */
  readonly sibling: { readonly to: '/privacy' | '/terms'; readonly label: string }
}

/**
 * Shared shell for the public legal pages, reusing the landing header, footer
 * and Card so the two pages match the rest of the site. Shared by both lazy legal routes so neither pulls its UI into the boot module.
 */
export function LegalPage({ title, lastUpdated, intro, sections, sibling }: LegalPageProps) {
  const { t, i18n } = useTranslation()
  const updatedDate = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(lastUpdated))
  return (
    <div className="workspace-scene flex min-h-svh flex-col">
      <header className="flex items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:px-6">
        <BrandMark />
        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle data-prerender="theme-toggle" />
          <Link
            to="/login"
            className="px-3 py-2 text-sm font-medium whitespace-nowrap text-ink-muted hover:text-ink"
          >
            {t('legal.signIn')}
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6 sm:py-16">
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            {title}
          </h1>
          <p className="text-sm text-ink-muted">
            <time dateTime={lastUpdated}>{t('legal.lastUpdated', { date: updatedDate })}</time>
          </p>
          <p className="max-w-prose text-lg text-ink-muted">{intro}</p>
        </div>
        {sections.map((section, index) => {
          const headingId = `legal-section-${String(index)}`
          return (
            <section
              key={section.heading}
              aria-labelledby={headingId}
              className="flex flex-col gap-3"
            >
              <h2 id={headingId} className="text-xl font-semibold tracking-tight">
                {section.heading}
              </h2>
              {section.paragraphs.map((paragraph) => (
                <LegalParagraph key={paragraph} text={paragraph} />
              ))}
              {section.table === undefined ? null : (
                <LegalSectionTable table={section.table} labelledBy={headingId} />
              )}
              {section.closing?.map((paragraph) => (
                <LegalParagraph key={paragraph} text={paragraph} />
              ))}
            </section>
          )
        })}
        <Card className="text-sm text-ink-muted">
          <Trans
            i18nKey="legal.readSibling"
            values={{ siblingLabel: sibling.label }}
            components={{
              sibling: (
                <Link to={sibling.to} className="font-medium text-brand-600 dark:text-brand-300" />
              ),
              home: <Link to="/" className="font-medium text-brand-600 dark:text-brand-300" />,
            }}
          />
        </Card>
      </main>
      <footer className="border-t border-line px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-sm text-ink-muted">
        <p>{t('legal.footer')}</p>
        <a
          href={APP_SOURCE_URL}
          className="mt-2 inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink"
        >
          {t('landing.github')}
        </a>
      </footer>
    </div>
  )
}
