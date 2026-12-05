import {
  type ComponentPropsWithoutRef,
  createContext,
  type KeyboardEvent,
  type MouseEvent,
  use,
  useId,
  useState,
} from 'react'

/**
 * Accessible tabs with the parts, props, roles and `data-state` styling hooks
 * the tool panels used from Radix (`Root`, `List`, `Trigger`, `Content`).
 * Radix wraps every panel in an animation presence check whose computed-style
 * read forced a style recalculation inside each commit, and keeps a roving
 * focus collection in layout effects; the tool panels never animate, and those
 * reads were a measurable part of the longest commits on a phone
 * (production-readiness §1a). Only the selected panel's content renders.
 *
 * Keyboard and focus follow the WAI-ARIA tabs pattern as Radix implemented it
 * here: the selected tab is the one tab stop, Arrow Left/Right move to the
 * previous/next tab (wrapping) and Home/End (also Page Up/Down) to the first
 * and last, and focusing a tab selects it. Like the Radix version, which had
 * no direction provider, the tabs lay out and navigate left to right.
 */

interface TabsContextValue {
  baseId: string
  value: string
  select: (value: string) => void
}

const TabsContext = createContext<TabsContextValue | null>(null)

const DIRECTION = 'ltr'
const ORIENTATION = 'horizontal'
const MAIN_BUTTON = 0
const KEY_STEPS: Readonly<Record<string, 'first' | 'last' | 'next' | 'previous'>> = {
  ArrowLeft: 'previous',
  ArrowRight: 'next',
  Home: 'first',
  PageUp: 'first',
  End: 'last',
  PageDown: 'last',
}

function useTabs(part: string): TabsContextValue {
  const context = use(TabsContext)
  if (context === null) throw new Error(`Tabs.${part} must be inside Tabs.Root.`)
  return context
}

/** Ids that tie each tab to its panel; `value` is encoded so any string is a valid id part. */
function partId(baseId: string, part: 'content' | 'trigger', value: string): string {
  return `${baseId}-${part}-${encodeURIComponent(value)}`
}

type RootProps = Omit<ComponentPropsWithoutRef<'div'>, 'defaultValue' | 'dir'> & {
  value?: string | undefined
  defaultValue?: string | undefined
  onValueChange?: ((value: string) => void) | undefined
}

function Root({ value: controlled, defaultValue = '', onValueChange, ...props }: RootProps) {
  const baseId = useId()
  const [uncontrolled, setUncontrolled] = useState(defaultValue)
  const value = controlled ?? uncontrolled
  function select(next: string): void {
    if (next === value) return
    if (controlled === undefined) setUncontrolled(next)
    onValueChange?.(next)
  }
  return (
    <TabsContext value={{ baseId, value, select }}>
      <div dir={DIRECTION} data-orientation={ORIENTATION} {...props} />
    </TabsContext>
  )
}

/** The tab a key press moves to among `tabs`, wrapping at either end. */
function nextTab(
  tabs: readonly HTMLElement[],
  current: HTMLElement,
  step: 'first' | 'last' | 'next' | 'previous',
): HTMLElement | undefined {
  if (step === 'first') return tabs.at(0)
  if (step === 'last') return tabs.at(-1)
  const index = tabs.indexOf(current)
  const offset = step === 'next' ? 1 : -1
  return tabs.at((index + offset + tabs.length) % tabs.length)
}

function List({ onKeyDown, ...props }: ComponentPropsWithoutRef<'div'>) {
  function moveFocus(event: KeyboardEvent<HTMLDivElement>): void {
    onKeyDown?.(event)
    const step = KEY_STEPS[event.key]
    const hasModifier = event.metaKey || event.ctrlKey || event.altKey || event.shiftKey
    const current = event.target
    if (
      step === undefined ||
      hasModifier ||
      event.defaultPrevented ||
      !(current instanceof HTMLElement) ||
      current.getAttribute('role') !== 'tab'
    )
      return
    const tabs = [
      ...event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]:not(:disabled)'),
    ]
    event.preventDefault()
    nextTab(tabs, current, step)?.focus()
  }
  return <div role="tablist" aria-orientation={ORIENTATION} {...props} onKeyDown={moveFocus} />
}

type TriggerProps = Omit<ComponentPropsWithoutRef<'button'>, 'value'> & { value: string }

function Trigger({ value, onMouseDown, onKeyDown, onFocus, ...props }: TriggerProps) {
  const { baseId, value: selected, select } = useTabs('Trigger')
  const isSelected = value === selected
  return (
    <button
      type="button"
      role="tab"
      aria-selected={isSelected}
      aria-controls={partId(baseId, 'content', value)}
      data-state={isSelected ? 'active' : 'inactive'}
      data-orientation={ORIENTATION}
      id={partId(baseId, 'trigger', value)}
      tabIndex={isSelected ? 0 : -1}
      {...props}
      onMouseDown={(event: MouseEvent<HTMLButtonElement>) => {
        onMouseDown?.(event)
        if (event.defaultPrevented) return
        if (event.button === MAIN_BUTTON && !event.ctrlKey) select(value)
        else event.preventDefault()
      }}
      onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
        onKeyDown?.(event)
        if (!event.defaultPrevented && (event.key === ' ' || event.key === 'Enter')) select(value)
      }}
      onFocus={(event) => {
        onFocus?.(event)
        select(value)
      }}
    />
  )
}

type ContentProps = Omit<ComponentPropsWithoutRef<'div'>, 'hidden'> & { value: string }

function Content({ value, children, ...props }: ContentProps) {
  const { baseId, value: selected } = useTabs('Content')
  const isSelected = value === selected
  return (
    <div
      role="tabpanel"
      data-state={isSelected ? 'active' : 'inactive'}
      data-orientation={ORIENTATION}
      aria-labelledby={partId(baseId, 'trigger', value)}
      id={partId(baseId, 'content', value)}
      hidden={!isSelected}
      tabIndex={0}
      {...props}
    >
      {isSelected ? children : null}
    </div>
  )
}

/** Drop-in for the Radix `Tabs` namespace the tool panels use. */
export const Tabs = { Root, List, Trigger, Content }
