import { ChevronDown, ListPlus } from 'lucide-react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { TEXT_TOKENS, type TextToken } from '../../../shared/watermark'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'

interface TokenMenuProps {
  onInsert: (token: TextToken) => void
  isCompact?: boolean
  tabIndex?: number
  onFocus?: () => void
}

/** The token that reveals where a photo was taken; its menu item carries a privacy warning. */
const LOCATION_TOKEN: TextToken = '{location}'

/** Catalogue keys for each placeholder's plain name; the raw token is shown beside it. */
const TOKEN_LABELS = {
  '{date}': 'designer.tokens.date',
  '{time}': 'designer.tokens.time',
  '{taken}': 'designer.tokens.taken',
  '{filename}': 'designer.tokens.filename',
  '{camera}': 'designer.tokens.camera',
  '{lens}': 'designer.tokens.lens',
  '{iso}': 'designer.tokens.iso',
  '{aperture}': 'designer.tokens.aperture',
  '{shutter}': 'designer.tokens.shutter',
  '{focal}': 'designer.tokens.focal',
  '{location}': 'designer.tokens.location',
  '{index}': 'designer.tokens.index',
  '{count}': 'designer.tokens.count',
  '{width}': 'designer.tokens.width',
  '{height}': 'designer.tokens.height',
} as const satisfies Record<TextToken, string>

/** A menu that inserts a text token (camera field, date, batch position) at the caret. */
export function TokenMenu({ onInsert, isCompact = false, tabIndex, onFocus }: TokenMenuProps) {
  const { t } = useTranslation()
  const insertionRef = useRef(false)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          tabIndex={tabIndex}
          onFocus={onFocus}
          aria-label={t('designer.tokens.menu')}
          title={t('designer.tokens.menu')}
          className={
            isCompact
              ? 'flex h-8 w-full min-w-0 items-center justify-center rounded-md text-ink-muted hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-500/40 dark:hover:bg-brand-900/40'
              : 'inline-flex items-center gap-1 self-start rounded-md border border-line px-2 py-1 text-xs font-medium text-ink-muted hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none dark:hover:bg-brand-900/40'
          }
        >
          {isCompact ? (
            <ListPlus aria-hidden="true" className="size-4" />
          ) : (
            <>
              {t('designer.tokens.menu')}
              <ChevronDown aria-hidden="true" className="size-3" />
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="max-h-72 overflow-y-auto"
        onCloseAutoFocus={(event) => {
          // Insertion restores the textarea caret; the menu must not move focus
          // back to its trigger afterward. Ordinary dismissal retains that default.
          if (insertionRef.current) event.preventDefault()
          insertionRef.current = false
        }}
      >
        <DropdownMenuLabel>{t('designer.tokens.heading')}</DropdownMenuLabel>
        {TEXT_TOKENS.map((token) => (
          <DropdownMenuItem
            key={token}
            onSelect={() => {
              insertionRef.current = true
              onInsert(token)
            }}
          >
            <span className="flex flex-1 flex-col">
              {t(TOKEN_LABELS[token])}
              {token === LOCATION_TOKEN ? (
                <span className="text-xs text-ink-muted">
                  {t('designer.tokens.locationWarning')}
                </span>
              ) : null}
            </span>
            <code className="text-xs text-ink-muted">{token}</code>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
