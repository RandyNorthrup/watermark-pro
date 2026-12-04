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
import { Alert } from './ui/alert'
import { Button } from './ui/button'
import { Card } from './ui/card'

export function DataExportCard() {
  const { t } = useTranslation()
  const download = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('/api/me/export', { method: 'POST' })
      const day = new Date().toISOString().slice(0, ISO_DATE_LENGTH)
      downloadBlob(await response.blob(), `${ACCOUNT_EXPORT_FILE_PREFIX}-${day}.json`)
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
