/**
 * Up-front detection of what this browser can produce, shown to the user before
 * they start ("Saves as MP4 (H.264)"). On Chromium and WebKit this probes
 * WebCodecs directly in a tiny dedicated worker instead of loading mediabunny
 * (~314 KB) or blocking the main thread on codec initialization
 * (production-readiness §1a); Firefox still delegates to mediabunny's
 * trial-frame probe because `VideoEncoder.isConfigSupported` can over-report
 * there.
 */
import { startTransition, useEffect, useState } from 'react'

import {
  detectVideoCapabilityWith,
  hasVideoEncoder,
  probeDirectVideoCapability,
  type VideoCapability,
} from './capability-probe'
import type { CapabilityWorkerResponse } from './capability-worker'

export {
  hasVideoEncoder,
  type VideoCapability,
  type VideoCapabilitySupported,
} from './capability-probe'

function isFirefoxBrowser(): boolean {
  return typeof navigator !== 'undefined' && /Firefox/iu.test(navigator.userAgent)
}

function probeVideoCapabilityInWorker(): Promise<VideoCapability> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('capability-worker.ts', import.meta.url), {
      type: 'module',
    })
    const finish = (callback: () => void) => {
      worker.terminate()
      callback()
    }
    worker.addEventListener('message', (event: MessageEvent<CapabilityWorkerResponse>) => {
      const response = event.data
      finish(() => {
        if (response.ok) resolve(response.capability)
        else reject(new Error(response.message))
      })
    })
    worker.addEventListener('error', (event) => {
      finish(() => {
        reject(new Error(event.message || 'Video support detection failed.'))
      })
    })
    worker.postMessage(null)
  })
}

/** Detects the best encodable codec, its container, and whether its audio codec can be encoded. */
export async function detectVideoCapability(): Promise<VideoCapability> {
  if (!hasVideoEncoder()) {
    return { supported: false }
  }
  if (isFirefoxBrowser()) {
    const { canEncodeAudio, canEncodeVideo } = await import('mediabunny')
    return await detectVideoCapabilityWith(
      (codec) => canEncodeVideo(codec),
      (codec) => canEncodeAudio(codec),
    )
  }
  return typeof Worker === 'undefined'
    ? await probeDirectVideoCapability()
    : await probeVideoCapabilityInWorker()
}

/** The detected capability, or null while detection is still running. */
export function useVideoCapability(): VideoCapability | null {
  const [error, setError] = useState<Error | null>(null)
  const [capability, setCapability] = useState<VideoCapability | null>(null)
  useEffect(() => {
    let isLive = true
    void detectVideoCapability()
      .then((result) => {
        if (isLive) {
          startTransition(() => {
            setCapability(result)
          })
        }
      })
      .catch((error_: unknown) => {
        if (isLive)
          setError(
            error_ instanceof Error
              ? error_
              : new Error('Video support detection failed.', { cause: error_ }),
          )
      })
    return () => {
      isLive = false
    }
  }, [])
  if (error !== null) throw error
  return capability
}
