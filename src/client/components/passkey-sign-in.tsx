/**
 * Passkey sign-in on the sign-in page: a button that asks the device for any
 * of this site's passkeys, and, where the browser supports it, passkeys
 * offered in the email field's autofill list as soon as the page opens. The
 * device verifies the person (biometric or PIN), so no password or code
 * follows. Hidden where the browser has no WebAuthn at all. Like the rest of
 * the sign-in page it imports the auth client directly.
 */
import { KeyRound } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { authClient } from '../lib/auth-client'
import { describeAuthError } from '../lib/errors'
import { isPasskeyCancellation } from '../lib/passkeys'
import { Button } from './ui/button'

function hasWebAuthn(): boolean {
  return typeof window.PublicKeyCredential === 'function'
}

async function canAutofill(): Promise<boolean> {
  return (
    hasWebAuthn() &&
    typeof PublicKeyCredential.isConditionalMediationAvailable === 'function' &&
    (await PublicKeyCredential.isConditionalMediationAvailable())
  )
}

export function PasskeySignIn({
  onSignedIn,
  onError,
}: {
  onSignedIn: (userId: string) => Promise<void>
  onError: (message: string | null) => void
}) {
  const { t } = useTranslation()
  const [isPending, setIsPending] = useState(false)

  async function signIn(isAutofill: boolean) {
    const result = await authClient.signIn.passkey({ autoFill: isAutofill })
    if (result.error !== null) {
      // Closing the device prompt, or starting another sign-in, is not a failure.
      if (!isPasskeyCancellation(result.error)) onError(describeAuthError(result.error))
      return
    }
    onError(null)
    await onSignedIn(result.data.user.id)
  }

  // Started once per visit; a request from the button supersedes it.
  const offerAutofill = useEffectEvent(async () => {
    if (await canAutofill()) await signIn(true)
  })
  useEffect(() => {
    void offerAutofill()
  }, [])

  if (!hasWebAuthn()) return null
  return (
    <Button
      type="button"
      variant="secondary"
      className="w-full"
      isPending={isPending}
      onClick={() => {
        setIsPending(true)
        void signIn(false).finally(() => setIsPending(false))
      }}
    >
      <KeyRound aria-hidden="true" className="size-4" />
      {t('auth.passkey.signIn')}
    </Button>
  )
}
