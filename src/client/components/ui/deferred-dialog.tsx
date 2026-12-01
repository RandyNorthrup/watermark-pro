import { type ButtonHTMLAttributes, type ComponentType, type ReactElement, Suspense } from 'react'

import { useDeferredOverlay } from './deferred-overlay'

type TriggerProps = ButtonHTMLAttributes<HTMLButtonElement>

/**
 * A dialog whose code loads when its trigger is first used (PLAN.md §5.5). The
 * trigger renders on its own until then; the loaded `dialog` receives the same
 * trigger, mounts already open and keeps itself mounted afterwards.
 */
export function DeferredDialog<Props extends object>({
  dialog,
  props,
  trigger,
}: {
  dialog: {
    Component: ComponentType<Props & { trigger: ReactElement }>
    preload: () => void
  }
  props: Props
  trigger: (triggerProps: TriggerProps) => ReactElement
}) {
  const { opening, triggerProps } = useDeferredOverlay(dialog.preload, 'dialog')
  if (opening === null) return trigger(triggerProps)
  const Dialog = dialog.Component
  return (
    <Suspense
      fallback={trigger({ 'aria-haspopup': 'dialog', 'aria-expanded': false, 'aria-busy': true })}
    >
      <Dialog {...props} trigger={trigger({})} />
    </Suspense>
  )
}
