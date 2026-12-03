import { FolderPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { FolderDto, FolderKind } from '../../../shared/folders'
import { deferredComponent } from '../../lib/deferred-component'
import { Button } from '../ui/button'
import { DeferredDialog } from '../ui/deferred-dialog'

export interface NewFolderDialogProps {
  organizationId: string
  kind: FolderKind
  parentId: string | null
  onCreated?: (folder: FolderDto) => void | Promise<void>
}

const body = deferredComponent(async () => {
  const { NewFolderDialogBody } = await import('./new-folder-dialog-body')
  return NewFolderDialogBody
})

/** Creation uses the chosen parent and never silently changes the save destination. */
export function NewFolderDialog(props: NewFolderDialogProps) {
  const { t } = useTranslation()
  return (
    <DeferredDialog
      dialog={body}
      props={props}
      trigger={(triggerProps) => (
        <Button variant="secondary" size="sm" {...triggerProps}>
          <FolderPlus aria-hidden="true" className="size-4" />
          {t('folders.new')}
        </Button>
      )}
    />
  )
}
