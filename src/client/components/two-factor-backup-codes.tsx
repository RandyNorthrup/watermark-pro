/**
 * One-time backup codes, shown once when they are made. Each opens the
 * account a single time if the authenticator is lost; the server keeps them
 * encrypted and cannot show them again.
 */
import { Copy, Download } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { APP_NAME } from '../../shared/constants'
import { downloadBlob } from '../lib/download'
import { Button } from './ui/button'

const BACKUP_CODES_FILE = `${APP_NAME.toLowerCase()}-backup-codes.txt`

export function BackupCodes({ codes }: { codes: readonly string[] }) {
  const { t } = useTranslation()
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const heading = t('accountAuth.twoFactor.backupFileHeading', { app: APP_NAME })
  const text = `${heading}\n\n${codes.join('\n')}\n`

  async function copy() {
    try {
      await navigator.clipboard.writeText(codes.join('\n'))
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-ink-muted">{t('accountAuth.twoFactor.backupExplain')}</p>
      <ol
        aria-label={t('accountAuth.twoFactor.backupCodes')}
        className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-surface p-3 font-mono text-sm sm:grid-cols-3"
      >
        {codes.map((code) => (
          <li key={code} className="text-center tracking-wider">
            {code}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => void copy()}>
          <Copy aria-hidden="true" className="size-4" />
          {t('accountAuth.twoFactor.copyCodes')}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            downloadBlob(new Blob([text], { type: 'text/plain' }), BACKUP_CODES_FILE)
          }}
        >
          <Download aria-hidden="true" className="size-4" />
          {t('accountAuth.twoFactor.downloadCodes')}
        </Button>
        <span role="status" className="text-sm text-ink-muted">
          {copyState === 'copied' ? t('accountAuth.twoFactor.copied') : null}
          {copyState === 'failed' ? t('accountAuth.twoFactor.copyFailed') : null}
        </span>
      </div>
    </div>
  )
}
