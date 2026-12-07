/**
 * Dedicated worker for direct WebCodecs capability probing. Calling
 * `VideoEncoder.isConfigSupported` on a cold Chromium renderer blocks its
 * thread while initializing codec support (~125 ms at 4x mobile throttling);
 * probing here keeps the UI main thread responsive.
 */
import { probeDirectVideoCapability, type VideoCapability } from './capability-probe'

export type CapabilityWorkerResponse =
  { ok: true; capability: VideoCapability } | { ok: false; message: string }

self.addEventListener('message', () => {
  void probeDirectVideoCapability()
    .then((capability) => {
      const response: CapabilityWorkerResponse = { ok: true, capability }
      self.postMessage(response)
    })
    .catch((error: unknown) => {
      const response: CapabilityWorkerResponse = {
        ok: false,
        message: error instanceof Error ? error.message : 'Video support detection failed.',
      }
      self.postMessage(response)
    })
})
