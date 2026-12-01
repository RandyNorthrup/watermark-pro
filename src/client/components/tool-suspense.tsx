import { type ReactNode, Suspense } from 'react'
import { useTranslation } from 'react-i18next'

import { Spinner } from './ui/spinner'
import { useHasPainted } from '../lib/use-after-paint'

/**
 * Holds a lazily loaded tool's place under the page heading (`tool-modules.ts`)
 * and starts the tool's download once that heading has painted, so the page's
 * own code is not competing with the tool's for a phone's bandwidth (PLAN.md
 * §5.5). `pending` shows the tool's own first view above the loading status
 * when it has one that needs no tool code.
 */
export function ToolSuspense({ children, pending }: { children: ReactNode; pending?: ReactNode }) {
  const { t } = useTranslation()
  const isPainted = useHasPainted()
  const placeholder = (
    <div className="flex min-h-48 flex-col items-center justify-center gap-3">
      {pending}
      <Spinner className="size-6" label={t('shell.loadingTools')} />
    </div>
  )
  return <Suspense fallback={placeholder}>{isPainted ? children : placeholder}</Suspense>
}
