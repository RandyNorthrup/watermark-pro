/** Video watermarking limits and encoder choices (M17), loaded with the video tools only. */
import { BYTES_PER_MEGABYTE, MILLISECONDS_PER_SECOND } from '../constants'

/**
 * Video watermarking (M17). Everything runs in the browser through WebCodecs and
 * mediabunny; a file larger than any limit is refused before it is decoded.
 */
export const MAX_VIDEO_BYTES = 2 * 1024 * BYTES_PER_MEGABYTE
export const MAX_VIDEO_SECONDS = 600
export const MAX_VIDEO_SIDE = 3840
/**
 * Video export time-left estimate: shown only once the pace is meaningful
 * (enough of the video done and enough time elapsed), rounded up to whole
 * minutes or to steps of a few seconds so it does not flicker.
 */
export const VIDEO_ETA = {
  minFraction: 0.03,
  minElapsedMs: 2 * MILLISECONDS_PER_SECOND,
  secondsStep: 5,
  secondsPerMinute: 60,
} as const
/** Display-only mark raster; encoded video always uses the selected original/output resolution. */
export const VIDEO_PREVIEW_MAX_SIDE = 1440
/** Browser-local editing and streaming composition bounds; source limits still apply. */
export const VIDEO_PROJECT_LIMITS = {
  timeEpsilon: Number.EPSILON * MAX_VIDEO_SECONDS,
  assets: 32,
  clips: 64,
  videoTracks: 2,
  audioTracks: 4,
  framesPerSecond: 30,
  sampleRate: 48_000,
  channels: 2,
  audioChunkFrames: 2048,
  timeStep: 0.01,
  previewUpdateMilliseconds: 50,
  millisecondsPerSecond: 1000,
  defaultWidth: 1920,
  defaultHeight: 1080,
  identityCharacters: 128,
  nameCharacters: 120,
  rulerDivisions: 5,
  maximumZoom: 8,
  minimumScale: 0.1,
  maximumScale: 2,
} as const
/**
 * Encoder codec preference, best first (docs/plans/m17 "Codec choice"): H.264 in
 * MP4, then HEVC in MP4 (Safari), then VP9 and AV1 in WebM. The first the running
 * browser can encode wins; the container follows the codec (see CODEC_CONTAINER).
 * These are mediabunny codec ids, kept as strings so this shared module pulls in
 * no browser-only dependency.
 */
export const VIDEO_CODEC_PREFERENCE = ['avc', 'hevc', 'vp9', 'av1'] as const
/** WebKit quality lookahead stalls the bounded encoder queue; exports verify every emitted frame. */
export const VIDEO_ENCODER_LATENCY_MODE = 'realtime'
/** Audio encoder preference: AAC for MP4, Opus for WebM. */
export const AUDIO_CODEC_PREFERENCE = ['aac', 'opus'] as const
/** Which container each video codec is muxed into. */
export const CODEC_CONTAINER = { avc: 'mp4', hevc: 'mp4', vp9: 'webm', av1: 'webm' } as const
/**
 * Target video bitrate for a 1080p frame, in bits per second; the transcoder
 * scales these by the actual pixel count so smaller frames get proportionally
 * fewer bits. Low/Standard/High are the user-facing "Quality" choices.
 */
export const VIDEO_BITRATE_LADDER = {
  low: 2_000_000,
  standard: 6_000_000,
  high: 12_000_000,
} as const
/** Reference frame area the ladder is quoted at (1920×1080). */
export const VIDEO_BITRATE_REFERENCE_PIXELS = 1920 * 1080
/** Heights offered by the "Fit" resolution options; "Original" keeps the source. */
export const VIDEO_FIT_HEIGHTS = { '1080p': 1080, '720p': 720 } as const
/** Bitrate for re-encoded audio when it cannot be copied through, in bits per second. */
export const AUDIO_REENCODE_BITRATE = 128_000
/** Synthetic AAC self-test bounds; two different chirps identify delay without inspecting user media. */
export const AAC_TIMING_POLICY = {
  calibrationFrames: 16_384,
  calibrationPaddingFrames: 4096,
  calibrationBytes: 65_536,
  maximumDelayFrames: 8192,
  packetFrames: 1024,
  markerFrames: 2048,
  markers: [
    { start: 4096, frequency: 1000 },
    { start: 10_240, frequency: 9000 },
  ],
  sweepHertz: 6000,
  amplitude: 0.5,
  measuredOffset: 512,
  measuredFrames: 1024,
  minimumCorrelation: 0.9,
  minimumPeakGap: 0.02,
  leadFrames: 4096,
  tailFrames: 4096,
} as const
