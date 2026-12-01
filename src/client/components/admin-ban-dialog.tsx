import { AlertDialog } from 'radix-ui'
import { type ReactElement, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from './ui/button'
import { Input } from './ui/input'

const MAX_BAN_REASON_LENGTH = 200

export interface AdminBanDialogProps {
  email: string
  onConfirm: (reason: string) => void
}

/** Confirmation dialog for banning a user; loaded on first trigger press (PLAN.md §5.5). */
export function AdminBanDialogBody({
  email,
  onConfirm,
  trigger,
}: AdminBanDialogProps & { trigger: ReactElement }) {
  const { t } = useTranslation()
  const reasonId = useId()
  const [reason, setReason] = useState('')
  return (
    <AlertDialog.Root defaultOpen>
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <AlertDialog.Content
          // physical: geometry: the ban-confirm dialog is centred — left-1/2 pairs with -translate-x-1/2
          className="fixed top-1/2 left-1/2 z-50 flex w-[min(90vw,26rem)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-card border border-line bg-surface-raised p-6 shadow-card"
        >
          <AlertDialog.Title className="text-lg font-semibold">
            {t('admin.banConfirmTitle', { email })}
          </AlertDialog.Title>
          <AlertDialog.Description className="text-sm text-ink-muted">
            {t('admin.banConfirmBody')}
          </AlertDialog.Description>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={reasonId} className="text-sm font-medium">
              {t('admin.reasonLabel')}
            </label>
            <Input
              id={reasonId}
              value={reason}
              maxLength={MAX_BAN_REASON_LENGTH}
              onChange={(event) => {
                setReason(event.currentTarget.value)
              }}
            />
          </div>
          <div className="flex justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button type="button" variant="secondary">
                {t('admin.cancel')}
              </Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button
                type="button"
                variant="danger"
                disabled={reason.trim() === ''}
                onClick={() => {
                  onConfirm(reason.trim())
                }}
              >
                {t('admin.banConfirm')}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
