/**
 * Up-front detection of what this browser can produce, shown to the user before
 * they start ("Saves as MP4 (H.264)"). On Chromium and WebKit this probes
 * WebCodecs directly instead of loading mediabunny (~314 KB) on mount
 * (production-readiness §1a); Firefox still delegates to mediabunny's trial-frame
 * probe because `VideoEncoder.isConfigSupported` can over-report there.
 */
import type { AudioCodec, VideoCodec } from 'mediabunny'
import { startTransition, useEffect, useState } from 'react'

import {
  audioCodecForContainer,
  chooseVideoCodec,
  containerForCodec,
  type VideoContainer,
} from './plan'

/** The output this browser will produce, or the fact that it cannot encode video. */
export interface VideoCapabilitySupported {
  supported: true
  videoCodec: VideoCodec
  container: VideoContainer
  /** The codec the container carries when audio must be re-encoded. */
  audioCodec: AudioCodec
  /** Whether that audio codec can actually be encoded here (else audio is dropped). */
  canEncodeAudio: boolean
}

export interface VideoCapabilityUnsupported {
  supported: false
}

export type VideoCapability = VideoCapabilitySupported | VideoCapabilityUnsupported

const PROBE_WIDTH = 1280
const PROBE_HEIGHT = 720
const PROBE_AVC_BITRATE = 1_494_000
const PROBE_HEVC_BITRATE = 897_000
const PROBE_VP9_BITRATE = 897_000
const PROBE_AV1_BITRATE = 598_000
const PROBE_AUDIO_CHANNELS = 2
const PROBE_AUDIO_SAMPLE_RATE = 48_000
const PROBE_AAC_BITRATE = 128_000
const PROBE_OPUS_BITRATE = 69_000

const VIDEO_PROBE_CONFIGS: Readonly<Record<VideoCodec, readonly VideoEncoderConfig[]>> = {
  avc: [
    {
      codec: 'avc1.64001f',
      width: PROBE_WIDTH,
      height: PROBE_HEIGHT,
      bitrateMode: 'quantizer',
      alpha: 'discard',
      avc: { format: 'avc' },
    },
    {
      codec: 'avc1.64001f',
      width: PROBE_WIDTH,
      height: PROBE_HEIGHT,
      bitrate: PROBE_AVC_BITRATE,
      bitrateMode: 'variable',
      alpha: 'discard',
      avc: { format: 'avc' },
    },
  ],
  hevc: [
    {
      codec: 'hev1.1.6.L93.B0',
      width: PROBE_WIDTH,
      height: PROBE_HEIGHT,
      bitrateMode: 'quantizer',
      alpha: 'discard',
    },
    {
      codec: 'hev1.1.6.L93.B0',
      width: PROBE_WIDTH,
      height: PROBE_HEIGHT,
      bitrate: PROBE_HEVC_BITRATE,
      bitrateMode: 'variable',
      alpha: 'discard',
    },
  ],
  vp9: [
    {
      codec: 'vp09.00.31.08',
      width: PROBE_WIDTH,
      height: PROBE_HEIGHT,
      bitrateMode: 'quantizer',
      alpha: 'discard',
    },
    {
      codec: 'vp09.00.31.08',
      width: PROBE_WIDTH,
      height: PROBE_HEIGHT,
      bitrate: PROBE_VP9_BITRATE,
      bitrateMode: 'variable',
      alpha: 'discard',
    },
  ],
  av1: [
    {
      codec: 'av01.0.05M.08',
      width: PROBE_WIDTH,
      height: PROBE_HEIGHT,
      bitrateMode: 'quantizer',
      alpha: 'discard',
    },
    {
      codec: 'av01.0.05M.08',
      width: PROBE_WIDTH,
      height: PROBE_HEIGHT,
      bitrate: PROBE_AV1_BITRATE,
      bitrateMode: 'variable',
      alpha: 'discard',
    },
  ],
  vp8: [],
  prores: [],
}

type ContainerAudioCodec = ReturnType<typeof audioCodecForContainer>

const AUDIO_PROBE_CONFIGS: Readonly<Record<ContainerAudioCodec, AudioEncoderConfig>> = {
  aac: {
    codec: 'mp4a.40.2',
    numberOfChannels: PROBE_AUDIO_CHANNELS,
    sampleRate: PROBE_AUDIO_SAMPLE_RATE,
    bitrate: PROBE_AAC_BITRATE,
  },
  opus: {
    codec: 'opus',
    numberOfChannels: PROBE_AUDIO_CHANNELS,
    sampleRate: PROBE_AUDIO_SAMPLE_RATE,
    bitrate: PROBE_OPUS_BITRATE,
  },
}

/** Whether this browser has the WebCodecs `VideoEncoder` at all (Firefox ≤ 129 and old Safari do not). */
export function hasVideoEncoder(): boolean {
  return typeof VideoEncoder !== 'undefined'
}

function isFirefoxBrowser(): boolean {
  return typeof navigator !== 'undefined' && /Firefox/iu.test(navigator.userAgent)
}

async function canEncodeVideoDirect(codec: VideoCodec): Promise<boolean> {
  const configs = VIDEO_PROBE_CONFIGS[codec]
  for (const config of configs) {
    try {
      const support = await VideoEncoder.isConfigSupported(config)
      if (support.supported === true) return true
    } catch (error) {
      if (!(error instanceof TypeError)) throw error
    }
  }
  return false
}

async function canEncodeAudioDirect(codec: ContainerAudioCodec): Promise<boolean> {
  if (typeof AudioEncoder === 'undefined') return false
  try {
    const support = await AudioEncoder.isConfigSupported(AUDIO_PROBE_CONFIGS[codec])
    return support.supported === true
  } catch (error) {
    if (error instanceof TypeError) return false
    throw error
  }
}

/** Detects the best encodable codec, its container, and whether its audio codec can be encoded. */
export async function detectVideoCapability(): Promise<VideoCapability> {
  if (!hasVideoEncoder()) {
    return { supported: false }
  }
  let canEncodeVideoCodec = canEncodeVideoDirect
  let canEncodeAudioCodec = canEncodeAudioDirect
  if (isFirefoxBrowser()) {
    const { canEncodeAudio, canEncodeVideo } = await import('mediabunny')
    canEncodeVideoCodec = (codec) => canEncodeVideo(codec)
    canEncodeAudioCodec = (codec) => canEncodeAudio(codec)
  }
  const videoCodec = await chooseVideoCodec(canEncodeVideoCodec)
  if (videoCodec === null) {
    return { supported: false }
  }
  const container = containerForCodec(videoCodec)
  const audioCodec = audioCodecForContainer(container)
  const canEncodeAudioTrack = await canEncodeAudioCodec(audioCodec)
  return {
    supported: true,
    videoCodec,
    container,
    audioCodec,
    canEncodeAudio: canEncodeAudioTrack,
  }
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
