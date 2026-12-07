/** The detector and hook run normally; only browser codec probes are controlled. */
import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import { canEncodeAudio, canEncodeVideo } from 'mediabunny'
import { Component, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { detectVideoCapability, hasVideoEncoder, useVideoCapability } from './capabilities'

vi.mock('mediabunny', () => ({ canEncodeAudio: vi.fn(), canEncodeVideo: vi.fn() }))

const videoIsConfigSupported =
  vi.fn<(config: VideoEncoderConfig) => Promise<{ supported: boolean }>>()
const audioIsConfigSupported =
  vi.fn<(config: AudioEncoderConfig) => Promise<{ supported: boolean }>>()

beforeEach(() => {
  videoIsConfigSupported.mockReset().mockResolvedValue({ supported: true })
  audioIsConfigSupported.mockReset().mockResolvedValue({ supported: true })
  vi.stubGlobal('VideoEncoder', { isConfigSupported: videoIsConfigSupported })
  vi.stubGlobal('AudioEncoder', { isConfigSupported: audioIsConfigSupported })
  vi.mocked(canEncodeVideo).mockReset().mockResolvedValue(true)
  vi.mocked(canEncodeAudio).mockReset().mockResolvedValue(true)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

class DetectionBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  override state: { error: Error | null } = { error: null }

  override render() {
    return this.state.error === null ? (
      this.props.children
    ) : (
      <p role="alert">{this.state.error.message}</p>
    )
  }
}

function CapabilityReport() {
  const capability = useVideoCapability()
  if (capability === null) return <p role="status">Checking codecs</p>
  if (!capability.supported) return <p>Unsupported browser</p>
  return <p>{`${capability.container} ${capability.videoCodec}`}</p>
}

describe('video capability detection boundaries', () => {
  it('refuses absent WebCodecs without asking the encoder library or WebCodecs to probe', async () => {
    vi.stubGlobal('VideoEncoder', undefined)
    expect(hasVideoEncoder()).toBe(false)
    await expect(detectVideoCapability()).resolves.toEqual({ supported: false })
    expect(videoIsConfigSupported).not.toHaveBeenCalled()
    expect(audioIsConfigSupported).not.toHaveBeenCalled()
    expect(canEncodeVideo).not.toHaveBeenCalled()
    expect(canEncodeAudio).not.toHaveBeenCalled()
  })

  it('probes WebCodecs directly without loading mediabunny on non-Firefox browsers', async () => {
    videoIsConfigSupported.mockResolvedValue({ supported: false })
    expect(hasVideoEncoder()).toBe(true)
    await expect(detectVideoCapability()).resolves.toEqual({ supported: false })
    expect(videoIsConfigSupported.mock.calls.map(([config]) => config.codec)).toEqual([
      'avc1.64001f',
      'avc1.64001f',
      'hev1.1.6.L93.B0',
      'hev1.1.6.L93.B0',
      'vp09.00.31.08',
      'vp09.00.31.08',
      'av01.0.05M.08',
      'av01.0.05M.08',
    ])
    expect(audioIsConfigSupported).not.toHaveBeenCalled()
    expect(canEncodeVideo).not.toHaveBeenCalled()
  })

  it.each([
    ['avc', 'avc1.64001f', 'mp4', 'aac', 'mp4a.40.2', true],
    ['vp9', 'vp09.00.31.08', 'webm', 'opus', 'opus', false],
  ] as const)(
    'selects %s with compatible container/audio directly through WebCodecs',
    async (
      videoCodec,
      codecString,
      container,
      audioCodec,
      audioCodecString,
      canEncodeAudioTrack,
    ) => {
      videoIsConfigSupported.mockImplementation((config) =>
        Promise.resolve({ supported: config.codec === codecString }),
      )
      audioIsConfigSupported.mockResolvedValue({ supported: canEncodeAudioTrack })
      await expect(detectVideoCapability()).resolves.toEqual({
        supported: true,
        videoCodec,
        container,
        audioCodec,
        canEncodeAudio: canEncodeAudioTrack,
      })
      expect(audioIsConfigSupported).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ codec: audioCodecString }),
      )
      expect(canEncodeVideo).not.toHaveBeenCalled()
      expect(canEncodeAudio).not.toHaveBeenCalled()
    },
  )

  it('treats missing AudioEncoder or TypeError from unsupported config fields as unsupported', async () => {
    videoIsConfigSupported
      .mockRejectedValueOnce(new TypeError('Unsupported bitrateMode'))
      .mockResolvedValueOnce({ supported: true })
    vi.stubGlobal('AudioEncoder', undefined)
    await expect(detectVideoCapability()).resolves.toEqual({
      supported: true,
      videoCodec: 'avc',
      container: 'mp4',
      audioCodec: 'aac',
      canEncodeAudio: false,
    })

    videoIsConfigSupported.mockResolvedValue({ supported: true })
    audioIsConfigSupported.mockRejectedValue(new TypeError('Unsupported audio config'))
    vi.stubGlobal('AudioEncoder', { isConfigSupported: audioIsConfigSupported })
    await expect(detectVideoCapability()).resolves.toEqual({
      supported: true,
      videoCodec: 'avc',
      container: 'mp4',
      audioCodec: 'aac',
      canEncodeAudio: false,
    })
  })

  it('propagates non-TypeError AudioEncoder failures', async () => {
    audioIsConfigSupported.mockRejectedValue(new Error('Audio encoder blocked'))
    await expect(detectVideoCapability()).rejects.toThrow('Audio encoder blocked')
  })

  it('delegates to mediabunny on Firefox where isConfigSupported can over-report', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:136.0) Gecko/20100101 Firefox/136.0',
    )
    vi.mocked(canEncodeVideo).mockImplementation((codec) => Promise.resolve(codec === 'vp9'))
    vi.mocked(canEncodeAudio).mockResolvedValue(true)
    await expect(detectVideoCapability()).resolves.toEqual({
      supported: true,
      videoCodec: 'vp9',
      container: 'webm',
      audioCodec: 'opus',
      canEncodeAudio: true,
    })
    expect(videoIsConfigSupported).not.toHaveBeenCalled()
    expect(canEncodeVideo).toHaveBeenCalledWith('vp9')
    expect(canEncodeAudio).toHaveBeenCalledExactlyOnceWith('opus')
  })

  it('keeps capability pending until both video and audio probes settle', async () => {
    const audio = Promise.withResolvers<{ supported: boolean }>()
    audioIsConfigSupported.mockReturnValue(audio.promise)
    const { result } = renderHook(() => useVideoCapability())
    expect(result.current).toBeNull()
    await waitFor(() => expect(audioIsConfigSupported).toHaveBeenCalledOnce())
    expect(result.current).toBeNull()
    await act(async () => {
      audio.resolve({ supported: false })
      await audio.promise
    })
    expect(result.current).toMatchObject({
      supported: true,
      canEncodeAudio: false,
      container: 'mp4',
    })
  })

  it('publishes unsupported capability after the hook completes detection', async () => {
    vi.stubGlobal('VideoEncoder', undefined)
    render(<CapabilityReport />)
    expect(screen.getByRole('status')).toHaveTextContent('Checking codecs')
    expect(await screen.findByText('Unsupported browser')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it.each([new Error('Encoder permission failed'), 'non-error probe failure'])(
    'reports unexpected codec detection failure %j through the error boundary',
    async (failure) => {
      videoIsConfigSupported.mockRejectedValue(failure)
      const caught = vi.fn()
      render(
        <DetectionBoundary>
          <CapabilityReport />
        </DetectionBoundary>,
        { onCaughtError: caught },
      )
      const message = failure instanceof Error ? failure.message : 'Video support detection failed.'
      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      const received: unknown = caught.mock.calls[0]?.[0]
      if (failure instanceof Error) expect(received).toBe(failure)
      else expect(received).toMatchObject({ message, cause: failure })
      expect(screen.queryByText('Unsupported browser')).not.toBeInTheDocument()
    },
  )

  it.each(['success', 'failure'] as const)(
    'does not publish a late %s after the capability consumer unmounts',
    async (outcome) => {
      const probe = Promise.withResolvers<{ supported: boolean }>()
      videoIsConfigSupported.mockReturnValue(probe.promise)
      const caught = vi.fn()
      const { unmount } = render(
        <DetectionBoundary>
          <CapabilityReport />
        </DetectionBoundary>,
        {
          onCaughtError: caught,
        },
      )
      await waitFor(() => expect(videoIsConfigSupported).toHaveBeenCalledOnce())
      unmount()
      await act(async () => {
        if (outcome === 'success') probe.resolve({ supported: true })
        else probe.reject(new Error('Disposed codec probe'))
        await Promise.allSettled([probe.promise])
      })
      expect(caught).not.toHaveBeenCalled()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(screen.queryByText('mp4 avc')).not.toBeInTheDocument()
    },
  )

  it('probes WebCodecs in a dedicated worker when Worker is available and terminates it', async () => {
    const terminate = vi.fn()
    class FakeWorker extends EventTarget {
      terminate = terminate
      postMessage(): void {
        this.dispatchEvent(
          new MessageEvent('message', {
            data: {
              ok: true,
              capability: {
                supported: true,
                videoCodec: 'avc',
                container: 'mp4',
                audioCodec: 'aac',
                canEncodeAudio: true,
              },
            },
          }),
        )
      }
    }
    vi.stubGlobal('Worker', FakeWorker)
    await expect(detectVideoCapability()).resolves.toEqual({
      supported: true,
      videoCodec: 'avc',
      container: 'mp4',
      audioCodec: 'aac',
      canEncodeAudio: true,
    })
    expect(terminate).toHaveBeenCalledOnce()
    expect(videoIsConfigSupported).not.toHaveBeenCalled()
  })

  it('surfaces worker probe failures and errors and still terminates the worker', async () => {
    const terminate = vi.fn()
    class FailingResponseWorker extends EventTarget {
      terminate = terminate
      postMessage(): void {
        this.dispatchEvent(
          new MessageEvent('message', {
            data: { ok: false, message: 'Codec registry unavailable' },
          }),
        )
      }
    }
    vi.stubGlobal('Worker', FailingResponseWorker)
    await expect(detectVideoCapability()).rejects.toThrow('Codec registry unavailable')
    expect(terminate).toHaveBeenCalledOnce()

    terminate.mockClear()
    class CrashingWorker extends EventTarget {
      terminate = terminate
      postMessage(): void {
        this.dispatchEvent(new ErrorEvent('error', { message: 'Worker script crashed' }))
      }
    }
    vi.stubGlobal('Worker', CrashingWorker)
    await expect(detectVideoCapability()).rejects.toThrow('Worker script crashed')
    expect(terminate).toHaveBeenCalledOnce()
  })
})
