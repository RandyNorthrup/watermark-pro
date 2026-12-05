import type { KeyboardEvent, ReactNode } from 'react'

import { cn } from '../../lib/cn'

const THREE_COLUMN_CHOICE_COUNT = 3
/** Like the Radix radio group it replaced, which had no direction provider. */
const DIRECTION = 'ltr'
const KEY_STEPS: Readonly<Record<string, 'first' | 'last' | 'next' | 'previous'>> = {
  ArrowLeft: 'previous',
  ArrowUp: 'previous',
  ArrowRight: 'next',
  ArrowDown: 'next',
  Home: 'first',
  PageUp: 'first',
  End: 'last',
  PageDown: 'last',
}

export interface Choice<T extends string> {
  value: T
  label: string
  description?: string
  preview?: ReactNode
}

interface ChoiceGroupProps<T extends string> {
  label: string
  value: T
  choices: readonly Choice<T>[]
  onChange: (value: T) => void
  className?: string | undefined
  presentation?: 'segmented' | 'tiles'
}

/** The choice a key press moves to, wrapping at either end. */
function stepTo<T extends string>(
  choices: readonly Choice<T>[],
  index: number,
  step: 'first' | 'last' | 'next' | 'previous',
): Choice<T> | undefined {
  if (step === 'first') return choices.at(0)
  if (step === 'last') return choices.at(-1)
  const offset = step === 'next' ? 1 : -1
  return choices.at((index + offset + choices.length) % choices.length)
}

/**
 * Shared keyboard-accessible choices, presented as segments or visual tiles,
 * following the WAI-ARIA radio group pattern: the checked choice is the one
 * tab stop and the arrow keys (also Home/End and Page Up/Down) move to and
 * check the previous or next choice, wrapping. It replaced Radix's radio
 * group, whose per-item size observer and hidden form input forced a layout
 * and a synchronous re-render inside every commit that mounted one
 * (production-readiness §1a); these choices are never submitted with a form.
 */
export function ChoiceGroup<T extends string>({
  label,
  value,
  choices,
  onChange,
  className,
  presentation = 'segmented',
}: ChoiceGroupProps<T>) {
  const hasChecked = choices.some((choice) => choice.value === value)
  function choose(next: T): void {
    if (next !== value) onChange(next)
  }
  function move(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    if (event.key === 'Enter') {
      // Radio groups check with Space or the arrow keys; Enter submits forms.
      event.preventDefault()
      return
    }
    const step = KEY_STEPS[event.key]
    if (step === undefined || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
      return
    const target = stepTo(choices, index, step)
    if (target === undefined) return
    event.preventDefault()
    const group = event.currentTarget.parentElement
    const button = group?.querySelector<HTMLButtonElement>(
      `[role="radio"][value="${CSS.escape(target.value)}"]`,
    )
    button?.focus()
    choose(target.value)
  }
  return (
    <div
      role="radiogroup"
      aria-label={label}
      dir={DIRECTION}
      className={cn(
        presentation === 'tiles'
          ? 'grid grid-cols-3 gap-2'
          : 'grid grid-cols-2 gap-1 rounded-lg border border-line bg-surface-raised p-1',
        presentation === 'segmented' &&
          choices.length === THREE_COLUMN_CHOICE_COUNT &&
          'grid-cols-3',
        className,
      )}
    >
      {choices.map((choice, index) => {
        const isChecked = choice.value === value
        return (
          <button
            key={choice.value}
            type="button"
            role="radio"
            aria-checked={isChecked}
            data-state={isChecked ? 'checked' : 'unchecked'}
            value={choice.value}
            tabIndex={isChecked || (!hasChecked && index === 0) ? 0 : -1}
            title={choice.description}
            onClick={() => {
              choose(choice.value)
            }}
            onKeyDown={(event) => {
              move(event, index)
            }}
            className={cn(
              'text-sm font-medium text-ink-muted outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40',
              presentation === 'tiles'
                ? 'glass-control flex h-20 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center text-xs leading-4 transition-colors hover:border-brand-500/60 data-[state=checked]:border-brand-600 data-[state=checked]:bg-brand-600 data-[state=checked]:text-white'
                : 'flex min-h-9 min-w-0 items-center justify-center rounded-md px-2 py-1.5 text-center data-[state=checked]:bg-brand-600 data-[state=checked]:text-white',
            )}
          >
            {choice.preview}
            {choice.label}
          </button>
        )
      })}
    </div>
  )
}
