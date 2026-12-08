/** Lazy Export tab section for the image editor; keeps ExportPanel and Trans off initial editor load. */
import { Link } from '@tanstack/react-router'
import type { ComponentProps } from 'react'
import { Trans, useTranslation } from 'react-i18next'

import { Alert } from '../ui/alert'
import { ExportPanel } from './export-panel'

interface EditorExportSectionProps extends ComponentProps<typeof ExportPanel> {
  exportError: string | null
  saved: string | null
  cloudSaved: string | null
}

export function EditorExportSection({
  exportError,
  saved,
  cloudSaved,
  ...panelProps
}: EditorExportSectionProps) {
  const { t } = useTranslation()
  return (
    <section aria-label={t('editor.exportImage')} className="outline-none">
      <ExportPanel {...panelProps} />
      {exportError === null ? null : (
        <Alert tone="error" title={t('editor.exportFailed')} className="mt-3">
          {exportError}
        </Alert>
      )}
      {saved === null ? null : (
        <Alert tone="success" className="mt-3">
          <Trans
            i18nKey="editor.savedToGallery"
            values={{ name: saved }}
            components={{
              galleryLink: <Link to="/app/gallery" className="font-medium underline" />,
            }}
          />
        </Alert>
      )}
      {cloudSaved === null ? null : (
        <Alert tone="success" className="mt-3">
          {cloudSaved}
        </Alert>
      )}
    </section>
  )
}
