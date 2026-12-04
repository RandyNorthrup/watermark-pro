/**
 * Project-wide named constants.
 *
 * This is the one module where literal values are allowed to appear without a
 * named binding (`@typescript-eslint/no-magic-numbers` is disabled for it in
 * eslint.config.mjs). Everything tunable lives here or in a typed config
 * object; nowhere else in `src/` should a bare number or string carry meaning.
 *
 * Shared between the browser client and the Worker: no DOM, no Workers
 * globals, no imports from either side.
 */

export const APP_NAME = 'Lumafoil'
/** Isolate this application's cookies from other Better Auth applications on localhost. */
export const AUTH_COOKIE_PREFIX = 'lumafoil'
/** Must match Better Auth's database OAuth-state lifetime; never bypass the signed cookie check. */
export const OAUTH_STATE_TTL_SECONDS = 600
/** A pending upload is transient; clients may replay after this interval. */
export const UPLOAD_RETRY_AFTER_SECONDS = 30
/** Canonical source repository; update only after a repository move has completed. */
export const APP_SOURCE_URL = 'https://github.com/RandyNorthrup/watermark-pro'
/** Public contact and provider notices used by the localized legal pages. */
export const LEGAL_LINKS = {
  support: 'mailto:support@lumafoil.com',
  security: `${APP_SOURCE_URL}/security/advisories/new`,
  turnstile: 'https://www.cloudflare.com/turnstile-privacy-policy/',
} as const
/** Bound invitation identifiers before database lookups and return-path construction. */
export const MAX_INVITATION_TOKEN_LENGTH = 200

/** Prefix under which every Worker-handled route lives. Mirrors `run_worker_first` in wrangler.jsonc. */
export const API_PREFIX = '/api'

export const HEALTH_PATH = `${API_PREFIX}/health`

/** Deployment environments the Worker accepts in `APP_ENV`. */
export const APP_ENVIRONMENTS = ['development', 'test', 'staging', 'production'] as const

/** Transactional email backends. `console` logs instead of sending and is refused in production. */
export const EMAIL_PROVIDERS = ['console', 'cloudflare'] as const

/** Minimum length of BETTER_AUTH_SECRET; 32 characters of a random string is the Better Auth recommendation. */
export const AUTH_SECRET_MIN_LENGTH = 32

/** Password policy enforced by Better Auth and mirrored in client-side validation. */
export const PASSWORD_MIN_LENGTH = 12
export const PASSWORD_MAX_LENGTH = 128

/** Session lifetime and refresh cadence, in seconds. */
export const SESSION_EXPIRES_IN_SECONDS = 60 * 60 * 24 * 7
export const SESSION_UPDATE_AGE_SECONDS = 60 * 60 * 24

/** Sensitive changes require credentials checked in this session within ten minutes. */
export const RECENT_AUTHENTICATION_WINDOW_MS = 10 * 60 * 1000
/** Better Auth's envelope has a separate uppercase namespace from custom API errors. */
export const AUTH_RECENT_AUTHENTICATION_REQUIRED = 'RECENT_AUTHENTICATION_REQUIRED'
/** Bound internal destinations retained across a new credential sign-in. */
export const MAX_AUTH_REDIRECT_LENGTH = 2048

/**
 * Account deletion refusals and the retryable failure, in Better Auth's
 * uppercase code namespace. Refusals change nothing; `pending` means nothing
 * was removed, or that saved content was already queued for removal but the
 * account itself remains (retrying finishes it).
 */
export const ACCOUNT_DELETION_ERROR = {
  siteOwner: 'ACCOUNT_DELETION_SITE_OWNER',
  personalWorkspaceShared: 'ACCOUNT_DELETION_PERSONAL_WORKSPACE_SHARED',
  soleOwner: 'ACCOUNT_DELETION_SOLE_OWNER',
  workspaceHasContent: 'ACCOUNT_DELETION_WORKSPACE_HAS_CONTENT',
  pending: 'ACCOUNT_DELETION_PENDING',
} as const
/**
 * Ban reasons that begin with this mark the temporary ban that quiets an
 * account (no new sign-ins, uploads or workspaces) while it is being deleted.
 * A moderator's ban never starts with it, so deletion can tell the two apart.
 */
export const ACCOUNT_DELETION_BAN_PREFIX = 'lumafoil-account-deletion:'
/**
 * How long the temporary deletion ban lasts. A deletion finishes in seconds;
 * if its request dies part-way, Better Auth lifts the expired ban at the next
 * sign-in, so the person can sign in again and retry without help.
 */
export const ACCOUNT_DELETION_BAN_MS = 15 * 60 * 1000
/**
 * Landing-page query flag set after a deletion. The Worker serves the app
 * shell rather than the static landing for it, so the page can confirm.
 */
export const ACCOUNT_DELETED_SEARCH_PARAM = 'accountDeleted'

/** Lifetime of email verification, password reset, and invitation tokens, in seconds. */
export const VERIFICATION_TOKEN_TTL_SECONDS = 60 * 60
export const INVITATION_TTL_SECONDS = 60 * 60 * 24 * 7

/**
 * Rate limiting. The Workers Rate Limiting bindings in wrangler.jsonc carry
 * the authoritative limits; these values describe them to Better Auth so its
 * Retry-After headers are accurate. Keep the two in sync.
 */
export const AUTH_RATE_LIMIT = { windowSeconds: 60, max: 10 } as const
export const API_RATE_LIMIT = { windowSeconds: 60, max: 120 } as const

/** Auth endpoints that get the strict limiter; everything else under /api/auth gets the general one. */
export const SENSITIVE_AUTH_PATHS = [
  '/sign-in/email',
  '/sign-up/email',
  '/request-password-reset',
  '/sign-in/social',
  '/reset-password',
  '/send-verification-email',
  '/verify-email',
  '/change-password',
  '/two-factor/enable',
  '/two-factor/disable',
  '/two-factor/get-totp-uri',
  '/two-factor/generate-backup-codes',
  '/two-factor/verify-totp',
  '/two-factor/verify-backup-code',
  '/passkey/generate-authenticate-options',
  '/passkey/verify-authentication',
] as const

/** Editor-sized derivative of the licensed coast photograph used on the landing page. */
export const SAMPLE_SCENE_PATH = '/sample-scene-v2.jpg'

/** The sample scene's pixel size, declared on every `<img>` that shows it. */
export const SAMPLE_PHOTO_WIDTH = 960
export const SAMPLE_PHOTO_HEIGHT = 640

/**
 * App routes whose first paint is the sample scene, keyed by their file under
 * `src/client/routes/app/` (without `.tsx`). The build marks them in the HTML
 * route map, whose inline controller requests the scene alongside the route's
 * code and paints it inside the static skeleton, so the page's largest paint
 * does not wait for the application bundle to download, run and render.
 */
export const SAMPLE_SCENE_ROUTES: readonly string[] = ['editor', 'library/new']

export const MIN_CANVAS_ZOOM_PERCENT = 1
export const MAX_CANVAS_ZOOM_PERCENT = 400
export const CANVAS_ZOOM_STEP_PERCENT = 5
export const DEFAULT_CANVAS_ZOOM_PERCENT = 100
export const CANVAS_FIT_PADDING_PX = 24
export const MIN_CANVAS_GRID_SPACING_PX = 8
export const MAX_CANVAS_GRID_SPACING_PX = 256
export const CANVAS_GRID_SPACING_STEP_PX = 8
export const DEFAULT_CANVAS_GRID_SPACING_PX = 64

/** Standard sepia colour matrix, row-major 3×3 (R, G, B output rows). */
export const SEPIA_MATRIX = [
  [0.393, 0.769, 0.189],
  [0.349, 0.686, 0.168],
  [0.272, 0.534, 0.131],
] as const

/** Library limits. */
export const MAX_PRESET_NAME_LENGTH = 60
export const BYTES_PER_MEGABYTE = 1024 * 1024
export const MAX_LOGO_BYTES = 5 * BYTES_PER_MEGABYTE
export const MAX_LOGOS_PER_ORGANIZATION = 50

/** Stored photos (M6): per-file, per-organization and page limits. */
export const MAX_PHOTO_BYTES = 40 * BYTES_PER_MEGABYTE
export const MAX_THUMBNAIL_BYTES = 1 * BYTES_PER_MEGABYTE
export const MAX_PHOTOS_PER_ORGANIZATION = 10_000
export const MAX_STORAGE_BYTES_PER_ORGANIZATION = 2 * 1024 * BYTES_PER_MEGABYTE
export const MAX_PHOTO_SIDE = 8192
export const PHOTO_CONTENT_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const
/** Preserve rendered pixels by default; lossy formats require an explicit export choice. */
export const IMAGE_EXPORT_DEFAULTS = { format: 'image/png', quality: 1 } as const
export const PHOTO_PAGE_SIZE = 60
export const MAX_BULK_DELETE = 200
export const MAX_PHOTO_NAME_LENGTH = 200
export const MAX_CURSOR_LENGTH = 100

/** Share links (M7). */
export const MAX_SHARE_PHOTOS = 200
export const SHARE_PATH_PREFIX = '/share/'
/** Expiry choices offered when creating a link, in days. */
export const SHARE_EXPIRY_DAYS = [1, 7, 30] as const
export const MILLISECONDS_PER_SECOND = 1000
export const LOGO_CONTENT_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const

/** Font weights the watermark designer offers; variable fonts cover the range. */
export const FONT_WEIGHTS = [300, 400, 500, 600, 700, 800] as const

/** Radix for hex encoding of hash digests. */
export const HEX_RADIX = 16

/** Upper bound on audit log rows returned by one request. */
export const AUDIT_PAGE_SIZE = 50
/** Organizations shown to a platform admin, newest first. */
export const ADMIN_ORGANIZATION_PAGE_SIZE = 200

/** M19 observability. Client error reports are bounded and low-PII. */
export const CLIENT_ERROR_MAX_BODY_BYTES = 2048
export const CLIENT_ERROR_MAX_MESSAGE_LENGTH = 1000
export const CLIENT_ERROR_MAX_SOURCE_LENGTH = 500
export const CLIENT_ERROR_MAX_ROUTE_LENGTH = 200

/** How long client-error and health-check rows are kept before an insert prunes them. */
export const OBSERVABILITY_RETENTION_DAYS = 7
export const SECONDS_PER_DAY = 86_400
/** The retention window in milliseconds; an insert prunes rows older than this. */
export const OBSERVABILITY_RETENTION_MS =
  OBSERVABILITY_RETENTION_DAYS * SECONDS_PER_DAY * MILLISECONDS_PER_SECOND
/** Rows shown on the admin observability tabs, newest first. */
export const CLIENT_ERROR_PAGE_SIZE = 100
export const HEALTH_CHECK_PAGE_SIZE = 288

/**
 * Health alert email (docs/operations/slos.md). The cron runs every five
 * minutes, so three failures in a row is about fifteen minutes of a database
 * the Worker cannot read: long enough to skip one-off blips, short enough to
 * act on. One alert per outage, and never more than one per interval, so a
 * flapping database cannot fill the owner's inbox.
 */
export const HEALTH_ALERT_FAILURE_THRESHOLD = 3
export const HEALTH_ALERT_MIN_INTERVAL_HOURS = 6
const SECONDS_PER_HOUR = 3600
export const HEALTH_ALERT_MIN_INTERVAL_MS =
  HEALTH_ALERT_MIN_INTERVAL_HOURS * SECONDS_PER_HOUR * MILLISECONDS_PER_SECOND
/**
 * R2 key of the alert's own state. It lives in R2, not D1, because the alert
 * exists for the case where D1 cannot be read or written. Operational state,
 * not user content: deleting it only resets the failure count.
 */
export const HEALTH_ALERT_STATE_KEY = 'ops/health-alert-state.json'
/** Where the alert email sends the owner: the admin console's health tab. */
export const HEALTH_ALERT_CONSOLE_PATH = '/app/admin?section=health'

/** Ring buffer size for the console email provider's captured messages (dev/test only). */
export const DEV_MAILBOX_CAPACITY = 20

/** HTTP status codes used by the API. Named so handlers never carry bare numbers. */
export const HTTP_STATUS = {
  ok: 200,
  created: 201,
  noContent: 204,
  found: 302,
  badRequest: 400,
  unauthorized: 401,
  forbidden: 403,
  notFound: 404,
  conflict: 409,
  payloadTooLarge: 413,
  unsupportedMediaType: 415,
  tooManyRequests: 429,
  internalServerError: 500,
  serviceUnavailable: 503,
  methodNotAllowed: 405,
} as const

/** Machine-readable error codes returned in API error bodies. */
export const API_ERROR_CODE = {
  notFound: 'not_found',
  internalError: 'internal_error',
  invalidConfiguration: 'invalid_configuration',
  unauthenticated: 'unauthenticated',
  forbidden: 'forbidden',
  validation: 'validation_failed',
  rateLimited: 'rate_limited',
  conflict: 'conflict',
  payloadTooLarge: 'payload_too_large',
  unsupportedMedia: 'unsupported_media_type',
  quotaExceeded: 'quota_exceeded',
  invitationQuotaExceeded: 'invitation_quota_exceeded',
  recentAuthenticationRequired: 'recent_authentication_required',
  unsupportedUrl: 'unsupported_url',
} as const

/** One year in seconds; the HSTS max-age recommended by hstspreload.org. */
export const HSTS_MAX_AGE_SECONDS = 31_536_000

/** Standard camera shutter denominators; a raw exposure time snaps to the nearest for the `{shutter}` token. */
export const COMMON_SHUTTER_DENOMINATORS = [
  1, 2, 4, 8, 15, 30, 60, 125, 250, 500, 1000, 2000, 4000, 8000,
] as const

/** Preset file import/export (M15): a portable `.wmp.json` bundle of presets and their logos. */
export const PRESET_FILE_FORMAT = 'watermark-pro/presets'
export const PRESET_FILE_VERSION = 1
export const MAX_PRESET_FILE_PRESETS = 100
export const MAX_PRESET_FILE_BYTES = 40 * BYTES_PER_MEGABYTE

/** Logo prepare tools (M15): background removal tolerance and the alpha level a trim treats as empty. */
export const DEFAULT_BACKGROUND_TOLERANCE = 24
export const MAX_BACKGROUND_TOLERANCE = 60
export const ALPHA_TRIM_THRESHOLD = 8

/**
 * Invisible (steganographic) mark (M15). PNG-only, lossless: the payload is
 * `WMP1` + length + UTF-8 message + CRC-32, written to the blue-channel LSB of
 * pixels visited along a seeded walk (stride = the first of these primes that
 * is coprime to the pixel count; start from `mulberry32(SEED ^ length)`).
 */
export const INVISIBLE_MAGIC = 'WMP1'
export const MAX_INVISIBLE_MESSAGE_LENGTH = 64
export const INVISIBLE_MARK_SEED = 2_654_435_769
export const INVISIBLE_STRIDE_PRIMES = [7919, 104_729, 1_299_709, 15_485_863] as const

/**
 * Import from a URL (M16): the Worker fetches the photo server-side under an
 * SSRF policy. A dedicated rate limit, a short timeout, and a small redirect
 * cap (each hop re-checked) bound the request; the size cap is `MAX_PHOTO_BYTES`.
 */
export const IMPORT_RATE_LIMIT = { windowSeconds: 60, max: 10 } as const
export const IMPORT_TIMEOUT_MS = 15_000
export const IMPORT_MAX_REDIRECTS = 3

/** Camera capture (M16): the OS camera app, launched by the file input's `capture` attribute. */
export const CAMERA_ACCEPT = 'image/*'

/**
 * Web Share Target (M16, Android): the service worker stashes shared files in
 * IndexedDB for the bulk page to pick up, discarding anything older than the TTL.
 */
export const SHARED_FILES_DB = 'watermark-pro-shared'
export const SHARED_FILES_STORE = 'pending'
export const SHARED_FILES_TTL_MS = 10 * 60 * MILLISECONDS_PER_SECOND

/**
 * Cloud import pickers (M16). Each provider loads its vendor SDK from these
 * exact origins on demand and is offered only when its keys (see
 * src/worker/env.ts, surfaced through GET /api/config) are configured. The
 * origins are also the CSP allowances in public/_headers, so the two must move
 * together. Google requests the narrow per-file `drive.file` scope (which also
 * covers writing back the files the app creates) and reads/writes through the
 * Drive media and upload endpoints. All providers use durable confidential
 * server grants; Dropbox uses its content API and OneDrive uses Microsoft Graph
 * with `Files.ReadWrite`. Access and refresh credentials are encrypted at rest.
 */
export const GOOGLE_API_SCRIPT_URL = 'https://apis.google.com/js/api.js'
export const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
export const GOOGLE_DRIVE_FILES_ENDPOINT = 'https://www.googleapis.com/drive/v3/files'
/** Multipart upload endpoint for creating a Drive file (M16 save-to-cloud). */
export const GOOGLE_DRIVE_UPLOAD_ENDPOINT = 'https://www.googleapis.com/upload/drive/v3/files'
/** Space-separated Dropbox scopes for the save flow (write, plus read for parity). */
export const DROPBOX_WRITE_SCOPES =
  'files.content.write files.content.read files.metadata.read sharing.read sharing.write'
/** `Files.ReadWrite` covers both the OneDrive browse (read) and save (write) flows. */
export const MICROSOFT_GRAPH_SCOPE = 'Files.ReadWrite'
export const MICROSOFT_GRAPH_ROOT = 'https://graph.microsoft.com/v1.0'
/** Folder each provider saves watermarked photos into (created if missing). */
export const CLOUD_SAVE_FOLDER = 'Lumafoil'

/**
 * Video watermarking (M17). Everything runs in the browser through WebCodecs and
 * mediabunny; a file larger than any limit is refused before it is decoded.
 */
export const MAX_VIDEO_BYTES = 2 * 1024 * BYTES_PER_MEGABYTE
export const MAX_VIDEO_SECONDS = 600
export const MAX_VIDEO_SIDE = 3840
/**
 * Camera RAW files the editor and Bulk accept. They are decoded on the device
 * (FlashRaw, WASM, in a worker) and handed on as a JPEG: the camera's own
 * embedded preview when it is full size, otherwise a decode of the sensor data.
 * Browsers report no reliable MIME type for RAW, so admission goes by extension
 * and the decoder validates the bytes.
 */
export const RAW_EXTENSIONS = [
  '3fr',
  'arw',
  'cr2',
  'cr3',
  'crw',
  'dcr',
  'dng',
  'erf',
  'fff',
  'iiq',
  'kdc',
  'mef',
  'mos',
  'mrw',
  'nef',
  'nrw',
  'orf',
  'pef',
  'raf',
  'rw2',
  'sr2',
  'srf',
  'srw',
  'x3f',
] as const
export const RAW_CONVERSION = {
  /** The embedded preview is used when it covers this share of the image on both sides. */
  previewMinCoverage: 0.9,
  /** Quality of the JPEG a decoded RAW frame is handed on as. */
  decodedJpegQuality: 0.95,
  /** Touch devices decode frames above this many pixels at half size to stay within memory. */
  touchFullDecodeMaxPixels: 24_000_000,
} as const
/**
 * HEIC/HEIF photos (iPhone and many Android cameras). The editor and Bulk
 * receive them as a JPEG made on the device: by the browser's own decoder
 * where it has one (Safari), otherwise by libheif (WASM, in a worker).
 */
export const HEIC_EXTENSIONS = ['heic', 'heif'] as const
export const HEIC_MIME_TYPES = ['image/heic', 'image/heif'] as const
/** Quality of the JPEG a decoded HEIC photo is handed on as. */
export const HEIC_JPEG_QUALITY = 0.95
/**
 * How much of a JPEG is read for its metadata. Its Exif and XMP segments
 * (64 KB each) must precede the image data, so a large photo is never loaded
 * whole just to read its camera fields. Other formats may store metadata
 * after the image data and are read whole. One megabyte, written out because
 * knip reports an alias of another constant as a duplicate export.
 */
export const METADATA_HEAD_BYTES = 1024 * 1024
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
/**
 * Longest side of the image the editor previews draw on. Photos, PDF pages and
 * designer samples are reduced to it before marks are drawn; exports always use
 * full resolution.
 */
export const PREVIEW_MAX_SIDE = 1280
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

/**
 * PDF watermarking (M17). pdf-lib parses and writes each document in the browser;
 * the chosen layers are rasterised once per distinct page size and drawn on every
 * page. Encrypted documents are refused.
 */
export const MAX_PDF_BYTES = 50 * BYTES_PER_MEGABYTE
export const MAX_PDF_PAGES = 200
/** Resolution the marks are rasterised at before being drawn onto the page. */
export const PDF_RASTER_DPI = 150
/** Points per inch in the PDF coordinate system (a PDF user unit is 1/72 inch). */
export const PDF_POINTS_PER_INCH = 72
/** Written into the output PDF's Info dictionary. */
export const PDF_PRODUCER = 'Lumafoil'

/** Bounds shared by bootstrap URL parsing and account/form validation. */
export const EMAIL_MAX_LENGTH = 254
export const MAX_AUTH_ERROR_LENGTH = 200
export const MAX_ACCOUNT_ID_LENGTH = 128

/** Bounded SVG goo and radial geometry adapted from Lucas Bebber's MIT-licensed menu. */
export const GOOEY_NAVIGATION = {
  radiusPixels: 148,
  arcRadians: (Math.PI * 5) / 6,
  initialMilliseconds: 240,
  staggerMilliseconds: 55,
  sideOffsetPixels: -24,
  collisionPaddingPixels: 16,
} as const

/** Longest name a person can give a passkey in Account settings. */
export const PASSKEY_NAME_MAX_LENGTH = 64

/** File name start of the personal data export, followed by the date (YYYY-MM-DD). */
export const ACCOUNT_EXPORT_FILE_PREFIX = 'lumafoil-account-data'

/** Characters in an ISO 8601 calendar date (YYYY-MM-DD), the start of `toISOString()`. */
export const ISO_DATE_LENGTH = 10
