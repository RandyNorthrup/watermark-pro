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

/**
 * Session lifetime and refresh cadence, in seconds. A session left unused for
 * `SESSION_EXPIRES_IN_SECONDS` ends; use pushes the end forward at most once
 * per `SESSION_UPDATE_AGE_SECONDS`.
 */
export const SESSION_EXPIRES_IN_SECONDS = 60 * 60 * 24 * 7
export const SESSION_UPDATE_AGE_SECONDS = 60 * 60 * 24
/**
 * Absolute session lifetime, in seconds, counted from sign-in: however often a
 * session is used, it ends 30 days after it was created and the person signs
 * in again. 30 days is the longest reauthentication interval NIST SP 800-63B
 * allows at AAL1 (§4.1.3), which is the level a password-only account reaches;
 * it bounds how long a stolen session cookie stays useful without turning the
 * weekly idle limit into a weekly sign-in for people who use the app daily.
 * Better Auth 1.7 has no setting for this (`expiresIn` slides with use), so
 * `src/worker/auth/session-lifetime.ts` caps every renewal (PLAN.md §4 Q26).
 */
export const SESSION_ABSOLUTE_LIFETIME_SECONDS = 60 * 60 * 24 * 30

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

/** `id` of the `<template>` in the built `index.html` that holds the route and tool module map. */
export const ROUTE_PRELOAD_MAP_ID = 'app-route-preloads'

/**
 * The page tools that load after their page has painted
 * (`src/client/components/tool-modules.ts`), keyed by name, with the source
 * module each one starts from. The build lists every module file a tool needs
 * in the route map, so the client can request them a few per task instead of
 * the 60-odd `modulepreload` hints a lazy import otherwise appends in one task
 * (production-readiness §1a).
 */
export const TOOL_MODULE_SOURCES = {
  editor: 'src/client/components/editor/editor.tsx',
  documents: 'src/client/components/documents/documents-tool.tsx',
  video: 'src/client/components/video/video-tool.tsx',
  bulk: 'src/client/components/bulk/bulk-tool.tsx',
  designer: 'src/client/components/designer/watermark-designer.tsx',
} as const

/** A page tool named in {@link TOOL_MODULE_SOURCES}. */
export type ToolModule = keyof typeof TOOL_MODULE_SOURCES

/**
 * `modulepreload` hints appended per main-thread task. Each costs about half a
 * millisecond of main-thread time on a CI runner (request setup and DOM
 * insertion); eight keep a task well under the 50 ms a phone may block for.
 */
export const MODULE_HINTS_PER_TASK = 8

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
/** Logo limits remain independently tunable; 8,192 matches the approved stored-raster policy. */
export const MAX_LOGO_SIDE = 8192
export const THUMBNAIL_MAX_SIDE = 400
/** Geometric header probes avoid copying an entire large pixel payload just to read dimensions. */
export const IMAGE_HEADER_POLICY = { initialBytes: 64, growthFactor: 2 } as const
/** EXIF orientations that exchange the displayed axes; orientation changes never alter the side cap. */
export const EXIF_SWAPPED_ORIENTATIONS: readonly number[] = [5, 6, 7, 8]
/** Largest defined EXIF orientation value; missing orientation is upright. */
export const MAX_EXIF_ORIENTATION = 8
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
  /** The workspace requires two-step sign-in or a passkey and the member has neither. */
  strongSignInRequired: 'strong_sign_in_required',
  /** Turning the workspace sign-in policy on needs the person doing it to meet it first. */
  strongSignInSetupRequired: 'strong_sign_in_setup_required',
  /** Paid Pro or Team workspace plan is required for this API or agent capability. */
  planRequired: 'plan_required',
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
 * A page reloads at most once in this window after a lazily loaded module fails
 * to download (`chunk-recovery.ts`); a second failure that soon shows the error,
 * since another reload would only repeat it.
 */
export const CHUNK_RELOAD_GUARD_MS = 60 * MILLISECONDS_PER_SECOND

/**
 * How much of a JPEG is read for its metadata. Its Exif and XMP segments
 * (64 KB each) must precede the image data, so a large photo is never loaded
 * whole just to read its camera fields. Other formats may store metadata
 * after the image data and are read whole. One megabyte, written out because
 * knip reports an alias of another constant as a duplicate export.
 */
export const METADATA_HEAD_BYTES = 1024 * 1024
/**
 * Longest side of the image the editor previews draw on. Photos, PDF pages and
 * designer samples are reduced to it before marks are drawn; exports always use
 * full resolution.
 */
export const PREVIEW_MAX_SIDE = 1280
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

/** Longest person-chosen name (display or workspace name) placed in an email. */
export const EMAIL_DISPLAY_NAME_MAX_LENGTH = 80

/** Better Auth endpoints switched off: none of them is used, and they return provider tokens. */
export const DISABLED_AUTH_PATHS = ['/get-access-token', '/refresh-token']
