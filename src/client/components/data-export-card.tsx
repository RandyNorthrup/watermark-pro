/**
 * Download everything Lumafoil keeps about this account as one JSON file. The
 * server asks for a recent sign-in first (the shared prompt appears when it
 * does); workspace content is downloaded from the gallery and library.
 */
import { useMutation } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { ACCOUNT_EXPORT_FILE_PREFIX, ISO_DATE_LENGTH } from '../../shared/constants'
import { apiRequest } from '../lib/api'
import { downloadBlob } from '../lib/download'
import { describeError } from '../lib/errors'
import { captureOfflineOwner } from '../lib/offline-context'
import { Alert } from './ui/alert'
import { Button } from './ui/button'
import { Card } from './ui/card'

export function DataExportCard() {
  const { t } = useTranslation()
  const download = useMutation({
    mutationFn: async () => {
      // The file is one account's personal data: if that account signs out or
      // another signs in before the body has arrived, it must not be saved.
      const owner = captureOfflineOwner()
      const response = await apiRequest('/api/me/export', { method: 'POST' })
      const file = await response.blob()
      owner.assertCurrent()
      const day = new Date().toISOString().slice(0, ISO_DATE_LENGTH)
      downloadBlob(file, `${ACCOUNT_EXPORT_FILE_PREFIX}-${day}.json`)
    },
  })
  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="text-xl font-semibold">{t('accountAuth.dataExport.title')}</h2>
      <p className="text-sm text-ink-muted">{t('accountAuth.dataExport.description')}</p>
      <p className="text-sm text-ink-muted">{t('accountAuth.dataExport.content')}</p>
      {download.isError ? <Alert tone="error">{describeError(download.error)}</Alert> : null}
      {download.isSuccess ? <Alert tone="success">{t('accountAuth.dataExport.done')}</Alert> : null}
      <div>
        <Button
          variant="secondary"
          isPending={download.isPending}
          onClick={() => download.mutate()}
        >
          <Download aria-hidden="true" className="size-4" />
          {t('accountAuth.dataExport.download')}
        </Button>
      </div>
    </Card>
  )
}
