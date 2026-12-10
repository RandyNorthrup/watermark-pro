# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/). Entries record what happened, not
what was planned; superseded entries stay.

## [Unreleased]

### Shard Lighthouse UI release audits into 6 balanced runners per form factor — 2026-12-10

- **Faster, lower-overhead UI release audit matrix (`.github/workflows/audit-ui.yml`, `scripts/ci-policy.test.mjs`):**
  Distributes all 37 `AUDIT_SURFACES` round-robin across 6 desktop and 6 mobile
  Lighthouse shards (16 total audit jobs including the 4 screenshot profiles
  instead of 78 separate VMs) and uses shallow checkout on audit runners.
  Preserves 100% of surfaces, 5 cold-Chrome traces per surface, mobile CPU
  calibration, all 4 screenshot/axe/reflow profiles, and every budget while
  eliminating 62 redundant VM boot/setup/fixture cycles per Deploy.

### Reserve desktop row height on Recent Work to eliminate Gallery CLS without reintroducing inner scrollbars — 2026-12-10

- **Zero-CLS non-scrolling Recent Work container (`src/client/components/recent-work/recent-work.tsx`):**
  Reserves `min-h-40 sm:min-h-[22rem]` on `recent-results` (with no
  `overflow-y-auto` inner scrollbox so multi-row lists still expand naturally
  with the page), reducing `desktop-gallery` CLS from `0.0705` to `0.0002`
  (100/100/100 across all 12 gallery, library, recent-view, editor, and
  designer desktop Lighthouse surfaces, plus full `desktop` and `phone`
  screenshot/axe/reflow audits).

### Restore collapsible full desktop sidebar, unify theme styling, fix inner scrollbars, and rename navigation to Watermark Library & Gallery — 2026-12-09

- **Full collapsible desktop sidebar & space-saving tablet/mobile drawer (`src/client/components/app-shell.tsx`, `src/client/components/shell-triggers.tsx`, `src/shared/constants.ts`, `src/client/styles/app.css`):**
  Restores the full persistent glass desktop sidebar (`>= 1024px`), expanded by
  default with an explicit `Collapse sidebar` / `Expand sidebar` toggle
  persisted in `localStorage` (`lumafoil.sidebar-collapsed`), brand mark,
  account identity card on settings/admin routes, workspace switcher, primary
  navigation, and bottom offline sync panel. Tablet and phone viewports
  (`< 1024px`) keep navigation collapsed behind the themed slide-out drawer
  (plus the phone bottom tab bar) to conserve canvas space. Removes the
  off-theme floating gooey menu, its CSS, and `docs/licenses/gooey-menu.txt`.
- **Remove theme color overrides (`src/client/styles/app.css`):**
  Removes `.video-studio`'s cool blue-grey palette overrides and hardcoded clip
  colors so Video Studio inherits Lumafoil's warm-rose/charcoal glass theme
  tokens cleanly in both light and dark modes (keeping `#000` only behind
  active video frames).
- **Eliminate unwanted inner scrollbars (`src/client/components/recent-work/recent-work.tsx`, `src/client/components/editor/editor.tsx`, `src/client/components/editor/media-tools.tsx`, `src/client/components/designer/shape-panel.tsx`, `src/client/components/video/video-timeline.tsx`, `src/client/components/video/project-media-pool.tsx`, `src/client/styles/app.css`):**
  Removes fixed-height inner scrollboxes from Recent Work, Image/Documents
  right-hand toolboxes, inline Shape picker, Video keyframe list, and stacked
  mobile/tablet Video Studio panels so workspace sections expand naturally with
  page scroll.
- **Unify page widths, headers, and grid proportions across all `/app/*` routes (`src/client/routes/app/*.tsx`, `src/client/components/workspace-access.tsx`, `src/client/components/audit-page.tsx`, `src/client/components/bulk/bulk-tool.tsx`):**
  Constrains management/settings/admin pages (`Overview`, `Account`, `Invitations`,
  `Members`, `API & Agents`, `Audit`, `Admin`, `Verify`) to `max-w-5xl` and
  media/workbench pages (`Images`, `Documents`, `Videos`, `Bulk`, `Watermark Library`,
  `Gallery`, `Designer`) to `max-w-[96rem]` with uniform `gap-6` vertical
  rhythm, matching `text-3xl font-semibold tracking-tight` page headers
  (including `Videos`), balanced 2-column Account top cards (`items-start`),
  `items-start` on the Bulk workbench so settings don't stretch vertically, and
  3-column desktop preset cards (`xl:grid-cols-3`) in Watermark Library.
- **Rename navigation destinations across all 12 locales (`src/client/locales/*/common.json`, tests, scripts):**
  Renames `Saved Watermarks` -> `Watermark Library` and `Watermarked Images` ->
  `Gallery` (`Save to Gallery`) consistently across all 12 locales, unit tests,
  Playwright E2E tests, and screenshot scripts.

### Pro/Team Public REST API (`/api/v1/*`), Workspace API & Agents UI, and `@lumafoil/mcp` — 2026-12-09

- **Scoped Workspace API tokens & `/api/v1/*` REST API (`migrations/0029_api_tokens.sql`, `src/worker/routes/api-tokens.ts`, `src/worker/routes/v1.ts`, `src/worker/routes/openapi.ts`):**
  - Tokens use `lf_live_<keyId>_<secret>` / `lf_test_<keyId>_<secret>` prefixes
    with Gitleaks detection (`.gitleaks.toml`), HKDF-SHA-256 key derivation via
    `deriveHmacKey` (`API_TOKEN_SECRET` + `API_TOKEN_PREVIOUS_SECRET` rotation
    ring), constant-time verification, required expiry (`7`/`30`/`90`/`365`
    days, defaulting to `90`), and 15 granular scopes.
  - Every `/api/v1/*` call enforces Bearer-only isolation, blocks cross-site
    browser origins, evaluates the 4-way live intersection (active Pro/Team
    plan, live membership + RBAC ceiling, token scope + expiry/revocation, and
    owner-only release switch `API_ACCESS_ENABLED=false`, which allows
    site-owner hand-testing while keeping outside workspaces closed), reuses
    `readImageUpload`, `shareTokenSecrets`, locked brand preset enforcement
    (`PATCH /api/v1/presets/:id/lock`), and atomic preset capacity, and stamps
    every mutation in `audit_log` with `via: 'api_token'`.
  - Serves a schema-generated OpenAPI 3.1 document at `GET /api/v1/openapi.json`.
- **Workspace "API & Agents" UI (`/app/api-access`, all 12 locales):**
  - Owners/admins/editors create scoped tokens with one-time secret reveal,
    inspect active/revoked/expired tokens, revoke tokens immediately, and copy
    ready-to-use MCP configuration snippets for Claude Desktop, Cursor,
    Antigravity, Claude Code, and Codex CLI (`src/client/lib/mcp-snippets.ts`).
  - Verified with unit tests, Playwright + axe (`e2e/api-access.spec.ts` on
    desktop and iPhone, 0 violations), and `/app/*` shell gzip within budget.
- **Installable local stdio MCP server (`packages/lumafoil-mcp/`, `@modelcontextprotocol/sdk@1.32.2`):**
  - Exposes 18 annotated tools, 6 `lumafoil://` resources, and 2 workflow
    prompts over `StdioServerTransport` with strict stdout JSON-RPC hygiene.
  - Performs photo (`sharp` + SVG) and PDF (`pdf-lib`) watermarking strictly
    on-device inside `--allowed-dir` (`fs.realpath()` sandbox), upholding the
    zero-original-upload privacy guarantee.

### Record 89/89 green M19 Deploy (`48403962167`), clear UI-audit exception, and refresh certification docs — 2026-12-09

- **Clear `UI_AUDIT_EXCEPTION_UNTIL` and record 89/89 green production Deploy (`STATUS.md`, `PLAN.md`, `docs/bundle/m19.md`):**
  Deploy `48403962167` on `100db10` passed all 9/9 CI gates, 36/36 desktop
  Lighthouse audits, 36/36 calibrated mobile Lighthouse audits, 4/4 screenshot
  profiles (`en`/`ar`, light/dark), and `Migrate and deploy` live to
  `https://lumafoil.com`. Deleted the temporary `UI_AUDIT_EXCEPTION_UNTIL`
  repository variable, regenerated `docs/bundle/m19.md` (`/app/*` shell
  `139.2 kB` gzip / `121.8 kB` brotli), and ticked only the M19 checklist item
  backed by full evidence while leaving physical-device, two-deploy offline,
  red-drill, and release-tag items open until executed.
- **Reconcile privacy inventory with shipped production code (`docs/legal/privacy-inventory.md`):**
  Updated the inventory header for production deployment (`100db10`) and
  recorded that `cleanupExpiredSessions` is now wired into the scheduled cron
  in `src/worker/index.ts`.

### Eliminate PR #132 layout shifts and drop unused staged imports from tool loaders — 2026-12-09

- **Keep library folder browser and preset list inside one `<Suspense>` boundary (`src/client/routes/app/library/index.tsx`):**
  Wrapping only `<FolderBrowser>` in `<Suspense fallback={null}>` allowed
  `<PresetList>` to mount first and then shift downward (`CLS 0.035–0.041`)
  when the lazy `folder-browser` chunk arrived. Wrapping both inside the same
  `<Suspense>` prevents `<PresetList>` from painting before `<FolderBrowser>`.
- **Eliminate designer and documents layout shifts (`src/client/components/designer/watermark-designer.tsx`):**
  Renders `FontPicker` and `TextEffects` synchronously in the active text tab
  (avoiding post-paint shifts above the Save/Reset footer on `/app/documents`
  and `/app/library/*`) and gives the lazy standalone `FolderPicker` an
  exact-height placeholder matching its label + `h-10` control.
- **Stop staging unused lazy catalogues in `tool-modules.ts` (`src/client/components/tool-modules.ts`):**
  Removes `symbols/catalogue`, `stickers/catalogue`, and `folders/folder-picker`
  from shared `DESIGNER_STAGES` (keeping `folders/folder-picker` staged only on
  `bulkTool` and `watermarkDesigner` where it mounts immediately), keeping
  three unused chunks off the initial load of `/app/editor`, `/app/documents`,
  and `/app/video`.

### Fix race in `request-ledger.browser.test.mjs` — 2026-12-09

- **Synchronize worker request registration and normal worker lifecycle before termination (`scripts/request-ledger.browser.test.mjs`):**
  In `chromium: abandoned and normally closed workers never excuse a later load of the same script`,
  `startWorker` only waited for the local HTTP server to receive the request,
  so under CI load `openCount(ledger, 0)` could return before Playwright
  delivered `page.on('request')`, causing `terminateWorker('loaded')` to kill
  the worker before Playwright surfaced it and leaving two abandoned loads
  instead of one (observed twice in Deploy `48368509626`). The test now waits
  for each worker load to appear in `openCount(ledger, 1)` and for the loaded
  worker's `worker` and `close` events before starting the abandoned worker.

### Fix production Turnstile Siteverify in `workerd` and harden CI apt/browser setup — 2026-12-09

- **Use `redirect: 'manual'` for Turnstile Siteverify in Cloudflare Workers (`src/worker/auth/human-verification.ts`, `src/worker/auth/human-verification.test.ts`, `src/worker/human-verification.workers.test.ts`):**
  Cloudflare's `workerd` runtime rejects `redirect: 'error'` before sending the
  request, causing every production auth request (`/sign-in/email`,
  `/sign-up/email`, `/sign-in/social`, `/request-password-reset`,
  `/send-verification-email`) to return `500 HUMAN_VERIFICATION_UNAVAILABLE`.
  Switching to `redirect: 'manual'` matches `provider-tokens.ts` and
  `connections.ts` while `!result.ok` still rejects any 3xx redirect without
  following it or leaking `TURNSTILE_SECRET_KEY`. `human-verification.workers.test.ts`
  now constructs a real `workerd` `new Request(input, init)` inside its `fetch`
  stub and asserts redirect refusal so incompatible `RequestInit` options fail
  in tests before shipping.
- **Restore missing Ubuntu archive apt sources and scope browser cache by `ImageOS` (`.github/actions/setup-node-gitleaks/action.yml`):**
  Some GitHub-hosted Ubuntu runners (observed on both `ubuntu26/20261207.23` in
  Deploy `48310290016` and `ubuntu24/20261129.29`) boot without Ubuntu archive
  apt sources configured, leaving only `packages.microsoft.com` and breaking
  `npx playwright install --with-deps`. `setup-node-gitleaks` now verifies
  Ubuntu archive availability after `apt-get update` and adds official
  GPG-signed `archive.ubuntu.com` / `security.ubuntu.com` DEB822 sources if
  missing, and scopes browser cache fallback keys (`browsers-v2-`) to the same
  `ImageOS` major release so cross-OS WebKit binaries cannot poison another
  release's cache.

### Lazy-load inactive designer panels, deferred Select portals, and secondary library/members panels — 2026-12-08

- **Lazy-load conditional and inactive `WatermarkDesigner` sub-panels (`src/client/components/designer/watermark-designer.tsx`):**
  Moves `FolderPicker`, `PreviewPanel`, `ShapePanel`, `SymbolPicker`,
  `LogoPicker`, `PlacementPanel`, `StylePanel`, `PresetNameDialog`, and
  `TextEffects` behind `React.lazy()` + `<Suspense>`, gates `PlacementPanel`
  and `StylePanel` on the active section tab, and stages `FontPicker` inside
  `<AfterFirstCommit>` so `/app/editor` and `/app/library/new` only download
  and commit the active mark controls on initial load.
- **Defer closed `Select` portals and secondary route panels (`src/client/components/ui/select.tsx`, `src/client/components/workspace-access.tsx`, `src/client/routes/app/library/index.tsx`):**
  Mounts `Radix.Select`'s `<Portal>` + `<Content>` only while the menu is open,
  lazy-loads `WorkspaceSignInPolicy` inside `<AfterFirstCommit>` on
  `/app/members`, and lazy-loads `FolderBrowser` and `MoveItemsDialog` inside
  `<AfterFirstCommit>` on `/app/library`.

### Lazy-load inactive editor tabs and stagger scene-route preloads — 2026-12-07

- **Lazy-load inactive image editor panels (`src/client/components/editor/editor.tsx`, `src/client/components/editor/editor-export-section.tsx`):**
  Moves `PresetTemplates`, `PresetPanel`, `OrientationControls`, `CropPanel`,
  `CropOverlay`, `AdjustPanel`, `FrameControls`, `ResizePanel`, and the Export
  section (`ExportPanel` + `Trans`) behind `React.lazy()` + `<Suspense>` so
  `/app/editor` only downloads and evaluates the active Watermark tab on
  initial load.
- **Keep scene-route preloads off the first-paint image and FCP window (`scripts/lib/route-preloads.ts`, `scripts/route-preloads.test.mjs`):**
  Emits only the 10 entry script preloads (`6` common + `4` route) synchronously
  in `<head>` on `paintsScene` routes (`designer-new`, `editor-watermark`,
  `private-editor-empty`) and queues remaining 10-link batches after a 50 ms
  head start so `/sample-scene-v2.jpg` wins HTTP/2 bandwidth for LCP while
  avoiding both `<head>` FCP stalls and `readystatechange` scene-insertion
  collisions.

### Stage router boot, switch tool hints to script preload, and trim idle hydration — 2026-12-07

- **Stage QueryClient + TanStack Router evaluation (`src/client/main.tsx`, `src/client/lib/boot-router.tsx`, `src/client/i18n/index.ts`, `src/client/i18n/use-locale.ts`, `src/shared/client-search.ts`, `vite.config.ts`, `scripts/lib/bundle-sizes.mjs`, `scripts/lib/route-preloads.ts`):**
  Splits QueryClient + TanStack Router + Zod JITless config into a preloaded
  `boot-router` stage (evaluated after `yieldToMain()`, honestly measured
  inside the 140.0 kB `/app/*` shell gzip budget at 139.1 kB), moves `useLocale`
  into `i18n/use-locale.ts` and removes `zod/mini` from `i18n/index.ts` so the
  entry chunk drops from 199 kB to 59 kB raw (zero Zod, zero Router, zero
  `useTranslation`), keeps synchronous OS launch lease capture via `boot-router`,
  and moves remaining eager `client-search.ts` sub-schemas inside `z.lazy()`.
- **Avoid Blink eager ES-module parse spikes in tool preloading (`src/client/lib/module-hints.ts`, `src/client/lib/module-hints.test.ts`):**
  Switches `hintToolModules` from `<link rel="modulepreload">` to
  `<link rel="preload" as="script" crossorigin>` (still deduplicated by Vite
  8's `__vite__preload`, eliminating main-thread parse/compile spikes across
  45–75 tool chunks on `editor`, `bulk`, `documents`, `video`, and `designer`).
- **Trim idle authenticated hydration (`src/client/components/offline-panel.tsx`, `src/client/components/offline-operations-list.tsx`, `src/client/routes/app/account.tsx`):**
  Lazy-loads the pending-operation review list (and its Radix `AlertDialog`
  dependency) only when pending items exist in an open offline popover, and
  lazy-loads `TwoFactorCard` inside `<AfterFirstCommit>` on `/app/account`.

### Keep scene route script preloads in a single pre-FCP fragment — 2026-12-07

- **Avoid post-FCP timer collision with skeleton scene insertion (`scripts/lib/route-preloads.ts`, `scripts/route-preloads.test.mjs`):**
  Emits all script preloads in one pre-FCP `<head>` `DocumentFragment` on
  `paintsScene` routes (`designer-new`, `editor-watermark`,
  `private-editor-empty`, proven 74–139 ms in Deploy 47852160409) so deferred
  `setTimeout(..., 0)` batches never collide with `readystatechange` scene
  insertion, while keeping 10-link batching on non-scene routes (proven 33/33
  passing in Deploy 47877996471).

### Batch script preloads into short head and timer fragments — 2026-12-07

- **Keep pre-FCP `<head>` script-preload insertion short (`scripts/lib/route-preloads.ts`, `scripts/route-preloads.test.mjs`):**
  Emits the top 10 prioritized entry script preloads (`6` common + `4` route) in
  the synchronous `<head>` `DocumentFragment` and queues the remaining
  `<link rel="preload" as="script" crossorigin>` hints in batches of 10 via
  `setTimeout(..., 0)`. Eliminates the 100–169 ms synchronous `<head>` task
  that spilled across FCP on 43–78 chunk routes (`bulk` 157 ms,
  `library-recent-thumbnails` 154 ms) while avoiding `modulepreload` parse
  spikes.

### Eliminate post-FCP modulepreload parse spikes and defer remaining eager Zod schemas — 2026-12-07

- **Preload route and boot-stage scripts without post-FCP `modulepreload` parse spikes (`scripts/lib/route-preloads.ts`, `scripts/route-preloads.test.mjs`, `scripts/verify-built.test.mjs`):**
  Emits route and `boot-mount` script hints as `<link rel="preload" as="script" crossorigin>` in a single pre-FCP `<head>` `DocumentFragment` instead of `<link rel="modulepreload">` with post-FCP timer batches. Keeps parallel `t = 0` HTTP/2 downloads (preserving mobile LCP <= 2450 ms and Best Practices 100) while removing the 100–201 ms `document`-attributed module parse/compile tasks right after FCP.
- **Defer remaining eager top-level Zod schemas (`src/shared/workspace-access.ts`, `src/shared/workspace-sign-in-policy.ts`, `src/shared/folders.ts`, `src/shared/recent-work.ts`, `src/shared/api.ts`, `src/shared/api-watermark.ts`, `src/shared/preset-file.ts`, `src/shared/shell-cache.ts`, `src/shared/bootstrap.ts`, `src/shared/watermark.ts`, `src/client/video/motion.ts`):**
  Wraps remaining top-level `z.object` / `z.discriminatedUnion` schemas in `z.lazy(() => ...)` so Zod v4 `$constructor` work is deferred until first parse instead of executing during initial module evaluation and first commit across `/app/*` routes.

### Stage React DOM boot evaluation and tighten deferred route preloads — 2026-12-07

- **Split React DOM mount into a staged boot chunk (`src/client/lib/boot-mount.tsx`, `src/client/lib/boot-mount.test.tsx`, `src/client/main.tsx`, `vite.config.ts`):**
  Dynamically imports `mountApp` (`react-dom/client` + `scheduler`, grouped into
  one `boot-mount` chunk) in parallel with the language catalogue and route
  load, and lazy-loads `showBootFailure` only on the fatal boot-error branch.
  Splitting the ~182 kB React DOM runtime out of initial module evaluation
  eliminates the single 110–142 ms `v8.evaluateModule` long task on cold mobile
  loads across every `/app/*` route.
- **Honest boot-stage budget and static modulepreload (`scripts/lib/bundle-sizes.mjs`, `scripts/bundle-budget.test.mjs`, `scripts/lib/route-preloads.ts`, `scripts/route-preloads.test.mjs`):**
  Includes the `boot-mount` stage chunk inside `applicationBootSizes` so the
  unconditional `/app/*` shell budget remains honest (139.5 kB / 140.0 kB gzip)
  and emits a static `<link rel="modulepreload">` before the blocking stylesheet
  so `boot-mount` downloads in parallel from `t = 0`.
- **Prevent post-FCP `document` long tasks in `PRELOAD_CONTROLLER` (`scripts/lib/route-preloads.ts`, `scripts/route-preloads.test.mjs`):**
  Reduces the deferred `modulepreload` timer batch size from 8 to 2 links per
  task (keeping the 8-hint initial `<head>` batch intact) and adds
  `decoding="async"` on the first-paint skeleton scene image, eliminating the
  100–158 ms post-FCP `document` tasks on heavy `/app/*` routes.

### Batch app route preloads, offload video WebCodecs probe to a worker, and stage Bulk/Designer commits — 2026-12-07

- **Batch inline `modulepreload` hints (`scripts/lib/route-preloads.ts`, `scripts/route-preloads.test.mjs`):**
  Prioritises direct `app-bootstrap`, layout, and route component/loader chunks
  into an initial 8-hint `DocumentFragment` batch and schedules the remaining
  transitive dependency hints in 8-hint batches via `setTimeout(..., 0)`,
  eliminating the 101–155 ms synchronous `<head>` parser-blocking loop across
  heavy `/app/*` routes (`library`, `gallery`, `designer`, `editor`, `bulk`,
  `video`).
- **Off-main-thread WebCodecs capability probe (`src/client/video/capability-probe.ts`, `src/client/video/capability-worker.ts`, `src/client/video/capabilities.ts`, `src/client/video/capabilities.test.tsx`):**
  Runs `VideoEncoder.isConfigSupported` / `AudioEncoder.isConfigSupported` in a
  lightweight dedicated module worker when `Worker` is available, removing the
  ~125 ms cold-renderer WebCodecs initialization stall from the `/app/video`
  main thread while keeping the direct fallback and Firefox `mediabunny` path.
- **Stage below-the-fold `BulkTool` settings card and `WatermarkDesigner` `TextEffects` (`src/client/components/bulk/bulk-tool.tsx`, `src/client/components/designer/watermark-designer.tsx`):**
  Splits the initial mount commit of the Bulk settings card and the Designer's
  below-the-fold text effects controls across `<AfterFirstCommit>` so each
  commit stays within mobile TBT budgets.
- **Avoid font-popover focus race in `scripts/screenshots.mjs`:**
  Fills `Watermark name` before opening the font picker and waits for the font
  searchbox popover to close after selecting `Playfair Display Variable`,
  preventing Radix Popover's `onCloseAutoFocus` from racing with the name input
  on WebKit (`phone` screenshot profile).

### Prevent WebKit outgoing-navigation hijack in chunk-load recovery — 2026-12-06

- **Suppress `vite:preloadError` while a document is leaving (`src/client/lib/chunk-recovery.ts`, `src/client/lib/chunk-recovery.test.ts`):**
  On WebKit, starting a new document navigation fires `beforeunload` and then
  cancels in-flight dynamic module imports (throwing `TypeError: Importing a
  module script failed.`). When that error reached `/app`'s code-split
  `errorComponent` (`lazyRouteComponent`), TanStack Router's built-in
  `tanstack_router_reload` handler saw the rethrown preload error, ignored
  `beforeunload`, and called `window.location.reload()`, hijacking the user's
  outgoing navigation (observed on `CI / Playwright + axe (iphone 2/2)` in
  `e2e/two-factor.spec.ts` when navigating from `/app/editor` to
  `/app/account`). `installChunkLoadRecovery` now also marks `isLeaving` on
  `pagehide` and calls `event.preventDefault()` on `vite:preloadError` while
  `isLeaving` is true, preventing departing-document aborts from triggering
  reloads while keeping active-page module recovery unchanged.
- **Keep production error reporting out of the `/app/*` boot closure (`src/client/main.tsx`):**
  Dynamically imports `lib/report-error` (and its route/error redaction tables)
  after first render in production builds, preserving gzip headroom under the
  140.0 kB `/app/*` shell budget across platforms.

### Eliminate cold-renderer `Intl.PluralRules` and `Intl.Segmenter` ICU stalls — 2026-12-06

- **Pre-seed `i18next` cardinal plural rules for simple-plural locales (`src/client/i18n/index.ts`, `src/client/i18n/plural-rules.test.ts`):**
  Seeds `i18next`'s `pluralResolver.pluralRulesCache` for `en`, `de`, `nl`,
  `ja`, `ko`, and `zh-Hans` with their exact CLDR cardinal rules (leaving
  complex-plural locales like `ar` and `ru` on `Intl.PluralRules`), avoiding
  cold-renderer ICU table loading (~13–35 ms unthrottled / 50–140 ms at mobile
  throttling) on the first counted `t(..., { count })` call.
- **Fast-path `clustersOf` for simple Latin lines (`src/client/engine/text-layout.ts`, `src/client/engine/text-layout.test.ts`):**
  Splits lines composed solely of `U+0020..U+02FF` directly without
  constructing `Intl.Segmenter` (verified exhaustively against native
  `Intl.Segmenter`), while delegating combining marks, emoji, and non-Latin
  scripts to `Intl.Segmenter`.
- **Avoid double-mounting `WatermarkDesigner` and closed `PresetNameDialog` (`src/client/components/editor/watermark-panel.tsx`, `src/client/components/designer/watermark-designer.tsx`):**
  Defers `WatermarkPanel`'s presets query and waits for initial preset metadata
  before mounting `WatermarkDesigner` for preset-backed layers (preventing a
  `new` -> `<presetId>` key remount burst), and mounts `PresetNameDialog` only
  when open.

### Shared `/app/*` boot root-cause cuts (offline schema split, composited skeleton, boot yields) — 2026-12-06

- **Decouple routine IndexedDB storage from the full Zod / watermark / API schema graph (`src/client/lib/offline-record.ts`, `src/client/lib/offline-operation-codec.ts`, `src/client/lib/offline-binary.ts`, `src/client/lib/offline-database.ts`, `src/client/lib/offline-model.ts`):**
  Moves `cachedRecordSchema` into `offline-record.ts` on `zod/mini`, switches
  `storedBinarySchema` to `zod/mini`, and loads `decodeOfflineOperation` lazily
  only when outbox rows exist or a non-fresh database clears another account's
  rows—removing ~58 kB of uncompressed full-Zod, watermark, and API schema
  modules from every `/app/*` boot.
- **Switch `#wm-skeleton` shimmer to GPU-composited opacity (`index.html`):**
  Replaces the main-thread `background-position` gradient animation across the
  11 first-paint skeleton blocks with an `opacity` pulse so Blink stops
  repainting skeleton layers while JavaScript boots.
- **Yield across i18n, bootstrap, and first render; defer share-target SW registration (`src/client/i18n/index.ts`, `src/client/lib/bootstrap-request.ts`, `src/client/lib/app-bootstrap.ts`, `src/client/main.tsx`):**
  Inserts `yieldToMain()` boundaries between catalogue JSON decode, Zod
  validation, `i18next.init`, bootstrap validation, offline account activation,
  and initial React render (retaining all account-generation fences), and
  registers `/share-target-sw.js` after first render.

### Mobile Account LCP, Library recent-details TBT, and WebKit guidance settle — 2026-12-06

- **Trim `/app/account` critical preload graph and secondary card burst (`src/client/routes/app/account.tsx`, `src/client/components/two-factor-card.tsx`, `src/client/components/account-secondary-cards.tsx`):**
  Lazy-loads `SocialAuth` inside `<AfterFirstCommit>` and `BackupCodes` inside
  `TwoFactorCard`, and stages lower below-the-fold account cards
  (`CloudConnectionsCard`, `DataExportCard`, tour/licenses, and
  `AccountDeletionCard`) behind a nested `<AfterFirstCommit>`.
- **Stage Library secondary panels and hoist preset card mutations (`src/client/routes/app/library/index.tsx`):**
  Stages `FolderBrowser` and `PresetList` across sequential `<AfterFirstCommit>`
  passes so initial render stays focused on the header and fixed-height
  `RecentWork` panel, and hoists delete and lock mutations from each
  `PresetCard` up into `PresetList`.
- **Avoid stacking a second 150 ms fallback timer for `FirstUseGuidance` on WebKit (`src/client/components/app-shell.tsx`):**
  `DeferredFirstUseGuidance` now yields one macrotask (`setTimeout(..., 0)`) on
  engines without `requestIdleCallback` (since `useIsIdle()` already waited the
  fallback delay), preventing `POST /api/me/guidance/claim` from firing past
  navigation-settle windows on WebKit tablet runs.

### Shared `/app/*` shell and Recents mobile TBT cuts — 2026-12-06

- **Decouple `cachedRecordSchema` from the 12-branch offline outbox union (`src/client/lib/offline-model.ts`, `src/client/lib/offline-cache.ts`):**
  Routine IndexedDB cache reads/writes no longer construct `watermarkDtoSchema`,
  `saveWatermarkRequestSchema`, `photoDtoSchema`, `assetDtoSchema`,
  `folderDtoSchema`, or the 12-branch `offlineChangeSchema` discriminated union,
  and `cachedWorkspaceJson` yields to main between JSON/Zod validation and the
  IndexedDB write transaction.
- **Eliminate `GuidanceCard` render-time synchronous reflow and stagger idle shell background work (`src/client/components/guidance/guidance-card.tsx`, `src/client/components/guidance/first-use-guidance.tsx`, `src/client/components/offline-panel.tsx`, `src/client/components/app-shell.tsx`):**
  Measures bottom clearance inside `requestAnimationFrame` in `useEffect` instead
  of synchronously calling `getBoundingClientRect()` during render, fast-paths
  empty conflicting-surface checks, keeps `OfflinePanel` UI and its `operations`
  query unmounted while the header sync `<details>` popover is closed (still
  running background sync/preparation), and staggers `DeferredFirstUseGuidance`
  onto a separate idle window.
- **Defer `TwoFactorCard`, `SocialAuth`, and initial `RecentWork` view preference (`src/client/components/two-factor-card.tsx`, `src/client/components/social-auth.tsx`, `src/client/components/recent-work/recent-work.tsx`):**
  Defers initial query appearance on `TwoFactorCard` and `SocialAuth` while
  keeping interactive toggles synchronous, and waits for the initial recent-view
  preference inside a deferred pass so `list`/`details` views never mount and
  tear down thumbnails before synchronously switching. Calibrated 5-run local
  mobile Lighthouse cuts: `dashboard` 166 -> 25 ms, `library` 159 -> 40 ms,
  `account` 160 -> 54 ms, `members` 161 -> 67 ms, `private-editor-empty` 72 ms,
  `gallery-recent-list` 204 -> 75 ms, `editor-watermark` 77 ms, and
  `designer-new` 82 ms (all Acc 100, BP 100, LCP <= 2444 ms).

### Mobile TBT cuts on Documents, Preset Designer, Members, and offline preparation — 2026-12-06

- **Staged Documents toolbox and deferred public config (`src/client/components/documents/documents-tool.tsx`):**
  Wraps `<MediaTools>` in `<AfterFirstCommit>` (matching `VideoTool` and `Editor`)
  and defers `publicConfigQueryOptions`, cutting calibrated 5-run mobile TBT on
  `documents` from 207 ms to 48 ms (Perf 99, CLS 0.0000).
- **Deferred Preset Designer first mount (`src/client/routes/app/library/$watermarkId.tsx`):**
  Defers the first transition from loading state into `<WatermarkDesigner>` via
  `useDeferredValue(presets.data !== undefined)` so TanStack Query's external
  store never mounts the entire designer synchronously in one phone task, cutting
  calibrated 5-run mobile TBT on `designer-edit` from 229 ms to 35 ms (Perf 98,
  CLS 0.0000).
- **Staged Members sections and deferred sign-in policy (`src/client/components/workspace-access.tsx`, `src/client/components/workspace-sign-in-policy.tsx`):**
  Stages the People list, General access controls, and `WorkspaceSignInPolicy`
  across `<AfterFirstCommit>` passes and defers the policy's initial appearance
  while keeping user toggle mutations synchronous, cutting calibrated 5-run
  mobile TBT on `members` from 162 ms to 36 ms (Perf 94, CLS 0.0000).
- **Yielding offline cache reconciliation and preset thumbnail queue (`src/client/lib/offline-preparation.ts`, `src/client/lib/preset-thumbnails.ts`, `src/client/components/recent-work/recent-thumbnail.tsx`):**
  Yields to the main thread between the five `workspaceCacheReconciliation` calls
  and between queued preset thumbnail renders, and wraps thumbnail URL updates in
  `startTransition`, cutting calibrated 5-run mobile TBT on
  `library-recent-thumbnails` (145 ms -> 36 ms, Perf 98) and `designer-new`
  (133 ms -> 88 ms, Perf 97).

### Mobile TBT cuts on Bulk, Gallery, and Library — 2026-12-06

- **Lazy-mount closed Bulk adjustments and defer external-store queries (`src/client/components/bulk/bulk-tool.tsx`):**
  The closed `<details data-testid="bulk-adjustments">` panel no longer mounts
  `OrientationControls`, `AdjustPanel`, and `FrameControls` until opened, and
  `presets`/`publicConfig` queries render via `useDeferredValue`, cutting
  calibrated 5-run mobile TBT on `bulk` from 166 ms to 102 ms (Perf 97, CLS 0.0000).
- **Defer folder and preset queries and isolate Library page root (`src/client/components/folders/folder-browser.tsx`, `src/client/components/folders/folder-picker.tsx`, `src/client/components/gallery/gallery.tsx`, `src/client/routes/app/library/index.tsx`):**
  `FolderBrowser`, `FolderPicker`, and `Gallery`'s `presets` query render from
  deferred copies, and `LibraryPage` isolates `watermarksQueryOptions` inside
  `LibraryHeaderActions` and `<AfterFirstCommit><PresetList /></AfterFirstCommit>`
  (matching `GalleryPage`), cutting calibrated 5-run mobile TBT on `gallery`
  (200 ms -> 29 ms, Perf 98) and `library-recent-details` (223 ms -> 78 ms, Perf 97).
- **Clean WebAuthn virtual authenticator teardown (`e2e/passkeys.spec.ts`):**
  Removes the CDP virtual authenticator and detaches its session before
  `context.close()` to prevent intermittent Chromium `Target.disposeBrowserContext`
  teardown hangs in CI.

### Upload header validation, R2 write fence, and preset capacity — 2026-12-06

- **Server-side encoded image header and EXIF orientation validation.**
  `readImageUpload` (`src/worker/uploads.ts`, using `image-dimensions@2.6.0` and
  `exifr@7.1.3`) now validates actual encoded PNG/JPEG/WebP dimensions and JPEG
  EXIF display orientation before hashing, reserving quota, or writing R2
  objects on `/api/orgs/:orgId/photos` (file and thumbnail) and
  `/api/orgs/:orgId/assets`, refusing malformed headers, oversized sides, and
  mismatched client-claimed dimensions.
- **Conditional R2 write fence and live writer recheck.**
  `persistUpload` (`src/worker/upload-lifecycle.ts`, `src/worker/db/library-stores.ts`,
  `src/worker/db/upload-store.ts`) now claims each fresh R2 key with an
  `If-None-Match: *` empty marker (`preparePut`), re-verifies the exact active
  lease and live workspace writer authority (`isLeaseWritable`), and writes the
  payload conditionally on `etagMatches`, preventing stale or revoked leases
  from leaving orphaned payloads in R2.
- **Per-plan preset capacity enforcement.**
  `src/shared/plans.ts` defines per-plan `presets` limits (Free 20, Pro 1000,
  Team 2000, private 1000) and `POST /api/orgs/:orgId/watermarks` enforces them
  atomically inside the guarded D1 `INSERT ... SELECT` in
  `src/worker/db/preset-writes.ts`.

### Per-account API mutation and per-link share rate limits — 2026-12-06

- **Per-account signed-in mutation rate limiting (`src/worker/middleware/session.ts`):**
  every signed-in mutating API request (`POST`, `PUT`, `PATCH`, `DELETE`) now
  consumes `API_RATE_LIMITER` keyed by `user:<id>|/api/mutate` so users behind
  shared office or carrier-NAT addresses do not throttle each other, while
  read-only `GET`/`HEAD` photo and thumbnail fetches remain unthrottled
  (`production-readiness.md` §6a).
- **Per-link public share rate limiting (`src/worker/routes/shares.ts`):**
  after verifying a share token's signature, public share routes now consume a
  `share:<id>|/api/share` bucket in addition to the per-address bucket so
  distributed clients cannot abuse a single share link as free hosting.

### Locked brand presets — 2026-12-06

- **Workspace owners and admins can lock saved watermark presets**
  (`production-readiness.md` §7 security item 8). Migration
  `0028_locked_presets.sql` adds `watermark.is_locked` (default `0`). New
  `PATCH /api/orgs/:orgId/watermarks/:id/lock` (gated by `{ watermark: ['lock'] }`)
  toggles lock state and writes `watermark.locked` / `watermark.unlocked` audit
  entries.
- **Apply-only enforcement for editors.** While a preset is locked, editors and
  viewers can still list and apply it across Images, Documents, Video and Bulk,
  but editors receive `403` attempting to edit (`PUT`), move
  (`POST /folders/move-content`), or delete (`DELETE`) it — enforced both in
  route RBAC checks and atomically in D1 SQL (`workspaceBrandAdmin`).
- **Saved Watermarks UI (all 12 locales).** Owners and admins see a lock/unlock
  toggle on each preset card; locked presets display a `Locked` badge, hide
  move/delete controls from editors, and open read-only in the designer for
  editors with a clear explanation.

### Cryptographic key separation and zero-downtime rotation — 2026-12-06

- **Separated signing and encryption keys by domain (`src/worker/secrets.ts`,
  `src/worker/env.ts`):** share links (`SHARE_TOKEN_SECRET`), referral links
  (`REFERRAL_TOKEN_SECRET`), cloud-storage token encryption
  (`CLOUD_TOKEN_SECRET`) and Better Auth sessions/2FA/sign-in OAuth
  (`BETTER_AUTH_SECRET`) now have dedicated key namespaces with zero-downtime
  rotation rings (`*_PREVIOUS_SECRET` and Better Auth's versioned
  `BETTER_AUTH_SECRETS`). Once a dedicated domain secret is provisioned and its
  previous key removed, `BETTER_AUTH_SECRET` has zero authority over share or
  referral tokens.
- **HKDF-SHA-256 domain separation:** share-token and referral-token HMAC keys
  are now derived via HKDF-SHA-256 (`lumafoil-share-token` /
  `lumafoil-referral-token`) rather than raw secret concatenation, with
  controlled migration-window verification of pre-HKDF tokens only when
  unmigrated or explicitly placed in `*_PREVIOUS_SECRET`.
- **Cloud credential rotation:** `decryptCloudValue` now accepts an ordered key
  ring (`CLOUD_TOKEN_SECRET` primary, optional `CLOUD_TOKEN_PREVIOUS_SECRET`
  fallback) while preserving full AES-256-GCM AAD verification and re-encrypting
  under the primary key on token refresh.
- **Updated key inventory and rotation runbook:** `SECURITY.md` now lists every
  key, its allowed scope, algorithm/KDF and NIST SP 800-57 lifecycle;
  `docs/runbook.md` documents independent rotation per domain; `.dev.vars.example`
  lists every new optional secret.

### Synchronous RecentWork view-mode switch — 2026-12-06

- **Immediate view-mode switch in `RecentWork` (`src/client/components/recent-work/recent-work.tsx`):**
  Removed `useDeferredValue` from the single-string `preference` query so
  switching between `Thumbnails`, `List`, and `Details` commits synchronously
  without leaving stale row buttons mounted for a deferred frame (which caused
  intermittent detached-button failures in `recent-work.test.tsx`). The heavy
  `history` query remains deferred.

### Scheduled expired-session purge and streaming per-account URL import — 2026-12-05

- **Expired sessions are purged automatically on the five-minute cron.**
  `UserStore.purgeExpiredSessions` deletes D1 `session` rows whose `expires_at`
  has passed or whose `created_at` exceeds the 30-day absolute session
  lifetime, closing the session-retention hygiene gap noted in the privacy
  audit (`production-readiness.md` §7 item 4). Covered by unit tests in
  `index.test.ts` and a real D1 workerd test in `index.workers.test.ts`.
- **URL import streams instead of buffering 40 MB and rate-limits per account.**
  `POST /api/orgs/:orgId/imports/url` now keys `importLimiter` by
  `user:<id>|import` so users behind shared office or carrier-NAT addresses do
  not block each other, and sniffs only the leading signature bytes before
  streaming the image through a byte-capped `ReadableStream` (rejecting
  non-image streams immediately and aborting oversized streams without
  buffering the full payload in Worker memory).

### Credential-isolated prebuilt deploy and Arabic RTL locale E2E — 2026-12-05

- **Credential-isolated production builds (`scripts/deploy.mjs`,
  `.github/workflows/deploy.yml`):** `Deploy` now builds the production bundle
  in a credential-free step before `verify-production-source` and invokes
  `npm run deploy -- --prebuilt` in the credentialed step. Local deploys strip
  all `CLOUDFLARE_*` and `CF_*` environment variables from the build child
  process, and `scripts/deploy.mjs` verifies the exact production redirect,
  resolved `wrangler.json`, Worker entry, and static asset directory before
  running any D1 migration or Cloudflare deploy. Covered by
  `scripts/deploy.test.mjs` in `npm run test:ci`.
- **Locale and RTL end-to-end coverage (`e2e/locale.spec.ts`):** switches a
  signed-in account to Arabic (`lang="ar"`, `dir="rtl"`), verifies persistence
  across a full reload, asserts zero axe accessibility violations in RTL, and
  switches back to English (`production-readiness.md` §3).

### Mobile TBT cuts on Recent work and Video — 2026-12-05

- **Eliminate redundant initial-mount invalidation in `RecentWork`.**
  `RecentWork` (`src/client/components/recent-work/recent-work.tsx`) now tracks
  offline sync transitions in a ref instead of invalidating the recent-work
  query on initial mount when `sync.syncing` is already `false`, and defers
  the view-preference query copy via `useDeferredValue`, cutting calibrated
  mobile TBT on `library-recent-list` (183 ms -> 47 ms) and
  `gallery-recent-list` (175 ms -> 87 ms).
- **Deduplicate concurrent workspace media loads.**
  `loadWorkspaceMedia` (`src/client/lib/offline-media.ts`) coalesces concurrent
  requests for the same account, workspace, and path so `RecentThumbnail` and
  `GalleryThumbnail` do not run duplicate IndexedDB reads, fetches, and cache
  writes for the same photo thumbnail.
- **Mount `VideoWorkbench` inside a concurrent transition.**
  `useVideoCapability` (`src/client/video/capabilities.ts`) wraps
  `setCapability` in `startTransition`, cutting calibrated mobile TBT on
  `video` from 154 ms to 56 ms.

### Shell idle isolation and Documents CLS fix — 2026-12-05

- **Eliminate `desktop-documents` layout shift (0.0720 -> 0.0000 CLS).**
  `WatermarkDesigner` (`src/client/components/designer/watermark-designer.tsx`)
  no longer defers inline `TextEffects` behind `AfterFirstCommit`, preventing
  the right-hand `MediaTools` sidebar from growing after first commit and
  shifting controls below it (standalone `PreviewPanel` remains deferred).
- **Keep background offline sync and guidance off initial route hydration.**
  `useIsIdle` (`src/client/lib/use-after-paint.ts`) now waits for `window`
  `load` before scheduling `requestIdleCallback` (with a 4 s upper bound),
  `AppShell` (`src/client/components/app-shell.tsx`) isolates idle activation
  inside `DeferredWorkspaceSync` and `DeferredFirstUseGuidance` so mounting
  background panels never re-renders the shell, `prepareWorkspaceOffline`
  (`src/client/lib/offline-preparation.ts`) yields before opening IndexedDB,
  and `WorkspaceAccess` (`src/client/components/workspace-access.tsx`) defers
  below-the-fold link and sign-in policy controls behind `AfterFirstCommit`.

### Mobile LCP, TBT, and CLS polish, third round — 2026-12-05

- **Eliminate the serial IndexedDB boot stall on `/app/*` routes.**
  `resolveAppContext` (`src/client/lib/app-bootstrap.ts`) now starts loading
  `offline-database` in parallel with `/api/me/bootstrap`, and
  `activateOfflineAccountStorage` (`src/client/lib/offline-database.ts`,
  `src/client/lib/offline-account.ts`) clears previous-account cache and writes
  the active-account marker inside a single atomic IndexedDB transaction (and
  skips empty-store cursor scans on a newly created database).
- **Remove the background offline-preparation main-thread burst.**
  `prepareWorkspaceOffline` (`src/client/lib/offline-preparation.ts`) now reads
  the outbox once for all five reconcilers (`workspaceCacheReconciliation`),
  yields between workspace collection caches instead of launching six concurrent
  IndexedDB writes during initial editor mount, and verifies prepared records in
  one read-only transaction (`readOfflineRecords`).
- **Lazy-load below-the-fold account settings and remove badge shift.**
  `src/client/routes/app/account.tsx` now lazy-loads below-the-fold cards
  (`src/client/components/account-secondary-cards.tsx`) after first commit,
  keeping passkey, session, cloud-storage (including the 130 kB Dropbox icon),
  export, and deletion modules off the critical preload graph. `TwoFactorCard`
  reserves badge space while status loads, removing the 0.0011 CLS shift.
- **Cut `designer-edit` LCP and `FontPicker`/editor mount blocking time.**
  `/app/library/$watermarkId` now prefetches workspace presets in its route
  loader and paints the page header immediately while loading; `WatermarkDesigner`
  defers `TextEffects` and standalone `PreviewPanel` behind `AfterFirstCommit`;
  `FontPicker` skips filtering the 500+ font catalogue while closed; and the
  editor toolbar reserves a fixed-size slot for the rendering spinner, removing
  its 0.0053 CLS shift.

### Offline service-worker reliability and error-class diagnostics — 2026-12-05

- **Keep foreground HTTP/1.1 connections free during offline precaching.**
  `public/sw.js` previously downloaded 6 precache assets concurrently, which
  occupied all 6 per-origin HTTP/1.1 connections in Chromium and could starve
  foreground module loads and API calls. `DOWNLOAD_CONCURRENCY` is now 2.
- **Background cache fills cannot fail a healthy module response.** In
  `public/sw.js`, `cacheFirst` now returns the HTTP 200 network response
  immediately and persists the clone via `event.waitUntil(...catch(() => {}))`
  so a cache write race or storage quota error never turns a valid asset fetch
  into a fatal module-load failure; `networkFirst` now opens Cache Storage only
  on the offline fallback path.
- **Screenshot evidence reports plain `Error` accurately.** In
  `scripts/screenshots.mjs`, `ERROR_CLASS_NAME` now matches `Error` itself
  instead of bucketing it as `unknown-error`.

### Mobile blocking time, second round — 2026-12-05

- **First-use guidance card without a positioned popover.** CPU traces of
  the nine mobile pages still over the 150 ms budget (diagnostic run
  47534829168, branch `diag/tbt-traces-2`) show the card's first open as one
  of the longest tasks on video (61 ms observed with the profiler: floating-ui
  measuring the card, Radix presence checks and the popper's layout effects).
  The card sat at a fixed point (bottom centre of the visible viewport), so
  it is now a non-modal dialog positioned with CSS: same role, labels, focus
  on each tour step, Escape to exit, ignored outside clicks and swipe paging,
  and it still follows the visual viewport above an on-screen keyboard. Like
  the popover since #101, it rests above the phone tab bar whenever that bar
  is on screen.
- **Byte and date formatting without cold ICU init on the main thread.**
  In the same cold-browser traces, the first `Intl.NumberFormat(..., { style:
  'unit' })` call cost 19–40 ms unthrottled (78–160 ms at mobile throttling)
  across Gallery views, and the first `Intl.DateTimeFormat` call cost 20–31 ms
  unthrottled (80–123 ms throttled) on Library, Account and Recent Work.
  `formatBytes` now formats all 12 shipped locales directly with byte-for-byte
  parity verified against `Intl.NumberFormat` (falling back to cached
  `Intl.NumberFormat` for other locales); `formatDateTime`, `formatMediumDate`
  and `formatLongDate` format English (`lang="en"`) directly from local `Date`
  fields with exact parity verified against `Intl.DateTimeFormat('en', ...)`
  (falling back to cached `Intl.DateTimeFormat` for other languages), and
  `RecentWork` uses `formatDateTime` instead of constructing its own formatter.
- **Direct WebCodecs capability probing on `/app/video`.** `detectVideoCapability`
  previously imported the ~314 KB `mediabunny` bundle on mount just to probe
  codec support (~37 ms unthrottled / ~148 ms throttled before a clip is
  chosen). On Chromium and WebKit it now probes `VideoEncoder.isConfigSupported`
  and `AudioEncoder.isConfigSupported` directly with the same candidate configs
  and keeps the `mediabunny` trial-frame fallback on Firefox.
- **Split initial mount bursts on Account, Gallery and the shell.** Account
  defers below-the-fold cards behind `AfterFirstCommit` and lazy-loads
  `TwoFactorSetup` (`qr.ts`) only when setup begins; Gallery defers the main
  photo grid behind `AfterFirstCommit`; `useWorkspaceMedia` updates blob URLs
  in `startTransition` with `decoding="async"` on recent thumbnails; and
  `AppShell` staggers `FirstUseGuidance` one macrotask after `OfflinePanel` so
  the two idle subsystems do not share one blocking task.
- **Local verification:** Calibrated mobile Lighthouse diagnostic samples
  (`LIGHTHOUSE_SAMPLE=1`, `gate-server.mjs --built`, 1 trace per page) dropped
  `documents` to 10 ms TBT, `library` to 20 ms, `editor-watermark` to 28 ms,
  `account` to 7–72 ms TBT / 2134–2447 ms LCP, `private-editor-empty` to 79 ms,
  `gallery` to 0 ms, `gallery-recent-list` to 9–74 ms, and
  `gallery-recent-thumbnails` to 56 ms (`video` 101 ms on run 1, 423 ms on
  noisy run 2; full 5-run CI certification pending after Deploy 47560582777).
  Initial `/app/*` shell JS remains within budget at 139.7 kB gzip (budget
  140.0 kB).

### STATUS refreshed after the December deploys — 2026-12-05

- STATUS.md now records that production was deployed again on 2026-12-05
  (D1 at 0027), what went live, the dated UI-audit exception, the #101 and #102
  merges, the remaining mobile TBT work, the open owner questions and the next
  §7 items.

### Desktop video layout shift — 2026-12-05

- **The video studio no longer moves on a desktop-width load** (desktop CLS
  0.092 in the UI audit of Deploy 47526331962, budget 0.02). #91 renders the
  media pool and the inspector after the viewer's first commit so they arrive
  with the timeline on a phone; in the desktop grid, auto-placement then put
  the viewer in the media column until they arrived and moved it one column
  over. The grid now names its areas (media, viewer, inspector), so each
  panel lands in a column reserved from the first paint. Local Lighthouse:
  desktop and mobile video CLS 0.
- **Regression check:** `e2e/video.spec.ts` reloads the studio with a
  layout-shift observer from the first byte and requires the total to stay
  under the audit's 0.02 on desktop Chrome and Android (0.062 on desktop
  before the fix). WebKit reports no layout-shift entries, so the phone and
  tablet WebKit projects skip it.
- **The tour invitation no longer covers the phone tab bar.** The card sat
  12 px above the bottom of the visible viewport, over the bottom navigation,
  so a new user had to answer it before switching pages (and #101's Android
  e2e timed out clicking "Saved Watermarks" through it). It now rests above
  the tab bar whenever that bar is on screen (fixed, or in the page flow on
  the video studio), including its safe-area padding. New e2e check on every
  project: the invitation ends above the tab bar and the bar's links work
  while it is open (failed on Android before: card bottom 827 px, bar top
  783 px).
- **Deterministic tour dismissal in the e2e fixtures.** Since #91 the
  invitation opens one background render after the page's claim, so the
  fixtures' single "is it visible?" check could run before it appeared. They
  now record the page's own claims from the verification link on: when a
  claim sent before the fixtures' own claims won the offer, they decline the
  invitation once it opens; a later claim finds the offer taken, and a page
  that never claims (its editor held back by a test) shows nothing.

### Account deletion lands on the landing page in Safari — 2026-12-05

- **A deleted account no longer ends on the sign-in page instead of the
  confirmation** (WebKit, about half the time: 3 of 6 local iPhone runs of
  `e2e/account-deletion.spec.ts` on `main`, and all three attempts in CI run
  47545704644). Clearing the deleted account's data empties the query cache;
  the `/app` layout's session observer then found no session and started a
  client-side move to `/login`, loading its route module. The deletion's full
  page load to `/?accountDeleted=true` cancelled that module load in WebKit,
  and the router's own recovery for a failed route module reloaded `/login`,
  replacing the landing page. The deletion now marks a deliberate page exit
  (`lib/page-exit.ts`) before clearing, and the observer still locks this
  device's account data but leaves the move to that page load; a failed
  clean-up cancels the mark. With the fix: 10 of 10 iPhone runs pass.
  Tests: the observer stands aside only while an exit is pending, and the
  deletion holds the mark from before clearing until it leaves.

### Privacy notice names the operator — 2026-12-05

- The privacy notice now says Lumafoil is operated by TechIT, a business in
  California, United States, and names TechIT as controller, in all 12
  languages (owner, PLAN Q27 (a)). The DPA template and the privacy inventory
  say the same; the owner's legal name and postal address remain open.
- The support mailbox was rechecked in the Microsoft 365 admin centre (shared,
  sign-in blocked, one delegate) and privacy@, security@, abuse@ and
  postmaster@lumafoil.com now deliver to it
  (`docs/verification/m19/domain-migration.md`).

### Mobile calibration review — 2026-12-05

- **Proposal for the owner, no change made**
  (`docs/lighthouse/calibration-review-2026-12-05/`): across all 297
  calibrated mobile audit jobs (1485 traces, ten runs to 47511991134), TBT
  scales as benchmark index^0.23 ± 0.12 at equal page and code, so the
  `4 × index / 2970` slowdown is close to flat; caps on the multiplier
  over-correct. Job medians scatter by a factor of 0.70–1.38 regardless of
  runner speed, which explains
  the large single-run swings. The proposal keeps the formula and asks the
  owner whether to sample more traces or jobs per page.

### Mobile blocking time: tool loading, panels and shell — 2026-12-04

- **Page tools load as short tasks.** CPU traces of the nine pages over the
  mobile Total Blocking Time budget (diagnostic run 47412516419,
  production-readiness §1a) showed two long tasks on every tool page: Vite's
  preload helper appending 60–70 `modulepreload` links in one task when a
  tool's lazy import started (20–40 ms on a CI runner), and the whole tool
  graph evaluating in one task (35–80 ms). The build now lists each tool's
  module files in the route map (`tools` in `index.html`,
  `scripts/lib/route-preloads.ts`); the client links them eight per task
  (`src/client/lib/module-hints.ts`) and imports the modules each tool is
  built on (engine, catalogues, folder picker, designer) one stage per task
  before the tool (`src/client/lib/staged-import.ts`,
  `components/tool-modules.ts`). The development server skips both.
- **Tool panels without Radix tabs and radio groups.** `components/ui/tabs.tsx`
  and a native `ChoiceGroup` replace Radix `Tabs` and `RadioGroup` in the
  editor, designer, document and video panels: same roles, ARIA ids,
  `data-state` hooks, tab stops and arrow-key behaviour, without the presence
  check that forced a style recalculation in each commit, the per-radio size
  observer and hidden form input that forced a layout and a synchronous
  re-render, or the roving-focus collection.
- **Members** shows its access list in React's background pass the first time
  it arrives instead of in the synchronous query update (30–40 ms on a
  runner).
- **Shell queries**: the display-cache persister ignores observer events,
  which cannot change persisted data, instead of rescheduling its write timer
  on each.
- **Gallery** shows storage usage in a background pass the first time it
  arrives: its first sizes build the page's first number formatter, whose
  locale data cost 20–40 ms on a runner, and no longer lengthen the update
  that draws the other results. The **first-use guidance** card likewise first appears in a
  background pass rather than in its queue's synchronous update.
- **No Better Auth client for the background sync check.** The offline sync's
  "same account" check read the session through the Better Auth client, so
  every signed-in page evaluated that client (12–25 ms on a runner) in its
  idle window. `lib/live-session.ts` sends the same `get-session` request
  with the same account boundary: the shown account's id header, the
  account-change fence around the request and the shared
  `assertSessionIdentity` check (a session for another account still
  rejects with "account changed"; a refusal still reports its status).
- **Invitations** shows its list in a background pass the first time it
  arrives (its first dates build the page's date formatter). Deferring the
  video tool's public-configuration query result itself (rather than a
  boolean) made the video page tests re-render without end, so the tools'
  configuration and preset queries stay as they were.
- **Video no longer shifts on a phone** (mobile CLS 0.091 in audit run
  47455800891): the phone layout's wider gutter is keyed to the Video page
  instead of the studio that renders after it, which moved the whole page
  sideways (0.015), and the media pool and inspector render in the same pass
  as the timeline above them instead of being pushed down by it (0.077). A
  first attempt also keyed the in-flow tab bar to the page; measurement run
  47489378229 showed the tab bar then pushed down as the studio grew (CLS
  0.29), so the tab bar was keyed back to the studio; run 47491740224 still
  showed it landing on screen below the studio's first pass (0.12), so it now
  leaves the bottom of the screen once the studio's timeline, its last section
  to render, is in place.

### Screenshot audit reliability — 2026-12-04

The four screenshot profiles of the UI audit failed intermittently in almost
every Deploy run (16 of 36 profile jobs in Deploy runs 47200229740 to
47368214025 and audit 47379635078), which alone stopped deploys. Root causes, from the job logs and from
reproductions against the built gate:

- **The empty editor was captured while the editor was still loading**
  (9 failures, WebKit phone and tablet: `scrollable-region-focusable`, once
  `aria-valid-attr-value`). The script waited only for the page heading, which
  paints before the editor's code arrives. The editor's loading view really
  was inaccessible: its preview area overflows by a few pixels and was a
  scrollable region no keyboard could reach (reproduced on all four profiles
  by holding the editor module). It now clips, as the designer's loading view
  already did. The script waits until no tool is loading before every capture,
  and for the editor's selected tool panel (its panels commit one render after
  its tabs, whose `aria-controls` dangled meanwhile) before the empty-editor
  capture. New e2e test: the editor page passes axe while its module is held.
- **"Requests did not settle before screenshot navigation"** (5 failures,
  Chromium desktop and Android, always the first hard navigation after the
  library-to-editor step). Chromium reports a dedicated worker's script
  request on the page but its completion on the worker's own session; the
  library's preset thumbnails start a worker that the editor navigation
  terminates before its script arrives, so Playwright never ends that request
  and the settle guard waited on it forever. `scripts/lib/request-ledger.mjs`
  counts, from Chromium's own target events, the worker loads whose worker is
  already destroyed, per script URL; any other open request, including a later
  load of the same script, still holds navigation. Browser tests reproduce the
  Playwright behaviour and cover the negative cases.
- Failure evidence now survives: every profile failure records the failing
  page's view (`failed-final-<scheme>.png`), its open, abandoned and failed
  requests (URLs redacted as before), Chromium's own reason for each failed
  load, the page's console errors and its service-worker state, beside the
  captures and in the job log;
  the artifact uploads that JSON, and a failed job prints the gate's classified
  request failures. `audit-ui.yml` takes a manual `kinds` input to measure one
  audit kind; Deploy (`workflow_call`) always runs the full matrix.
- Measured on CI (screenshot-only dispatches of the branch): 47423359153,
  47425668169, 47450194407, 47452541695 and 47454434250 passed all four
  profiles; in 47450194407 and 47452541695 the Android log shows the worker-load
  accounting deciding the settle before `/app/gallery`, where the old guard
  failed. Still open: 47428027862, 47430780286 and 47456494288 failed on Android
  and 47460422662 on desktop: a module the page imported lazily
  (`documents-tool`, `offline-panel`, a dependency of `app-bootstrap`) was
  aborted and the page fell back to the root error ("Failed to fetch dynamically
  imported module"); the earlier desktop "editor tabs never appeared" and phone
  "saved watermark never listed" failures fit the same pattern. The cause is not
  yet proven. The first failure with the new evidence (47456494288, Android,
  hard navigation editor → gallery) shows `app-bootstrap`'s static dependency
  `offline-account` cancelled by the browser itself (`net::ERR_ABORTED`,
  `canceled`) 27 ms after it started and 48 ms after the navigation began, with
  the offline service worker controlling the page, no gate error and no failed
  request for `app-bootstrap` itself. The second (47460422662, desktop, library
  → gallery) shows the same shape without the error page: `icons` cancelled 63
  ms after it started and the app layout's `route` chunk never answered (still
  open after 36 s), again with the offline service worker in control; the settle
  guard reported it correctly. Excluded by reproduction: a service worker
  claiming the page mid-request, and the precache sharing the page's HTTP-cache
  entry (with the gate's `max-age=0, must-revalidate` responses the page makes
  its own request). Every case so far follows a hard navigation within about 50
  ms, on a page the offline service worker controls; the next step is to record
  the main frame's navigations and the worker's fetch outcomes around it.
- After the rebase onto #93 (with the recovery below and the new evidence):
  47475051198 failed all four profiles because the first recovery reloaded on
  every `vite:preloadError` (see below); 47479049736 passed desktop and tablet,
  failed Android on the open failure and phone on a page error the evidence
  then recorded only as `unknown-error`; 47480956578 passed all four profiles,
  with the desktop log again showing the worker-load accounting deciding a
  settle. The Android failure in 47479049736 narrows the open failure: after a
  full navigation (gallery → saved watermark), `alert`, a module the new
  document needed, was cancelled by the browser 50 ms after it started; the
  page had requested no navigation of its own before that; the `/app` error
  boundary then reloaded once as intended; and in the reloaded document the
  app layout's `route` chunk got no answer for 33 s, the same stall as
  47460422662. The stall outlives a reload, so it lies on the request path
  (the offline service worker's fetch handling, or the connections it shares
  with the page) rather than in the page that made the request. The two
  console 404s that appear in every run were, where recorded (47479049736),
  `/api/orgs/:workspace/recent-work`, not a module.
- **A module that failed to download now recovers with one reload** instead of
  leaving the page on "Failed to fetch dynamically imported module"
  (`lib/chunk-recovery.ts`; the `/app` error boundary asks for it). The browser
  keeps a failed module for the life of the document, so only a reload loads
  it again. TanStack Router already did this for its route components only;
  the tools, panels and boot modules reach the `/app` error boundary, which had
  no recovery. Only errors that reach the error screen reload: a first version
  reloaded on every `vite:preloadError`, and screenshot audit 47475051198 showed
  it reloading the library page 22 ms after a 404, at a step every earlier run
  passed without any error on screen (the reload then left Playwright with
  requests it never ended, failing the settle guard). A second failure within a minute (`CHUNK_RELOAD_GUARD_MS`) shows the
  error rather than reload in a loop, and without session storage the error is
  shown at once. A document that is being left cancels its own pending loads
  (WebKit does so as the next navigation starts), and reloading then replaced
  the navigation the user asked for (seen in an e2e run), so failures after
  `beforeunload` are left alone until a back/forward restore (`pageshow`).
  Unit tests cover the classification, the guard and the departing document; a
  new e2e test fails the Documents tool's module once with a 503 and sees one
  reload and a working tool on Chromium, and failed with the recovery removed.
  On WebKit the same test showed the reloaded document failing the import again
  without requesting the module (under Playwright's interception); whether
  Safari does that on a real network failure is not established, so the test
  runs on Chromium only and the guard bounds WebKit to one wasted reload. This
  also covers users on flaky networks and users holding a page across a
  release, whatever the screenshot audit's cancellation turns out to be.
- **Pages taller than Playwright's screenshot limit are captured in slices.**
  After #96 completed the privacy notice, `/privacy` on the 3x phone is taller
  than the 32 767 device pixels Playwright accepts, so dispatch 47489986537
  failed the phone profile there ("Cannot take screenshot larger than 32767
  pixels"). A full-page capture of such a page is now written as consecutive
  slices (`privacy-en-light.png`, `privacy-en-light-part2.png`, …); the
  inventory records how many, and failure screenshots use the same path.
- Failure evidence also records the cross-document navigations the page itself
  requested (Chromium's `Page.frameRequestedNavigation`, with its reason), the
  offline service worker's own failed requests, and the resource URL of each
  console error (a "Failed to load resource" message names it only there); the
  job log prints each page-requested navigation, so a recovery reload stays
  visible when a profile passes.
- After #93, `ci-policy.test.mjs` checks the matrix step itself: `kinds` narrows
  a manual dispatch to one audit kind, refuses unknown values, and
  `workflow_call` has no inputs, so Deploy always selects every audit and
  `audits_ran` keeps meaning "every selected audit ran".

### Workspace sign-in policy; absolute session lifetime — 2026-12-04

- **Require two-step sign-in or a passkey** (production-readiness §7 security
  8, PLAN §4 Q28). A workspace owner or admin can turn this on from the
  workspace's access page (the new "Sign-In Requirement" section). The policy
  is bound to the session: only a session signed in with a passkey, or with the
  password and an authenticator or backup code, satisfies it. The session-create
  hook records that in a new `session.strong_sign_in_at` column (migration
  0027); password-only, Google and Microsoft sign-ins and sessions from before
  the release do not count, even when the account has a passkey. While the
  policy is on, a member using any other session gets 403
  `strong_sign_in_required` from every `/api/orgs/:orgId/...` route, with a
  message in all 12 languages telling them to sign out and sign in again with
  their passkey or authenticator code; a non-member gets the ordinary 403
  `forbidden`, as for a workspace that does not exist. Account routes,
  `/api/auth` and the app shell's bootstrap stay reachable, and the member's
  other workspaces are unaffected. Enforced once, in `requireSession`. Changing
  it needs the owner or admin role and a recent sign-in, and turning it on
  refuses with 409 `strong_sign_in_setup_required` unless the session doing it
  satisfies it. The setting lives in a new server-owned table,
  `workspace_policy` (migration 0027); the role check, the session check, the
  write and the `workspace.sign_in_policy_updated` audit entry are one D1
  batch. The access page rechecks eligibility every time it opens. Personal
  workspaces have the same setting, since their owners can grant others
  access. New route `GET`/`PUT /api/orgs/:orgId/sign-in-policy`; new auth
  endpoints: none.
- **Absolute session lifetime** (PLAN §4 Q26). A session now ends 30 days
  after sign-in however often it is used (`SESSION_ABSOLUTE_LIFETIME_SECONDS`);
  the 7-day idle limit and daily renewal are unchanged. Better Auth has no such
  setting, so `src/worker/auth/session-lifetime.ts` caps every renewal from a
  `session.update.before` hook, and migration 0027 caps sessions created
  before the release (one already older than 30 days ends at deploy). A
  session whose stored expiry has reached the cap is not rewritten on later
  requests: the auth database adapter is wrapped so that Better Auth's session
  lookup sets its per-request "skip session refresh" flag for it, so reaching
  the cap costs one D1 write, not one per request for the last 6 days.
- Migration **0027** (after the audit log's 0026):
  `workspace_policy`, and the session cap. Tests:
  `src/worker/routes/workspace-sign-in-policy.test.ts` (real Better Auth on the
  memory adapter: roles, eligibility, two-step and passkey, refusal and
  recovery, audit, recent sign-in, validation),
  `src/worker/auth/session-lifetime.test.ts`,
  `src/worker/workspace-sign-in-policy.workers.test.ts` (D1),
  `scripts/workspace-policy-migration.test.mjs`, the members page tests in
  `src/client/routes/app/workspace-sign-in-policy-page.test.tsx`, and
  `e2e/workspace-sign-in-policy.spec.ts` (Chromium virtual authenticator). The
  virtual-authenticator helper moved from `e2e/passkeys.spec.ts` into
  `e2e/support.ts`.
- `docs/assurance/asvs-5.0-l2.md`: V7.3.2 (absolute session lifetime) is now
  Met and V7.1.1 Partly; gaps 2 and 3 updated.

### Audit log: paging, export, append-only, retention — 2026-12-04

Production-readiness §7 security item 5.

- **The audit page shows the whole history**, not only the latest 50
  entries: "Load older entries" follows an opaque server cursor (order
  `created_at` DESC, `id` DESC, so a page stays stable while new entries
  arrive). Filters: action prefix (for example `photo.`) and a from/to date
  range, checked in the browser with the same schema the server uses.
- **Export CSV / Export JSON** (owners and admins, the same `audit:read`
  permission as the page): `POST /api/orgs/:orgId/audit/export` streams every
  matching entry in batches of 500, so Worker memory does not grow with the
  history. CSV is RFC 4180 (every field quoted, CRLF, UTF-8 BOM for Excel) and
  injection-safe (a cell starting with `=`, `+`, `-`, `@`, tab or CR gets a
  leading apostrophe). Files are named `lumafoil-audit-log-YYYY-MM-DD.csv|json`,
  responses are `no-store`, and the export is itself recorded as
  `audit_log.exported` before the first byte is sent. It is a POST and needs a
  sign-in from the last ten minutes (the page's GET does not): it writes an
  audit row and hands over the whole trail in one request. The JSON document
  is `{ organizationId, exportedAt, filters, entries }`.
  The browser saves the file only if the same account is still signed in
  when the body has arrived. Each export batch seeks the
  `(organization_id, created_at)` index to its cursor (an explicit
  `created_at <=` bound beside the tie-break), so long histories are read
  once instead of rescanned per batch.
- **Append-only in the database**: migration `0026_audit_log_append_only` adds
  triggers that make D1 refuse every `UPDATE` and `DELETE` on `audit_log`.
  Inserts, and the paths that read audit rows as working data (invitation send
  budget, folder receipts), are unaffected. The one test that aged audit rows
  with an `UPDATE` (invitation send window) now moves the clock instead. The
  runbook describes the manual, recorded purge for a legal obligation.
- **Retention stated**: audit entries are kept for the life of the service
  and survive workspace and account deletion (PLAN Q3); the privacy notice's
  audit section says so in all 12 languages, as do SECURITY.md, the threat
  model and the runbook.
- The admin console's global audit view is unchanged (latest 50). The audit
  page now lives in `components/audit-page.tsx` and the route file only
  points at it: with the page in the route file, the bundler's boot group
  pulled the new audit schemas and their Zod chunks into the `/app` shell
  (156.5 kB gzip against the 140 kB budget); moved out, the shell measures
  139.8 kB and the audit code loads with the route. The old
  `auditQueryOptions` left the boot-path `lib/queries.ts`, and the unused
  `AuditListResponse` type was removed.
- The export's own row is `audit_log.exported` (named after its target type,
  like `workspace_access.added`); `audit.exported` would read as a catalogue
  key to `i18n:check`.
- Tests share `expireCredentialProof` (worker test support) instead of
  repeating the session update.
- Tests: Node route tests for paging (order with tied timestamps, cursor
  stability, page boundaries, filters, invalid cursors), every role, CSV
  escaping (formulas, quotes, commas, raw line breaks, Unicode), the JSON
  shape, recent-sign-in refusal; a workerd test proving D1 rejects `UPDATE`
  and `DELETE` (drizzle and raw SQL) while inserts work, keyset paging over
  real D1 and a streamed export; page tests for paging, filters and export;
  an e2e journey that filters and downloads both formats.

### Privacy notice completed; DPA template — 2026-12-04

- **Privacy notice** (production-readiness §7 security 4), checked against the
  code. New sections:
  - who is responsible, with the contact address;
  - a table of lawful bases for each purpose, with no reliance on consent;
  - a retention table covering sessions, links, invitations, content, sharing
    links, cloud connections, recent work, the audit trail, error reports,
    rate-limit counters, emails, the 30-day database history and data on the
    device;
  - data subject rights and how to use each one in the product: data export,
    account deletion, correction, removing devices and connections, objection;
  - service providers (Cloudflare and Microsoft 365, the only subprocessors in
    the code and operations records);
  - international transfers;
  - "no selling or sharing";
  - cookies, each with its name and lifetime;
  - browser storage (local storage, session storage, IndexedDB, Cache
    Storage);
  - a complaints route to the supervisory authority, linking the EDPB list
    and the UK ICO.

  The photos paragraph now uses the owner's wording: "Your photos are
  watermarked on your device. Nothing is uploaded unless you choose to save or
  share it, and originals never are." The controller is "Lumafoil, the service
  at lumafoil.com". The repository records no legal entity, so the details the
  owner must supply are open as PLAN.md §4 Q27. All new strings are in all 12
  languages.
- `LegalPage` gains optional two-column tables (row headers, labelled by the
  section heading, wrapping at phone width) and a shared map of paragraph
  links, which adds the EDPB and ICO links. `LEGAL_LINKS` moved from
  `src/shared/constants.ts` to `src/shared/legal/constants.ts`, so the links
  load with the legal pages and not with the application shell (the same
  split as #92).
- New `docs/legal/privacy-inventory.md` maps every table, cookie, storage key
  and outside service to its code and retention. New
  `docs/legal/dpa-template.md` is a data processing agreement template for
  workspace customers, based on that inventory and clearly marked as
  unreviewed, with `[OWNER: …]` blanks.
- The audit found three gaps, now recorded: expired sessions that are never
  presented again are not purged until the account is deleted; the audit log's
  `ip_hash` and `user_agent` columns are never written; support-mail and
  backup-export retention are undefined (Q27). The share dialog's "Never"
  expiry is stated rather than hidden.
- Tests: `src/client/routes/legal-pages.test.tsx` (controller, the binding
  photo wording and the absence of "never leaves your device", every table's
  rows, the EDPB and ICO links, the heading outline); new
  `e2e/privacy.spec.ts` (every section and table on `/privacy` with axe, no
  horizontal overflow at 320 px, axe on `/terms`; the legal pages had no
  end-to-end spec before).

### Release: dated owner exception for UI audits — 2026-12-04

- **Deploy can proceed past failed UI audits while the owner's dated
  exception holds** (PLAN Q25), so invited testers get the features merged
  since 2026-09-13. The CI gates (quality, Semgrep, end-to-end and axe on all
  four devices) still must pass on the exact commit; the UI audits still run
  and report. A new first step in the deploy job accepts a failed audit only
  while the repository variable `UI_AUDIT_EXCEPTION_UNTIL` (YYYY-MM-DD, UTC)
  has not passed and the audit workflow reports that its audits ran
  (`audits_ran` output); skipped or cancelled audits, or a failure before any
  audit ran, still block. Budgets are
  unchanged. `scripts/ci-policy.test.mjs` exercises the step's shell.

### Hardening from the ASVS self-assessment — 2026-12-04

- **Provider token endpoints switched off.** Better Auth's `/get-access-token`
  and `/refresh-token` (which hand a sign-in provider's access or refresh token
  to the browser) are in `disabledPaths`; the app never used them, and cloud
  storage keeps its own tokens on the server. Both answer 404 (tested).
- **No ID-token sign-in.** Google and Microsoft sign-in set
  `disableIdTokenSignIn`, so the only way in is the redirect flow with its
  state and PKCE checks.
- **Names in email are cleaned.** Display and workspace names placed in email
  subjects and bodies lose control characters and line breaks (no header or
  line injection) and bidirectional overrides (no spoofed text order), and are
  shortened past 80 characters (tested).
- **Every page has its own browser title** (WCAG 2.4.2): the page's visible
  heading, in the interface language, then "Lumafoil". It follows the heading
  as it appears after a request or changes with the language, checking at
  most once per frame. Started by each page layout, so it stays out of the
  application shell (which remains within its 140 kB budget).

### Smaller application shell — 2026-12-04

- **Feature-only constants left the application shell.** Rolldown places a
  shared module in one chunk whole, so every constant in
  `src/shared/constants.ts` shipped with the initial `/app/*` JavaScript.
  Video limits and encoder choices, cloud provider endpoints and scopes, and
  camera RAW/HEIC settings now live in `src/shared/video/constants.ts`,
  `src/shared/cloud/constants.ts` and `src/shared/camera/constants.ts` and load
  with those features. The shell drops by about 0.7 kB gzip, leaving room
  under its 140 kB budget (it had 51 bytes).

### Account page no longer shifts while it loads — 2026-12-04

- The sign-in methods list and the signed-in devices list now load as a
  row-shaped placeholder the height of the row that always follows (every
  account has a sign-in method and a current session), so the cards below no
  longer move when the lists arrive. The desktop audit had measured the account
  page at 0.0223 cumulative layout shift against its 0.02 budget, with the
  passkeys and devices cards being pushed down.

### Operations and assurance documents; health alert email — 2026-12-04

- **Health alert email** (production-readiness §7 item 11): when the
  five-minute health check fails three times in a row, the site owner gets an
  email through the existing sender (`src/worker/health-alert.ts`, called from
  `runHealthCheck`). Its state lives in R2 (`ops/health-alert-state.json`), not
  in the D1 it checks, and it remembers the owner's verified address from the
  last healthy run (new `UserStore.findSiteOwnerEmail`, read through the
  `site_owner` anchor). One alert per failing streak, at most one per 6 hours,
  one "passing again" email after an alert; nothing is sent if the state
  cannot be saved, so a broken bucket cannot cause repeats. Constants
  `HEALTH_ALERT_*` in `src/shared/constants.ts`. No new secret, binding,
  service or cost. Tests: `src/worker/health-alert.test.ts` (thresholds,
  deduplication, minimum interval, every failure path, console email sender),
  `src/worker/index.test.ts` (through `runHealthCheck`) and
  `src/worker/observability.workers.test.ts` (real D1 and R2, then an
  unreachable D1). Silent by design when the Worker, the cron, R2 or email
  sending itself is down; an outside uptime check stays open (§7 item 7).
- **Operations documents** (§7 item 11): `docs/operations/slos.md` (objectives
  for availability, database health, auth success, API p95 and share links;
  how each is measured today and what is not; error budgets; SEV1–SEV4 with
  Lumafoil examples), `docs/operations/incident-response.md` (one-person
  roles, detection sources, triage checklist, status note and customer email
  templates, links to the runbook procedures) and
  `docs/operations/postmortem-template.md` (blameless).
- **Assurance documents** (§7 item 10): `docs/assurance/asvs-5.0-l2.md`, an
  OWASP ASVS 5.0.0 Level 2 self-assessment of all 253 L1/L2 requirements from
  the official release CSV (88 Met, 96 Partly, 14 Not met, 55 Not applicable;
  Met only with a named test or configuration);
  `docs/assurance/accessibility-statement.md` (WCAG 2.2 AA target, how it is
  tested, known gaps) and `docs/assurance/acr-vpat-2.5.md`, a self-written
  Accessibility Conformance Report in the VPAT 2.5 INT structure (4 Supports,
  1 Partially supports, 6 Not applicable, 45 Not evaluated of 56 A/AA rows).
  The manual screen-reader pass (VoiceOver, NVDA, TalkBack) has not been done.
- **Documentation fix:** `docs/private-accounts.md` said a personal
  workspace's owner is its only member. The code and tests say otherwise: the
  owner can share it through the Members screen's access routes
  (`src/worker/routes/workspace-access.ts`, three seats on the private plan,
  `src/worker/routes/workspace-access.test.ts`); only Better Auth's own
  organization endpoints refuse personal-workspace membership changes. The
  page and `docs/self-hosting.md` now say so.
- Linked from `SECURITY.md`, `docs/runbook.md` and production-readiness §7.

### Calibrated mobile Lighthouse gate — 2026-12-04

- **The mobile audit simulates the same device on every CI runner** (owner
  decision, PLAN Q21). Before each trace the audit measures the host with
  Lighthouse's own benchmark (median of three) and sets the CPU slowdown to
  Lighthouse's 4x scaled by measured index ÷ 2970, the median of 252 CI audit
  jobs. Previously the fixed 4x made results depend on runner speed (the same
  page measured 147–424 ms Total Blocking Time). Budgets are unchanged;
  desktop is unaffected.
- Each mobile run records its measured benchmark index, the reference and the
  multiplier in its diagnostics; the summary states the calibration.
- `scripts/lib/cpu-calibration.mjs` with tests in
  `scripts/cpu-calibration.test.mjs` (part of `test:performance`).

### Supply chain: SBOM, build provenance, Scorecard, dependency review — 2026-12-04

- **CycloneDX SBOM on every CI run** (`npm run sbom -- <file>`, artifact
  `sbom-cyclonedx`): npm's own `npm sbom`, no new dependency. npm's
  `--omit dev` turned out to drop react, react-dom, zod,
  @tanstack/react-router and Better Auth's core packages (they are also
  reached from devDependencies), so the script takes the full tree, removes
  what the lockfile marks `dev`/`devOptional`, names the root after the
  package instead of the checkout folder, and fails unless every production
  dependency is present at its locked version. 217 components in a local
  (macOS) run on 2026-12-04; npm's `--omit dev` output had 184.
- **Deploy attests what it ships**: after `npm run deploy`, SLSA build
  provenance (`actions/attest` 4.2.2) for every Worker bundle file, a SHA-256
  manifest of the 2,500+ static assets and the SBOM, plus an SBOM attestation
  for the bundle; the files are kept as the `release-<commit>` artifact. The
  SBOM is fetched from the same run's CI before the deploy starts. Only the
  deploy job gets `id-token` and `attestations` write. The collection step
  refuses `.dev.vars`/`.env` files, and its shell is exercised by
  `test:ci` (digests, names, missing SBOM, missing bundle, env file).
- **OpenSSF Scorecard** weekly, on main pushes and on branch-protection
  changes; results published to the public Scorecard API and code scanning.
- **Dependency review** on pull requests: high or critical advisories in
  runtime or development dependencies fail it; runtime dependencies must use
  an allow-listed licence (no GPL/AGPL; MPL-2.0, LGPL-3.0 for the HEIC
  decoder WASM and OFL-1.1 fonts allowed with reasons).
- New Actions pins, each the signed release commit of its tag and on the
  allowlist in `.github/repository-policy.json`: `actions/attest` 4.2.2,
  `actions/download-artifact` 8.0.2, `ossf/scorecard-action` 2.6.0,
  `github/codeql-action/upload-sarif` 4.39.5,
  `actions/dependency-review-action` 5.0.1. `actions/attest` is used instead
  of `actions/attest-build-provenance`, now only a wrapper around it.
- The workflow-shell helper in `scripts/ci-policy.test.mjs` now stops a step's
  script at the next step instead of reading on into it.
- Signed commits: how to sign and how to enforce are in the runbook; the
  rule is not enabled (owner decision, PLAN §4 Q23).

### E2E accessibility checks wait for animations — 2026-12-04

- `expectAccessible` now waits for finite CSS animations and transitions to
  finish before running axe. On iPad, axe sometimes measured the navigation
  items mid fade-in (opacity 0 → 1) and reported 4.23:1 contrast for text whose
  resting colours pass; infinite animations such as spinners are not awaited.

### Personal data export — 2026-12-04

- **Account settings → Your data → Download your data**: one JSON file with
  everything Lumafoil keeps about the account (profile, sign-in methods,
  passkey names, devices, workspaces and roles, invitations sent and
  received (including workspace access invitations addressed to the account),
  access links, admissions sent, referral link, connected cloud
  storage, recent activity, preferences and the account's own audit history).
  Passwords, keys and tokens are never included. Photos, watermarks and logos
  stay downloadable from Watermarked Images and Saved Watermarks (Export).
- Server: `POST /api/me/export` (recent sign-in required, account-bound,
  `no-store`, `attachment`), recorded as `account.exported`; a new
  `personalData` store reads D1 by the account's id (or its email for
  invitations addressed to it).
- If the account signs out or another signs in while the file is still
  arriving, nothing is saved.
- Tests: Node route tests (anonymous refused, recent sign-in required, the
  file holds the account's data and none of its secrets), a real-D1 workers
  test (referral link, passkey names without public keys, audit history), and
  page tests for the card. Strings in all 12 languages.

### Passkeys — 2026-12-04

- **Sign in with a passkey** (fingerprint, face or device PIN instead of a
  password): "Sign in with a passkey" on the sign-in page, and where the
  browser supports it, saved passkeys are offered in the email field's
  autofill as soon as the page opens. Closing the device prompt is not
  reported as an error.
- **Account settings → Passkeys**: add a passkey (named after this device),
  rename or remove one (with an inline confirmation); each shows whether it is
  synced across devices or kept on this device only. Adding or removing needs
  a recent sign-in.
- Server: `@better-auth/passkey` 1.7.28 (MIT) with migration `0025_passkey`.
  User verification and discoverable credentials are required, attestation is
  `none`, the relying party is the app's host name. Passkey sign-in counts as
  full credential proof; settings calls carry the account binding and need
  recent proof; sign-in endpoints use the strict rate limiter. New passkey
  error codes are worded in all 12 languages.
- Tests: real Better Auth worker tests (registration options and policy,
  fresh-proof requirement, forged assertions), page tests for the card and the
  sign-in option, and an e2e journey with Chromium's virtual authenticator that
  adds a passkey and signs in with it in a fresh browser.
- Review fixes: a failed passkey request (for example a dropped connection)
  shows its message instead of silently resetting; if the page-load autofill
  request starts late and aborts the button's device prompt, the button asks
  once more and wins; a cancelled "Add a passkey" no longer hides a later
  rename or removal failure.
- E2E locators for the "Sign in" button match exactly, since "Sign in with a
  passkey" now shares its first words.

### Account deletion — 2026-12-04

- **People can delete their own account** from a "Delete account" card at the
  bottom of Account settings. The card says what goes (the personal workspace
  with its photos, presets, logos, folders and sharing links; sign-in methods
  and two-step sign-in; signed-in devices; cloud storage connections) and what
  stays (shared workspaces and work that belong to others, the audit history,
  copies already downloaded or shared). Typing the account's email address
  arms the button; a sign-in from the last ten minutes is required (the shared
  re-sign-in prompt covers it), so Google- and Microsoft-only accounts can
  delete themselves too. Afterwards this device's offline data is cleared like
  a sign-out and a full page load opens the landing page, which confirms the
  deletion (the Worker serves the app shell instead of the static landing for
  `/?accountDeleted=…`, since the static page runs no script).
- **Refusals change nothing and say why**, in all 12 languages: the site
  owner (`ACCOUNT_DELETION_SITE_OWNER`); a personal workspace other people
  were given access to (`ACCOUNT_DELETION_PERSONAL_WORKSPACE_SHARED`); being
  the only owner of a shared workspace that has other members
  (`ACCOUNT_DELETION_SOLE_OWNER`); being the only member of a shared workspace
  that still has content (`ACCOUNT_DELETION_WORKSPACE_HAS_CONTENT`). An empty
  shared workspace the person alone owns is deleted with the account;
  memberships and co-owned workspaces only lose the membership.
- **Administrator removal (`/admin/remove-user`) runs the same checks and
  cleanup.** Before this change it deleted the user row only, leaving the
  personal workspace, its records and its stored files behind with no owner.
- Server: the work happens in Better Auth's `user.delete.before` database hook,
  which both endpoints reach (`src/worker/auth/account-deletion.ts`). Order: the
  refusals; a temporary ban with a marked reason (no new sign-ins, API calls,
  uploads or personal workspace); every stored cloud connection disconnected
  and revoked at Google/Dropbox (provider failures recorded in the audit entry,
  not fatal); one D1 batch that queues every personal photo, thumbnail and logo
  as upload cleanup, revokes personal sharing links, removes presets, photos,
  logos and folders (in the order the foreign keys and triggers need) and
  deletes the planned empty workspaces; then the user row, only while the
  marked ban still holds, which takes sessions, sign-in methods (password,
  linked providers, passkeys), two-step secrets and memberships with it. Any failure lifts the temporary ban (never
  a moderator's) and answers `ACCOUNT_DELETION_PENDING`; sign-in methods stay
  until the very last step. An `account.deleted` audit entry (no email)
  records who deleted it and the cloud revocation results.
- **Storage is emptied by the existing 5-minute cleanup cron**; when it
  releases the last queued file of a deleted account's personal workspace, the
  workspace row itself is removed. Personal workspace creation now refuses a
  banned account, so a request racing the deletion cannot recreate it. No
  migration.
- Tests: real Better Auth Node tests (recent sign-in required, each refusal,
  moderator bans, resuming an unfinished deletion, rollback, Dropbox
  revocation, administrator removal that would orphan a shared workspace);
  D1/R2 worker tests for self and administrator deletion (every key queued, no
  orphaned rows, finalisation after cleanup, shared content kept), each
  refusal, batch rollback and retry, a moderator ban during deletion, the
  bootstrap race and a paused upload; page tests for the card; an e2e journey.
- Privacy notice gains a "Deleting your account" section in every language;
  SECURITY.md gains an "Account deletion" section.
- Review fixes: an upload still inside its lease is left pending rather than
  queued for cleanup at once (it may still be writing; it cannot commit, and
  the cleanup job queues it once the lease runs out), so a late write can never
  leave an untracked file; and the temporary deletion ban expires after 15
  minutes, so if a deletion request dies part-way the person can sign in again
  and retry without an administrator.

### Two-step sign-in — 2026-12-03

- **Password accounts can turn on two-step sign-in** (Account settings): scan
  a QR code (or type the key) into any authenticator app, save ten one-time
  backup codes (copy or download), then confirm with a code from the app.
  Nothing changes until that code is right. Backup codes can be replaced and
  two-step sign-in turned off, each with the password.
- **Sign-in asks for the code after the password**, in place on the sign-in
  page, with "Use a backup code" and "Don't ask again on this device for 30
  days". A correct password alone no longer opens a session for these
  accounts; the finished sign-in counts as fresh credential proof.
- Server: Better Auth's `twoFactor` plugin (TOTP + encrypted backup codes,
  account lockout) with migration `0024_two_factor`. Settings changes need the
  account binding and recent credential proof; code checks and the
  enable/disable password checks use the strict rate limiter.
- Tests: real Better Auth worker tests (setup, wrong and right codes, a code
  without the password step, single-use backup codes, the five-try limit,
  fresh-proof requirement, disable) using an independent RFC 6238
  implementation; page tests for the card and the sign-in step; an e2e journey
  that sets it up and signs in with a backup code and an authenticator code.
- Review fixes: the settings calls carry the client's account binding, so an
  expired recent sign-in opens the shared re-sign-in prompt; administrators
  cannot clear `twoFactorEnabled` through the generic user update; and the
  password checks behind showing the key and replacing backup codes use the
  strict rate limiter.
- SECURITY.md gains a cryptography inventory and post-quantum position.

### CI robustness — 2026-12-04

- **A browser-cache miss restores the nearest older cache** (same runner image
  first, then any): a lockfile or runner-image change now only downloads what
  differs instead of every browser and Ubuntu package. A cold miss on
  2026-12-04 spent the whole 30-minute Quality job on the Ubuntu mirror and
  was cancelled before any test ran.
- **The audit certificate test fails instead of hanging** when it cannot set
  up (for example without OpenSSL 3 on PATH): it now closes the server it had
  already started, so the test process, and `npm run quality`, exit.

### Error and limit messages in the interface language — 2026-12-03

- The empty `errors` catalogue now holds 117 keys in all 12 languages. All 14
  API envelope codes, 43 Better Auth codes the screens can reach (including
  the breached-password refusal) and 15 app auth codes map to
  `errors.api.*` and `errors.auth.*` keys (`lib/error-keys.ts`);
  `describeError` and `describeAuthError` word them in the interface language
  and show the server's English message only for an unknown code. A codeless
  request failure no longer shows its request path: it reads "The server could
  not complete the request (error N)", a transport failure reads as a
  connection problem, and a 429 reads as rate limiting.
- 68 user-visible client throw sites (account changed, offline
  preparation, folders, PDF limits, bulk media, cloud connections and saves,
  signature, preset and photo guards) throw `UserFacingError` with one of 39
  `errors.client.*`/`errors.accountChanged` keys, and the offline status problems are stored as errors
  and shown through `describeError`. The bulk queue's `CodedJobError` is
  replaced by the same mechanism.
- Sign-out, workspace switching, workspace loading, linked accounts and admin
  calls now pass Better Auth's `code` through, so those messages translate
  too. The workspace-deletion refusal gained the code `WORKSPACE_HAS_CONTENT`,
  and the human-verification outage code `UNKNOWN_ERROR` became
  `HUMAN_VERIFICATION_UNAVAILABLE` so it cannot be confused with other
  failures.
- Still English, listed in production-readiness §2 and `docs/i18n/README.md`:
  video export failures, cloud-provider HTTP detail messages, the bulk CSV
  report detail, stored offline-operation errors, internal invariants and
  Worker-rendered email.

### Small defects from the readiness backlog — 2026-12-03

- **JPEG metadata reads only the first MiB of a file** (`METADATA_HEAD_BYTES`):
  JPEG Exif and XMP segments must come before the image data, so a 40 MB JPEG
  is no longer loaded whole to read its camera fields; the segment walker
  already stopped cleanly at a truncated end. PNG and other formats may store
  metadata after the image data, so they are still read whole. Tests feed a
  large JPEG (never read whole) and a PNG whose XMP sits beyond the first MiB.
- **Bulk's finish summary counts photos with their own adjustments**
  ("…, custom adjustments: 1"), in all twelve languages.
- **The Emoji group has the 96 planned emoji** (🌊 and 🎯 added; ⚡ was already
  in Nature, which the no-duplicates test caught). A test pins the count.
- **iPhone video dock over Play: verified fixed.** At 390x664 with a video
  loaded, Play's centre hit-tests to Play itself at the top of the page and
  when scrolled; the backlog item was stale and is removed.

### HEIC photos — 2026-12-03

- **iPhone HEIC/HEIF photos open in the editor, Bulk and the watch folder in
  every browser.** Safari decodes them itself; elsewhere libheif 1.23.5 and
  libde265 1.0.15 (LGPL-3.0, WASM, in a dedicated worker loaded only when a
  HEIC photo is opened) do. Either way the photo becomes an upright JPEG on the
  device, with the same base name and a compact Exif block built from the
  camera fields (make, model, lens, exposure, capture time with offset, GPS),
  so `{camera}`, `{taken}`, `{location}` and the metadata policy work as for
  any photo. The decoder is not part of the offline install.
- **Licensing:** the decoder ships unmodified from its own files; the notice,
  the full LGPL text and source pointers are in `/open-source.md`, and the build
  fails if they fall out of step with the installed version. Libraries used
  only in Web Workers (FlashRaw, libheif) were missing from
  `/third-party-licenses.md`, which Vite generates from the main bundle only;
  `scripts/worker-licenses.mjs` now adds them and the built-output test checks
  both.
- **Tests:** a real 96x64 HEIC fixture (made with macOS `sips`, tagged with
  `exiftool`) through the libheif worker in Chromium (pixels, size, Exif, GPS,
  capture time, damaged file); admission by extension and reported type; the
  watch folder; and an editor and Bulk e2e journey on desktop Chrome (libheif)
  and WebKit (native decoder).
- The "same base name, `.jpg`" rule for converted photos is now one helper
  (`lib/converted-jpeg-name.ts`) shared by RAW and HEIC.

### Signed-in devices — 2026-12-03

- **Account settings lists every signed-in device** ("Safari on iPhone",
  "Chrome on Windows"), this device first and the rest by latest activity,
  with when each was last active. Any other device can be signed out, or all
  of them at once ("Sign out of all other devices"); this one cannot be signed
  out from the list. Signing out elsewhere is protective, so it needs no fresh
  password; the Worker already allowed Better Auth's session endpoints for
  signed-in accounts. IP addresses are not shown. Strings in all twelve
  languages.
- Tests: device naming for the common browsers and systems (unknown stays
  unknown); the card's order, per-device and all-others sign-out and load
  failure; and an e2e journey on desktop and iPhone where a second sign-in in
  another browser is listed and, once signed out, its next request is signed
  out.

### Mark and offline-store schemas built on first parse — 2026-12-03

- `watermark.ts` and `offline-model.ts`, which every app page loads, build their
  discriminated unions and private parts in one memoized builder on first
  parse; the exports are `z.lazy` wrappers. `styleSchema` stays eager because
  the video keyframe schema reads its structure. Paired CI runs put the effect
  at about −6% Total Blocking Time at equal runner speed, within noise; the
  same fit shows TBT scaling roughly as benchmarkIndex^-3 (production-readiness
  §1a). 3173 unit and browser tests pass unchanged.

### Shared boot cost measured — 2026-12-03

- production-readiness §1a records what every app page still pays at boot
  after #68–#73 (traces of four light pages): main-chunk evaluation, the
  remaining Zod schemas and Zod's own setup, the first date formatter, and
  router setup. A light page meets the 150 ms budget only on fast CI runners;
  slow runners need about half the shell's boot work removed.

### Status after the mobile performance work — 2026-12-03

- `STATUS.md` lists #66–#73. The readiness backlog has a new §6c on CI
  robustness (the slow Ubuntu mirror, the cache from #72, and the container
  image as the fallback), and its section order is now 6, 6a, 6b, 6c.

### WebKit page crash during preview rendering — 2026-12-03

- **Found the cause of the iPhone/iPad e2e flakes** (`documents.spec.ts:90`,
  `library.spec.ts:49`): the WebKit page process crashed while the preview
  handed its photo to the engine worker. Tracing every step on CI put each
  crash between the request and the worker's first message, every time on the
  first render after a new subject. Transferring the ImageBitmap was the
  trigger: with it the journey crashed in 3 and 7 of 24 runs; sending the pixels
  instead, 0 of 24. On a Mac, WebKit never crashed (40 of 40), so this is
  WebKit's Linux port, not Safari, but CI must be reliable.
- **Previews now keep their subject as pixel data** and every render sends the
  engine a copy; the engine (worker or main thread) turns it into a bitmap on
  its own thread. The pixels are read once per subject and copied per render
  (a memory copy, about 5 MB at the 1280-pixel preview size); the subject canvas
  is no longer kept. Bulk and full-size export still
  transfer bitmaps; they have not crashed in tests, and are noted in the
  readiness backlog.
- Tests: both engines draw pixel data exactly as a bitmap and leave the
  caller's copy intact; the preview sends pixel data, the same pixels on every
  render (fails against the old renderer).

### CI caches browsers and their Ubuntu packages — 2026-12-03

- **The setup action restores Playwright's browsers and the Ubuntu packages
  they need from the Actions cache** before `playwright install --with-deps`,
  and saves them straight after a miss. On 2026-12-03 the runners' Ubuntu
  mirror took 20–23 minutes to deliver those packages, so Quality and e2e jobs
  hit their 30-minute limit before any test ran (PRs #70, #71). apt checks each
  cached package against the signed package index and downloads any that
  differ, so the cache saves time without being trusted for content. The key
  changes with the runner image and the lockfile.
- `actions/cache/restore` and `actions/cache/save` 6.1.0 (signed release
  commit `55cc834`) are on the Actions allowlist and in
  `.github/repository-policy.json`; the pin check now accepts actions in a
  repository subfolder.

### Saved-watermark thumbnails share one renderer — 2026-12-03

- **Recent work's saved-watermark thumbnails share one preview renderer per
  workspace** (`lib/preset-thumbnails.ts`) and render one at a time. Each card
  used to create its own renderer, which started its own engine (a dedicated
  Worker where OffscreenCanvas exists) and decoded and scaled the sample scene
  on the main thread, so a list of saved watermarks paid that once per row.
  Cards that leave before their turn are skipped; the renderer is disposed when
  the last card lets go.
- Page tests never exercised these thumbnails: the per-card renderer was the
  real one, its sample-scene request failed against the test API and the error
  was swallowed. The new component test mocks the shared module instead and
  fails against the old per-card code.

### Editor and video tools render after the canvas — 2026-12-03

- **The editor's tool panels and the video inspector and timeline render in
  React's background pass** (`AfterFirstCommit`), after the canvas, preview and
  tool tabs have committed. Their rendering is time-sliced and they commit on
  their own, so the first commit is smaller and the work no longer forms one
  long task on phones. Measured on CI, on runners of similar speed (benchmark
  index 3404 and 3528): private-editor-empty mobile Total Blocking Time 270 →
  178 ms (median of five).
- **Runner speed decides much of the mobile result.** In paired runs, the
  unchanged audit page measured 424 ms on a slow runner (benchmark index 2281)
  and 147 ms on a fast one (4180). Lighthouse's guidance would raise, not lower,
  the CPU multiplier on these runners, so calibrating it is no shortcut;
  recorded in production-readiness §1a.
- **The auth client loads with the first offline-sync check.** Offline sync
  imported the Better Auth client statically, so every signed-in page
  evaluated it at boot with the offline panel; it now loads on demand like
  everywhere else on signed-in pages. The live session check is unchanged.

### Schemas built on first use — 2026-12-03

- **84 exported top-level Zod schemas are wrapped in `z.lazy`**, so loading a
  page no longer constructs every schema its modules declare. Zod schema
  construction was the largest single module-evaluation cost in mobile traces
  (production-readiness §1a). Schemas whose structure callers read (`.shape`,
  `.extend`, `.pick`, `.omit`, `.keyof`, discriminated-union options) stay
  eager; the convention is in PLAN.md §5.5. Measured on CI: pages audited on
  runners of similar speed lost 20–82 ms of Total Blocking Time; runner speed
  varied too much between runs for a precise figure. No behaviour change: 3165
  unit and browser tests and 86 Workers tests pass unchanged.

### Mobile blocking time measured; size formatting reuses its formatter — 2026-12-03

- **Where mobile Total Blocking Time goes is now recorded** in
  production-readiness §1a: CPU traces of the 13 pages over budget, mapped to
  source. React rendering and effects, module evaluation (Zod schema
  construction alone is about a third of it) and layout passes make up the
  cost, spread across many 15–70 ms tasks that the simulated 4x slower CPU turns
  into blocking. The section also records how to re-measure.
- **`formatBytes` reuses one `Intl.NumberFormat` per unit, precision and
  language** instead of building one per call; list views format a size for
  every row.

### Prettier 3.10.1; upgrades waiting on upstream — 2026-12-03

- **Prettier 3.10.1** (supersedes Dependabot #62; released 2026-11-12). It
  reformats nothing in this repository.
- **`@testing-library/jest-dom` 8 is not taken** (Dependabot #63 closed): it
  requires Vitest 5, and the Workers test pool still requires Vitest 4. Recorded
  in the readiness backlog (§6b) to upgrade together later.
- **`native-codecs.yml` is manual only.** Its push trigger named a branch that
  no longer exists, so it could never fire; the workflow runs from the Actions
  tab when the WebKit codec contract needs checking.

### Faster PDF page previews — 2026-12-03

- **Documents draws each preview page at the preview's own size (1280 px on
  the long side) instead of 2000 px.** The preview renderer already reduced
  every page to 1280 px before drawing marks, so the extra pixels only cost
  time: rasterising, then encoding the page as PNG on the main thread, then
  decoding it again. WebKit encodes a 2000-pixel page about ten times slower
  than Chromium (385 ms against 41 ms on a Mac), and on slow CI runners the
  first page of a PDF was still "Rendering preview" after 10 s on iPhone and
  iPad (2026-12-03; three attempts in one run, once in another). The page had
  been rasterised each time, so the wait was in this hand-off. The stall did
  not reproduce locally (16 of 16 WebKit runs passed), so whether this removes
  it entirely is judged by CI. Exports are unchanged: they keep the original
  vector pages. The 1280-pixel limit is now one shared constant
  (`PREVIEW_MAX_SIDE`).

### eslint-plugin-unicorn 80 — 2026-12-03

- **eslint-plugin-unicorn 74.0.0 → 80.0.0** (Dependabot #10), pinned exactly;
  its peer range (`eslint >=10.4`) is met by eslint 10.15.0.
- **One documented opt-out:** `unicorn/no-asterisk-prefix-in-documentation-comments`
  is off (PLAN §9). It bans the ` * ` line prefix that Prettier, TSDoc and
  every editor write in multi-line doc comments, and flagged 419 of them.
- **221 other findings fixed, no suppressions.** The autofixer handled 135
  (guard clauses turned into early `return`/`continue`, `if`/`return` pairs
  into ternaries, `TypeError` for type-check guards, `Set` methods); the
  other 86 were rewritten by hand, each behaviour-neutral:
  - Optional positional parameters folded into one options object:
    `apiRequest`/`fetchJson` take the live session as `liveAccount` inside
    the request init, `runNode(entry, { args, env })`,
    `initI18n({ locale, catalogues })`,
    `new PreviewRenderer(loadLogo, { engine, backend })`,
    `exportFull(input, output, { transform, tokenOutput })` and
    `watermarkPdf(input, rasterise, { assetNotice, perPage, signal })`.
  - Booleans and boolean-returning helpers renamed (`canPreviewFont`,
    `isPermitted`, `isValidTree` and test doubles); parameters that always
    received the same value removed (`deploy.mjs` now has `runWrangler`);
    single-use types moved into the function that uses them;
    `cond ? false : x` ternaries written as plain `&&`/`||` expressions.
  - Bulk's size choices are now checked against `LONG_EDGE_PRESETS` with a
    type guard instead of a type assertion.
- **Red drills:** four anchors drifted with the rewrites (share sheet,
  invisible-mark checksum, logo-cleanup tolerance, PDF placement); each was
  re-anchored to the same mutation and re-run red. All 94 anchors resolve.
- No real defects surfaced; every rewrite preserves the previous behaviour,
  including `null` versus `undefined` handling in the new defaults.

### Review fixes for the polish batch — 2026-12-03

- **Bulk's invisible-mark size check counts a photo's own adjustments.** A
  photo adjusted in Bulk ("Adjust") was checked at its original size, so a
  small photo enlarged by its adjustment was refused although the finished
  image had room. The finished size is now worked out with the same arithmetic
  the renderer uses (`engine/output-size.ts`, shared by the pipeline and Bulk);
  a browser test proves the rendered size equals the prediction for turns,
  straightening, crops, resizes and frames. The `{width}` and `{height}` tokens
  of adjusted photos now give the finished size too.
- **The account's saved language is retried if it could not be loaded.** If
  the language file failed to download at sign-in, the session was still
  marked as handled and the saved language was never applied. The session is
  now remembered only once the language is in place.
- **Previews follow a language switch.** `{date}`, `{time}` and `{taken}`
  stamps follow the interface language, but the preview was not redrawn when
  only the language changed, so it could show the old language while export
  used the new one. The page language is also set before the switch is
  announced, so anything redrawn reads the new language.

### Stable iPad journeys in CI — 2026-12-03

- **iPad (WebKit) e2e also runs one journey at a time, in two shards**, as
  iPhone has since #57. With two concurrent journeys the 4-vCPU runner was
  starved here too: on 2026-12-03 a one-page PDF was still "Rendering preview"
  after 10 s in `documents.spec.ts` (passed on retry), and the editor's tool
  code was still downloading when `navigation.spec.ts` measured the layout. That
  test now waits for the toolbox before measuring. The required aggregate check
  demands both iPad shards' receipts.

### Status and backlog brought up to date — 2026-12-03

- `STATUS.md`, `docs/plans/production-readiness.md` and `docs/i18n/README.md`
  now describe `main` after #32, #46, #49, #54, #57 and #61: the fixed defects,
  merged pull requests and shipped RAW input are struck, three duplicated
  backlog lines left by merging the batch are removed, and the only open pull
  request is #10.

### Deploy could not start; Actions pins checked against the allowlist — 2026-12-03

- **Every Deploy since 2026-12-03 01:42 UTC ended in `startup_failure`.**
  Dependabot #31 moved `actions/setup-node` to 7.1.0 (`949feb2`) in
  `audit-ui.yml` only. The repository allows only listed, SHA-pinned actions,
  and that pin was not listed, so GitHub refused to start the Deploy workflow
  that calls the UI audit. Pull-request CI never runs the UI audit, so nothing
  failed on the pull request. The pin (the signed `v7.1.0` release commit) was
  added to the live allowlist on 2026-12-03, and the composite
  `setup-node-gitleaks` action moved to the same pin, so one setup-node version
  is used everywhere.
- **`actions/upload-artifact` 7.0.2 (Dependabot #32).** The new pin is the
  signed `v7.0.2` release commit (`cf430e0`, published 2026-10-07).
- **New check (`test:ci`):** every remote `uses:` in a workflow or composite
  action must be a full commit SHA listed in `.github/repository-policy.json`,
  and every listed entry must still be used. The policy file now names only
  checkout 7.0.1, setup-node 7.1.0 and upload-artifact 7.0.2. After #32
  merged, the older 7.0.0 and 7.0.1 entries were removed from the live
  allowlist and `npm run github:verify` passed (13 of 13 endpoints).
- **Dependabot also updates the composite actions** in `.github/actions/*`,
  not only the workflows, so a bump cannot split the pins again.

### Stable iPhone journeys in CI — 2026-12-02

- **WebKit (iPhone) e2e runs one journey at a time, in two CI shards.** On a
  4-vCPU runner two concurrent WebKit journeys, each with up to three engine
  workers, starved the browser: Bulk's twenty-photo batch stalled at 14 of 20,
  menu options and library links never became "stable", and the page was
  closed mid-test (`library.spec.ts:49`, the crash the audit had no cause for).
  The `iphone` project now has `workers: 1`, and CI runs it as shards 1/2 and
  2/2 so each stays well inside the 30-minute job limit. The required
  aggregate check demands both shards' receipts. Other devices are unchanged.

### Breached passwords refused in production — 2026-12-02

- **New passwords are checked against Have I Been Pwned in production**
  (Better Auth's `haveIBeenPwned` plugin on sign-up, password change and
  reset). Only the first five characters of the password's SHA-1 leave the
  Worker (k-anonymity, padded responses). A breached password is refused with
  "This password has appeared in a data breach…"; if the service cannot be
  reached the request fails rather than skipping the check. Development and
  tests keep it off so they never depend on an outside service; a Node test
  turns it on against a stubbed range API (refused, accepted, fails closed,
  nothing sent when off). The privacy page's account section discloses the
  check in all 12 languages.

### Invisible mark wording and Bulk capacity — 2026-12-02

- **Verify's "Invisible mark found" title is translated** (it was the one
  hard-coded English string on that page).
- **The export hint says plainly what the mark survives:** saving as PNG and
  nothing else; JPEG or WebP copies, resizing, cropping and screenshots remove
  it. M15 specified this honesty paragraph; the hint had been cut to "Survives
  PNG only."
- **Bulk checks each photo's capacity before drawing.** A photo too small for
  the invisible message now fails with a translated explanation ("too small to
  carry the invisible message…") instead of the engine's English "needs N
  pixels" text (`canCarryInvisibleMark`, `CodedJobError`, `JobState.errorCode`).

### Dates, sizes and date stamps follow the interface language — 2026-12-02

- **List dates, file sizes and the `{date}`, `{time}` and `{taken}` stamps use
  the chosen interface language.** They used the browser's language (dates and
  stamps) or fixed English units (sizes), so a German interface on an English
  browser showed "Jul 4, 2026" and "1.5 MB". Formatting now reads the language
  `i18n/index.ts` sets on `<html lang>` (`appLocale`), caches one formatter per
  format and language, and passes the language into token resolution
  (`TextTokenContext.locale`). Sizes keep their binary multiples.

### Video output and audio lines translated — 2026-12-02

- **"Saves as MP4 (H.264)" and the audio summary are in the interface
  language.** Both were English sentences built in `video/plan.ts`; the
  container, video and audio codec names stay as data (`outputNames`,
  `audioSummary`) and the sentences live in the catalogues
  (`video.output.savesAs`, `video.audio.none|copy|reencode`) in all 12
  languages. English wording is unchanged.

### Sentence case in six languages — 2026-12-02

- **French, Spanish, Italian, Brazilian Portuguese, Dutch and Russian labels
  use their languages' sentence case.** English-style Title Case had been
  applied to every word of 92–109 labels per language (commit `0d764ec`, e.g.
  "Ajouter Des Fichiers", "Пакетная Обработка"). Only labels whose every word
  was capitalised changed; the first word, words after a full stop, colon,
  middle dot or dash, acronyms (GPS, PDF, QR), brands (Lumafoil, Google Drive,
  Dropbox, OneDrive) and plan names keep their capitals. German keeps its noun
  capitals; the other languages have no letter case.

### Dependency maintenance — 2026-12-02

- **wrangler 4.168.0** (Dependabot #11, published 2026-11-24, inside the
  seven-day policy). The regenerated `worker-configuration.d.ts` carries the
  newer runtime types; typecheck and the 86 workerd tests pass.

### security.txt — 2026-12-02

- **`/.well-known/security.txt` (RFC 9116)** names the security email and
  GitHub private reporting, the canonical URL and the policy. A `test:ci` check
  fails when the file is under 30 days from its `Expires` date, so it is
  renewed instead of quietly lapsing.

### Polish from the 2026-12-01 audit

- **The location token warns before it is inserted.** "Insert detail" now
  says, under Location (GPS), that it shows where the photo was taken; the
  M13 certification claimed this warning but the menu never showed it.
- **Emoji marks explain their colours.** Under Contrast, an emoji symbol shows
  that emoji keep their own colours and the ink only tints the outline and
  shadow (the colour control stays, because it still sets those).
- **Video export shows the time left.** Once a few percent is done and two
  seconds have passed, the progress bar shows "About N minutes left" (or
  seconds, in steps of five), from the pace so far (`exportTimeLeft`,
  `remainingForDisplay`, `VIDEO_ETA`). M17 promised an ETA that the tool never
  displayed. All new text is translated into the 12 interface languages.

### Camera RAW photos — 2026-12-02

- **Canon, Nikon, Sony, Fujifilm and other camera RAW files open in the
  editor and Bulk.** CR2, CR3, NEF, NRW, ARW, RAF, ORF, RW2, PEF, SRW, DNG and
  the other formats FlashRaw reads are converted on the device in a dedicated
  worker (FlashRaw 0.5.0, WASM): the camera's own full-size preview when the
  file has one (Canon and Nikon: a few milliseconds), otherwise a decode of the
  sensor data with the camera's white balance and colour matrix (Sony's
  previews are 1616×1080, so Sony files are decoded; 3–7 s for 24–45 MP on a
  laptop). Touch devices decode frames above 24 MP at half size to stay within
  memory. The result continues as a JPEG with the same base name and a compact
  Exif block built from the parsed camera fields (`buildExif`), so `{camera}`,
  `{iso}`, `{taken}` and the metadata policy work as for any photo. Tested on
  real Canon 5D Mark II (CR2), Canon R6 Mark III (CR3), Nikon D850 (NEF), Sony
  A7 III (ARW) and Fujifilm X-T3 (RAF) files, by a browser test on synthetic
  DNGs through both paths, and by an e2e journey. The decoder is not part of
  the offline install; the first RAW photo needs a connection.
- **Review fixes before merge (2026-12-03).** Four gaps found in review, each
  now covered by a test: Bulk's "Adjust" dialog opened a RAW photo as "not an
  image" (it now converts the photo the same way the batch does); one damaged
  RAW in a selection kept every photo out of the batch (its metadata read now
  yields nothing, as a damaged JPEG's does, and the file fails on its own); the
  watch folder skipped RAW files, which carry no image MIME type (they are now
  admitted by extension); and a failed decoder download stuck until the app was
  reloaded (the next RAW photo now retries it). Global branch coverage dipped
  to 84.83% because `raw-worker.ts` runs where V8 coverage cannot see it; like
  the engine and video worker entries it is excluded and proven by browser
  tests instead.

### Data lists render in the interruptible pass — 2026-12-02

- **Library, gallery, admin users, account, recent work and the editor's
  preset list render query results from a deferred copy.** TanStack
  Query delivers results through an external store, whose updates React always
  renders synchronously, so each page drew its whole list in one long task when
  data arrived (46–180 ms per page in CI traces, before the 4× throttle). With
  `useDeferredValue` the synchronous update touches only the loading state and
  the list is drawn in React's interruptible background pass, the change that
  took Bulk's median from 676 ms to about 250 ms. The gallery's selection
  controls and these lists appear one interruptible render later; tests wait
  for them, and the navigation journey now waits for the video workspace
  itself rather than only the page heading, which paints first. Workspace access (members) stays synchronous: its deferred copy
  caught up after a click and cleared the "Link copied." confirmation.

### Documentation brought up to date — 2026-12-01

- **`STATUS.md` is the place to resume.** A short root file records main and
  production state, the deploy blocker, open PRs, where unmerged work lives,
  binding owner decisions and local setup, with the rule to update it whenever
  work pauses or a PR merges. AGENTS.md, CLAUDE.md, the Copilot and Cursor rule
  files, the README "Project status" link and the PR template point to it.
  CLAUDE.md, the Copilot instructions and the Cursor rule now point to AGENTS.md
  instead of restating its rules, and AGENTS.md gained the Node 24 / Python /
  :5273 environment, the mobile Lighthouse command and the binding owner
  decisions. The "current video PR" sentence and the strict "certify before the
  next milestone" wording were replaced by the current M19 state.
- **PLAN.md history moved, not deleted.** The 2026-10-01..04 restack log and the
  superseded "Consolidated Completion Backlog", "Active goal", "Current Release
  Evidence" and "Earlier Release Evidence" sections moved verbatim to
  `docs/history/plan-log-2026-09-to-2026-10.md`. §1 now opens with the product
  summary, the 2026-10-01 paid-plan, 2026-11-30 closed-until-hand-test and
  2026-12-01 no-spend decisions, and the production state.
- **PLAN.md reconciled with the code.** Milestone headings use one vocabulary
  (implemented / certified / tagged / deployed); the v1.9.0 and v1.10.0 boxes
  are ticked (tags and releases exist); the M13 `{location}` GPS-hint UX box is
  unticked and the M17 "frame count + ETA" claim corrected (no ETA is shown).
  `run_worker_first`, the referrer policy, impersonation (disabled), the
  `blowmoney.net` residual risk, :5173 references, the prerender and
  bundle-budget wiring, §3.2 tool versions, the §3.4 layout and workflows, the
  broken pdfjs-dist table row and the removed MSAL row were corrected. §9 lost
  the Web Analytics and `npm audit` rows, got the current cloud-storage CSP and
  COOP reasons, and gained the missing `'wasm-unsafe-eval'` row. §4 records
  four OPEN owner decisions (Q15 Workers Paid plan under "no spend", Q16
  Codex-era scope items, Q17 final paid-plan shape, Q18 tagging 2.0.0) and the
  answered feature-freeze and localisation questions; Q5, Q14 and Q2 were
  corrected.
- **SECURITY.md and the threat model say what is deployed.** Controls added
  after the 2026-09-13 deploy (private membership, recent credential proof,
  workspace capacity/seats/creation, mandatory Turnstile, multitrack video) are
  marked "on main, not yet deployed". Dependency status is the 2026-12-01 result
  (`npm audit` 0, no open code-scanning or Dependabot alerts); the old audit and
  CI receipts moved verbatim to
  `docs/history/security-receipts-2026-10-to-2026-11.md`. New entries cover URL
  import (SSRF), the share-target service worker, preset import, the watch
  folder and the invisible mark (not a security control). The dev route is
  `/api/dev/promote-site-owner`; quotas are per-workspace plan quotas. The
  threat model gained the cloud OAuth, URL-import, Worker-first page,
  share-target and cron boundaries and lost the resolved esbuild risk.
- **Operations and account docs.** The runbook has a "Next production deploy"
  checklist (0018–0023, the 0023 duplicate-key preflight, a pointer to the
  private pre-merge record) and no longer calls 0018/0019 unmerged; the Stripe
  note points to the private checkpoint instead of claiming sign-up is pending.
  Self-hosting states that production requires Turnstile keys and lists the
  cloud secrets; private-accounts describes the 0018 two-admission budget; CI/CD
  cites the current Lighthouse result.
- **Plans and supporting docs.** `public-billing.md` opens with a short status
  (old paragraphs in `docs/history/public-billing-status-2026-10.md`), records
  the 2026-11-30 and 2026-12-01 decisions and both plan shapes pending Q17;
  `docs/plans/README.md`, competitor research, brand, benchmarks and the i18n
  README were corrected; `production-readiness.md` gained a "Production deploy"
  row and the current Dependabot, red-drill and locale state. Superseded records
  (`ci-release-gates.md`, `readiness.md`, `audit-inventory.md`,
  `red-drill-manifest.md`, `parallel-ci.md`, `quality.md`, the M16/M17 specs and
  the M19 dated sections and ledger) carry a "Historical — superseded by …"
  banner instead of being rewritten. The `[2.0.0]` heading below gained a note
  that no tag exists.
- **Open owner questions answered.** The Workers Paid plan stays; paid plans
  are Free / Starter / Pro / Team; support tickets and notifications are kept,
  paid referrals wait for open paid plans, AI support automation and donations
  are dropped; `v2.0.0` is tagged when certified and deployed (PLAN §4
  Q15–Q18, STATUS.md).

### Production readiness backlog — 2026-12-01

- **One list of what is still open.** `docs/plans/production-readiness.md`
  records the 2026-12-01 audit of every milestone plan against the code and
  tests (failing gates, defects, missing tests and evidence, manual
  certification, unbuilt features, documentation drift) and the agreed
  free-only enhancements. `docs/plans/README.md` no longer says the product
  stays free.

### Dependency maintenance — 2026-12-01

- **Prerender page map renamed for react-refresh 0.5.8.** The plugin's
  component-name pattern now accepts underscores, so the build-time
  `PUBLIC_PAGES` map in `src/client/prerender.tsx` read as a local component
  and failed `only-export-components` on Dependabot PR #46. It is now
  `publicPageComponents`; no behaviour change.

### Saved language follows the account — 2026-12-01

- **The account's language now applies at sign-in.** `PATCH /api/me` saved the
  chosen language, but the client's session schema dropped the field, so it
  never followed the user to another device. The session now keeps `locale`
  (validated against the supported codes), and the signed-in layout applies it
  the first time each session is seen on a device
  (`src/client/lib/account-locale.ts`). Later choices on that device are saved
  to the account by the language menu, so the account copy never undoes them.

### Red drills re-anchored — 2026-12-01

- **Eight drifted drills find their code again.** Letter spacing, curve,
  pause, CSV quoting, video every-frame marks, PDF last page, the RTL physical
  utility and the iPhone menu button each searched for a line that had since
  been rewritten, so the drill runner stopped as stale. Each now targets the
  current line, and the curve drill moved to `curved-text.browser.test.ts`
  because `text-layout.test.ts` no longer covers curves. Then the full suite
  ran: 94 of 94 drills went red (`docs/red-drill/2026-12-01.md`).

### Scan findings — 2026-12-01

- **Hono 4.13.16.** Closes Dependabot alerts 50–59. The Worker uses `csrf()`,
  which before 4.13.16 did not check hyperlink-auditing (`text/ping`) requests;
  the same release fixes `mount()` prefix middleware bypass, `validator('form')`
  skipping multipart requests, RegExpRouter skipping wildcard middleware and
  `css` helper escaping. `smol-toml` moves to 1.9.1 inside knip's range.
- **Lint stack on minimatch 11 (alert 49, GHSA-g3hv-75wg-m249; glob
  GHSA-qxr8-q827-836c).** eslint 10.15.0, typescript-eslint 8.74.0 and
  eslint-plugin-import-x 4.18.1 accept minimatch 11 (11.0.9); dpdm and
  Lighthouse's Sentry bundler plugins take glob 14.0.6 through scoped
  overrides. import-x 4.18 fixed its `order` comparator so parent imports
  consistently sort before sibling imports; the autofix reorders those imports
  across the tree with no other change. typescript-eslint 8.74 reports newly
  typed deprecations: Zod refinements use `error` instead of `message`, the
  AAC timing check asks for `quality`, the jsdom media-query double drops
  `addListener`/`removeListener`, and Better Auth's
  `requireLocalEmailVerified: true` (its default, and unconditional from the
  next minor) is no longer set explicitly.
- **cross-spawn 7.1.2 (GHSA-ghv9-86vm-4v8m).** The critical advisory
  (published 2026-12-01) is Windows-only command injection through batch-file
  arguments; here cross-spawn is only eslint's development dependency. Every
  fixed release is younger than the seven-day `min-release-age`, so 7.1.2 was
  taken as a reviewed one-package exception instead of leaving the audit gate
  red: same sole maintainer as 7.0.6, unchanged dependencies, no install
  scripts, a diff limited to cmd.exe escaping, and tarball sources identical
  to the upstream `v7.1.2` tag. The lockfile moved with
  `npm update cross-spawn --min-release-age=0`; `.npmrc` is unchanged.
- **ws 8.23.0 (GHSA-37g9-w4hg-h9qr).** The high advisory (published
  2026-12-01) is memory exhaustion through unbounded automatic pong replies.
  miniflare pins `ws` 8.21.0 exactly, so a root override pins 8.23.0 (published
  2026-11-12, inside the release-age policy) for miniflare and puppeteer-core.
- **Semgrep also rescans main weekly.** `sast.yml` keeps running inside PR CI
  and the main deployment, and now also runs every Monday and on demand, so
  rules published after the last merge still reach unchanged code. CodeQL's
  default setup already scans main on push and weekly.
- **Audit proxies cannot be pointed at another host (CodeQL 1, 2).** Both
  already refused a request target whose origin differed from the configured
  gate. Requests are now built from the configured upstream's host, port and
  scheme (`upstreamRequestOptions`), with only the validated path taken from
  the incoming request.
- **Files are checked and read through one descriptor (CodeQL 3–6).** The
  publication scanner (built files, working candidates and private `.env`
  values) opens first, confirms the descriptor is the path's own regular file
  (same device and inode, not a link), and reads through it, so a path swapped
  between check and read is reported instead of scanned. The CSP-hash build
  step and the font audit test read once instead of checking existence first.
- **The service worker ignores messages from other origins (CodeQL 8).**
  Browsers only deliver same-origin clients' messages; the explicit check is
  defence in depth, and both service-worker harnesses now send a real origin
  and prove a foreign one is ignored. The sticker test's attribute pattern is
  anchored (`on…`, `href`, `xlink:href`; CodeQL 7). CodeQL 9–11 flag dedicated
  workers, whose messages come only from the page that created them and carry
  an empty `origin`; they are dismissed as false positives.

### Tool imports skip what their layout loaded — 2026-12-01

- **About a fifth fewer preload links per tool page.** The router renders a
  page only inside its layout, but fetches both chunks side by side, so the
  import graph alone never showed the signed-in layout as loaded when a tool
  loads. The lazy-preload filter now credits each chunk with what every
  importer had loaded plus its parent layout's files
  (`fileRouteLayouts` in `scripts/lib/lazy-preloads.ts`). Tool imports drop
  from 76/74/79/80/57 links (editor, documents, video, bulk, designer) to
  59/57/62/63/44. CI traces showed these appends costing about 30 ms per tool
  page before the 4× throttle. A grouped-chunk alternative was measured and
  rejected: it pulled shared code into the shell (232.5 kB against 140 kB).

### Locale cookie off the boot path — 2026-12-01

- **Boot no longer reads `document.cookie`.** CI CPU traces of the mobile audit
  showed the first cookie read inside language detection waiting 13–60 ms on
  the browser's cookie store on about half of all app-page runs. Detection now
  uses the saved choice, then the browser's languages. A choice made on the
  no-script landing, which can only set the cookie, is adopted after the first
  paint through the asynchronous Cookie Store API (or a deferred
  `document.cookie` read where it is missing), and only when the device has no
  saved choice.

### Mobile boot blocking time — 2026-11-07

- **Startup runs as short tasks.** Router construction, the route-code and image
  requests, and the session check with the first render now run in separate
  main-thread tasks (`src/client/lib/yield-to-main.ts`), and the first render is
  a React transition so it yields between components. The 2026-11-07 deploy run's
  UI audit measured 600–750 ms mobile Total Blocking Time on every page that
  boots the application against the 150 ms budget, so this is the first step,
  not the fix. Budgets are unchanged.
- **The first render waits for the route load.** React renders a
  `useSyncExternalStore` update synchronously even inside a transition, so a
  route load finishing after mount rendered the whole page in one blocking task
  (about 230 ms on a throttled phone trace for the sign-in page). The router now
  commits its matches before React mounts; the static skeleton stays painted
  until then.
- **Less work inside startup tasks.** The root route's not-found page loads on
  demand like every other page, taking it and the button-variant helpers out of
  the application shell (139.2 kB of the 140 kB gzip budget; `main` had 71 bytes
  of margin). Date formatters are created on first use instead of while a
  page's code evaluates (the first one loads locale data: 41 ms in one library
  trace). A fresh document's first render skips the router's scroll reset, which
  only forced a full layout inside the commit; reloads and history traversals
  still restore scroll positions.
- **Closed chrome overlays load on first intent.** The language menu, account
  menu, workspace switcher, phone navigation sheet and floating desktop
  navigation render plain announced triggers (`ui/deferred-overlay.ts`); each
  real Radix menu, sheet or popover loads on hover, focus or press and mounts
  already open, focusing the first item when opened from the keyboard. The
  sign-in and sign-up pages' route code fell from 96.8 to 64.3 kB gzip and the
  authenticated shell's from 109.9 to 73.7 kB. The e2e and screenshot navigation
  helpers now wait for the menu, sheet or rail they open before reading it, and
  before asserting that a destination is absent.
- **Tool pages paint their heading before their tool loads.** The image,
  documents, video, bulk and watermark-designer tools load beside their routes
  (`components/tool-modules.ts`): the page paints its heading with a labelled
  spinner first and the tool's download starts after that paint, so the page's
  own code is not competing with the tool's for bandwidth. The image editor's
  loading view is its own first frame, the sample scene in its preview area.
  Those pages' critical path fell from 250–290 kB to 78–92 kB gzip; their
  largest paint (the heading text, or the editor's sample scene) had waited for
  the whole tool.
- **Closed folder dialogs load on first intent.** Creating, renaming, moving,
  deleting and batch-moving folders now render plain triggers via
  `ui/deferred-dialog.tsx` (`folders/folder-dialogs.tsx`,
  `folders/new-folder-dialog-body.tsx`) and load Radix Dialog / AlertDialog
  only when opened.
- **Shell background work and remaining closed dialogs stay off initial paint (2026-11-30).**
  `Avatar` renders a native image/initials badge instead of Radix Avatar;
  `AppShell` waits for an idle window (`lib/use-after-paint.ts`) before mounting
  background offline sync/preparation (or immediately when the sync popover is
  opened) and `FirstUseGuidance`, which now lazy-loads its Radix popover card
  and coalesces `MutationObserver` checks on `requestAnimationFrame`;
  `prepareWorkspaceOffline` yields between steps (`yieldToMain`); `ToolSuspense`
  mounts deferred tools inside a React transition; `PresetThumbnail` waits for
  first paint before spawning preview workers; closed dialogs on Library
  (`ImportDialog` + lazy export bundle builder), Gallery (`ManageLinksDialog`,
  `ShareDialog`, `GalleryDeleteDialogBody`, `GalleryLightbox`) and Admin
  (`AdminBanDialogBody`) load on first use; Account, SocialAuth and Admin load
  Better Auth via `loadAuthClient()`; `/app/library/new` paints its
  `<SampleScene />` preview before loading `WatermarkDesigner`, and the Editor
  placeholder matches the fitted preview container height so the rendered frame
  does not supersede it as LCP.
- **The text layout's grapheme segmenter is built on first use (2026-12-01).**
  `engine/text-layout.ts` constructed `Intl.Segmenter` while its module
  evaluated; the first Segmenter loads ICU break data, so every page that
  imports the render pipeline (bulk, documents, video, editor, designer,
  library previews) paid it inside the tool chunk's evaluation task: 61 ms of
  one 281 ms task in a local mobile trace of `/app/bulk`. UI audit 46569844035
  (`befbd94`) left mobile at 23/36 pages; desktop 36/36.
- **Bulk and the editor's preset panel mount from a deferred preset list
  (2026-12-01).** A CPU-sampled CI trace showed Bulk's largest blocking task
  (105 ms): TanStack Query delivers the loaded presets through an external
  store, whose updates React always renders synchronously, and `PresetGate`
  mounted the whole tool on that update. It now renders from
  `useDeferredValue(query)`, so the store update re-renders only the gate and
  the tool mounts in React's interruptible background pass.
- **Lazy imports link fewer modules (2026-12-01).** Vite's preload helper
  appends a `<link rel=modulepreload>` for every file in a lazy import's static
  closure that it has not linked yet; each append is synchronous main-thread
  work, 70–130 ms on a tool page in a local mobile trace (`appendChild` under
  the helper). `scripts/lib/lazy-preloads.ts` records the client chunk graph
  and drops dependencies already loaded by the entry or the importing chunk,
  and lazily used `lucide-react` icons share one `icons` chunk instead of one
  chunk per icon: the Bulk tool import goes from 97 hinted files to 80, the
  others similarly, for 15 kB more in the shared icon chunk.
- **Scene routes paint the sample scene from the static skeleton (2026-12-01).**
  The Editor and New Watermark pages' largest paint is the sample scene, but its
  `<img>` only existed after the application bundle downloaded, ran and
  rendered: CI measured about 2.7 s mobile LCP, of which over 1 s was element
  render delay after the image had arrived. The build's route map
  (`scripts/lib/route-preloads.ts`) now marks `SAMPLE_SCENE_ROUTES`; on those
  URLs its inline controller preloads the scene and, once the HTML is parsed,
  paints it inside `#wm-skeleton`, sized like the editor's preview area so the
  page's own copy is never a later, larger paint. `lib/preload.ts` and the
  routes' `staticData.preloadImages` are removed; `SAMPLE_PHOTO_WIDTH` and
  `SAMPLE_PHOTO_HEIGHT` move to `shared/constants`. A local mobile trace now
  reports the skeleton's scene as the LCP element at first paint on
  `editor-watermark`, `private-editor-empty` and `designer-new`.
- **The auth client loads with the first request that needs it.** Signed-in
  pages start from the bootstrap snapshot, so `lib/queries.ts` imports Better
  Auth inside its query functions (`lib/load-auth-client.ts`, also used by the
  members page's invitation actions) and the chrome's site-admin check lives in
  `lib/platform-admin.ts`, apart from the administration API. The shared
  authenticated route code fell from 73.7 to 54.9 kB gzip. The offline status
  recount moved to `lib/offline-pending.ts`, so saving locally no longer loads
  the synchronization code and the auth client; the library, gallery and
  members pages' critical path fell by 17 kB each.
- **The metric-matched Inter fallback also names Liberation Sans and Arimo.**
  `local()` matches exact installed font names, so the Arial-based fallback never
  applied on Linux or ChromeOS, where Arial's metric-compatible equivalents ship
  instead; the sign-up form with an invitation shifted 0.033 (budget 0.02) when
  Inter arrived.
- **Each Lighthouse trace runs in a new browser.** The audit reused one renderer
  across a page's five runs, so Lighthouse's debugger attach walked the earlier
  runs' leftover heap inside the measured load, adding an "unattributable" 400–690
  ms simulated task to about half of all mobile runs, including prerendered pages
  that run no application script, while V8's warm compilation cache hid the cold
  start a visitor pays. Budgets and run counts are unchanged. Audit run
  `42423811769` (before this change) passed 36/36 desktop and 5/36 mobile surfaces.

### Security remediation — 2026-11-06

- **Dependencies.** Main failed its own `npm audit --audit-level=high` gate with 35
  findings (1 critical, 10 high), so every Dependabot PR failed Quality. Upgraded
  Better Auth and its core to 1.7.14, Zod 4.6.7, Vite 8.3.5, Hono 4.13.14, Vitest
  4.1.12, sharp 0.35.5 and Lighthouse 13.6.0; moved the miniflare Undici override to
  7.30.1 and refreshed jsdom's Undici and the router's seroval within range. The
  gate now passes; 17 moderate development-tool findings remain and are recorded in
  `PLAN.md` §3.1. The Better Auth takeover advisories needed plugins this app does
  not enable, so they were not exploitable here.
- **Account schema migration `0023_account_provider_key`.** Better Auth 1.7.3 reverted
  the 1.7.0–1.7.2 `account.issuer` schema and now refuses a schema with required
  columns it never writes, so every D1 sign-up failed with a 500 after the upgrade
  (the Node tier's memory adapter skips that check; the workerd tier caught it: 15 of
  21 files). The migration drops the `(issuer, account_id)` index, then the column,
  per the upstream 1.7 upgrade guide, and keeps `(provider_id, account_id)` unique.
- **Fresh sign-in for bulk photo deletion.** `POST /api/orgs/:orgId/photos/delete`
  did not require credential proof from the last ten minutes, although
  `SECURITY.md` promised it for deletions: only `DELETE` requests were matched. It
  now does; a real-session test shows a stale session is refused and the photo kept.
- **URL import.** Hostnames with a trailing dot (`localhost.`,
  `metadata.google.internal.`) passed the import denylist. The policy now checks the
  name without trailing dots.
- **API headers.** API responses sent `X-Frame-Options: SAMEORIGIN` while static
  responses send `DENY`; they now match. The API's stricter
  `Cross-Origin-Opener-Policy: same-origin` is kept and documented.
- **WebKit video export test.** Linux WebKit, used by the iPhone and iPad CI projects,
  rewrites spaces in download names, so the multi-clip export test (named `Track edit`
  since #28) could not pass there. The test now names the project `Track-edit`; the
  application's naming is unchanged. An iPhone WebKit renderer crash in the library
  journey is recorded, cause not yet established, in
  `docs/verification/m19/security-remediation-2026-11-07.md`.
- **Project rules.** Recorded the owner's UI invariants (header clipping, right-side
  toolboxes, separate labeled navigation pills, half-circle handle) in `AGENTS.md`.

### Displayed Account action owner guard — 2026-10-04

- Reproduced stale displayed-account action using actual component/context:
  switching owner before UI cleanup still called OneDrive disconnect. Seven
  old cases passed while the new negative failed.
- Added the same displayed/current owner comparison already used by refresh
  before connect/disconnect. Existing catch/generation/mounted controls remain;
  no new state authority. Matching eight-case and final gates are pending.
- Matching complete eight-case file passes after the owner guard; the actual
  stale-action negative fails before it. Final exact-head CI quality/SAST remain
  required; earlier layout and scanner evidence is qualified by source scope.

### Aligned Account device proof — 2026-10-04

- Applied Account correction cleanly above merged editor `ff409947`, preserving
  current video/menu/toolbox/security/migration controls. Fresh install, scoped
  lint, forced types, seven unit cases and fixture discovery pass.
- Real unchanged-response geometry/privacy/axe case passes all four devices
  with original waits, two workers and zero retries. Root views every ready
  capture; fixed-navigation full-page capture and process-sampling limitations
  remain explicit. Normal five-trace audits and full final gates are next.
- Recorded the owner's header rule: scrolled content must be clipped below
  retained header, including touch layouts. Frontend owns the coherent layout
  correction and actual scroll/hit/visual regression; it is not yet certified.
- Normal five-trace desktop Account passes 99/100/100 with near-zero layout
  shift. Mobile layout meets its cap but performance/LCP/TBT still fail at
  89/2795.3093ms/233ms. Preserved complete numeric reports privately with hashes
  after repeated trace blocks fail duplication; corrected source scan has zero
  clones and no ignore/rule change. M19 and production remain uncertified.

### Account verification reassessment — 2026-10-04

- Reused real loopback account fixture instead of repeating image onboarding in
  cloud layout case. Added precise Node declaration/config inclusion; cookies
  stay in test context and API context closes. No auth/mock bypass or dependency.
- Waited for genuine credential row before measurements; retained geometry/
  privacy predicates and deadlines. Enlarged existing spinner after actual
  visual review found it too small. Initial fixture lint rejects await-member
  access and missing declaration project; both corrected without suppressions.
- Current matching static/device proof is pending. Previous eight full-quality
  and two device failures remain; no timeout or coverage floor is changed.

### Account layout producer proof — 2026-10-04

- Used a real local account and held/forwarded unchanged cloud-status response
  to prove the pending card's expansion moves the following tour card: 522px
  desktop and 638px phone. Existing ownership, actual DTO and axe checks remain.
- Fresh install/build and bounded baseline geometry probe pass. Corrective source
  now reserves inaccessible pending provider structure and removes Account's
  null lazy-card boundary. Existing private-status and account guards remain.
- Added pending privacy/action negatives and a real-response four-device layout
  regression. Initial lint rejects a nested conditional; automatic fixes plus
  formatting still leave that rule conflict. A small state-notice function
  replaces it. Both red attempts remain; their dependent unit/build steps never
  ran. Corrected source verification and normal Lighthouse audits remain pending.
- Corrected E2E caller void/resolver lint/type failures before running browsers.
  Scoped lint, seven unit cases, forced types, dead-code, translations and
  duplication checks pass. Fresh build passes unchanged bundle/publication
  limits; SAST passes 510 rules across 2,184 files with zero findings and 15
  oversized skips. Four-device real geometry, normal five-trace Account audits
  and complete quality remain required; no production release is claimed.
- Actual corrected-source probe exposes a remaining 104px phone shrink caused
  by loading/loaded text choosing different flex-wrapped header arrangements.
  Preserved the failed log/captures; stopped owned quality at source publication
  (exit 143), without claiming later tests. Both headers now use the same
  responsive grid instead of text-dependent wrapping. Assertions and release
  thresholds remain unchanged; new geometry/build/gates are pending.
- Responsive-grid unit/build pass. A new private element capture then scrolls
  between geometry measurements: card height remains 636px, while both y
  coordinates move 198px. Preserved that caller failure and moved its scrolling
  capture after assertions. No additional production fix or passing geometry
  certificate is claimed; real-response and canonical device proofs remain next.
- Reassessed the full diagnostic case: a separate loading sign-in-method row
  explains a 20px whole-page movement while cloud heights stay equal. Waiting
  for that real credential row isolates cloud response without changing exact
  assertions. Desktop/phone probe now passes zero geometry deltas and zero axe/
  page errors. Viewed actual cloud capture; disconnect diagnostics remain.
- Corrected native Node JSON-import setup after canonical E2E found no tests;
  separate listing discovers all four cases. Corrected execution remains
  pending. Full quality is still running covered tests with one unchanged
  Editor-page failure observed; no complete quality or release claim is made.
- Current complete quality terminates one with 2,957/2,965 covered cases passing
  and eight failures across four unchanged integration files; coverage floors
  remain green. Later stages do not run. Concurrent workload causality remains
  unproven, and no timeout/rule is weakened.
- Corrected four-device E2E terminates one: desktop/iPhone pass; Android fails
  onboarding's heading wait and iPad exceeds the original test deadline. Trace
  disposal/truncation limits are retained. Full setup/failure reassessment is
  next; Account correction is unmerged and no certificate is claimed.


### Executed project-completion proof and draft status — 2026-10-04

Intentional actual-source negative87719 exits one at the SAME final bounded Play
predicate after only terminal onPlaying(false) is withheld; the prior native-ended
and error assertions pass. Four unrelated cases are filtered. ProjectPreview
restores byte-exact SHA6e49651d7d67f2244f204d67cc341d52d261f944e6be4b59e9683beddaa0118c
in finally. With that callback restored, the original complete five-case browser
file87536 exits zero in4.78s. All original native/pixel/error/ended assertions and
deadlines remain; only the final control observer uses existing bounded waitFor.
This tests actual project-clock/React publication, not a simulated playback model
or a codec/production timing fix. Full quality84989 remains failed3084/3085 and
its coverage record remains; no SAST or later-stage pass is invented.

The actual returned positive rootPID13249/group closes independently. Short
Chrome descendant/profile identities were missed, so no complete lifecycle
history or unidentified profile-absence claim is made. Browser lane returns to
Root's Account/notification queue. The fully reviewed source above actualmain8df
now prepares a normal-hook DRAFT PR: hosted Linux may verify independently while
complete local quality/SAST and original screenshot/release gates remain pending.
Thirteen original PR15 CI failures persist across restacks, with the declared AAC
frame-span cause/correction, meaningful native/waveform/frame regressions and all
later artifact/UI observer failures recorded. No ready/merge/deploy or M19
completion claim is made. Next is draft publication and remaining final gates.

### Actual project-clock completion observer — 2026-10-04

Quality 84989 exits one: 277 of278 covered files and3,084 of3,085 cases pass.
Coverage passes92.76 statements/85.84 branches/92.51 functions/93.71 lines. The
sole failure is VideoViewer's real native retry test: native currentTime advances,
both error negatives and cleared alert pass, then native video.ended becomes true
while the accessible control is still Pause. Its final synchronous Play lookup
fails. No following codec/workerd/script/build/SAST stage executes.

Whole playback contract review proves that ProjectPreview publishes onPlaying
false when its requestAnimationFrame project clock reaches projectDuration;
HTMLMediaElement.ended is not that authority. VideoViewer renders Play after
that callback commits React state. The caller now awaits the SAME final Play
predicate with existing bounded waitFor, preserving native-ended3000ms and all
original playback/error/pixel assertions. No production timer, threshold, decoder
or callback changes. A test-only real-source counterfactual omits only terminal
onPlaying(false) publication and must fail this predicate; exact production
source is restored before the unchanged complete five-case file. Root releases
that focused browser lane. Draft publication follows coherent proof through
normal hooks, with local complete quality/SAST still pending. No ready/merge/
deployment claim or thirteen-failure reset is made; M19 stays open.

### Matching publication artifact-layout proof — 2026-10-04

Source publication 48834 exits zero under the unchanged scanner: 15,922 candidate/
object checks, 13,582 scanner copies, 571,148,687 raw bytes and 267,140,669 unique
candidate bytes, 331 archive entries. The same 512MiB aggregate cap now passes
with all 372 exact raw certification artifacts retained privately. Five revoked
historical occurrences are masked and one exact historical finding is accepted;
zero configured private values are available, so no live-secret comparison is
claimed. Scanner processes close. This real positive follows actual budget failure
54616 and proves the coherent artifact-layout correction without ignoring or
deleting source/customer data, raising a bound or changing scanner behavior.
Executable/UI/native bytes are unchanged. Next is frozen complete quality, SAST
only on zero, then remaining original screenshot/API/device release gates. M19
and thirteen original CI failures remain open; four-device current navigation
is4/4 with real inspected PNGs, while earlier failed receipts remain failed.

### Private certification artifact layout and retained failure — 2026-10-04

Quality 54616 exits one at source publication after format, ESLint, CSS, workflow,
types, knip, i18n, cycles and duplication pass. Tests, build and SAST never run.
The existing source scanner includes untracked Git candidates and keeps its
512MiB unique-candidate cap. Actual working candidates total 1,086,787,902 bytes;
two owned untracked CLI output directories contribute 930,042,107 bytes across
372 files. They are unpublished local certification/failed-diagnostic evidence,
not reviewed source or customer files. Existing publication policy and Git-ignore
comments reserve local verification output for private storage; no scanner limit,
path rule, deadline or ignore entry changes.

All 372 original files move byte-for-byte into outside-repository private storage
`/private/tmp/lumafoil-video-certification-private-2026-10-04`, with directories
0700 and files0600. Every source/destination size and SHA-256 is verified; nothing
is deleted. Inventory SHA-256 is
`78d1e53cba8bb69bf387cf9188a1c2bc5fd7a742009d73221a54c59618a4399f`.
It preserves both named milestone trees, including the old failed receipt and
its previously retained pre-format bytes. Current UI PNGs remain separate private
Playwright output. This compact receipt keeps provenance in source without
publishing raw local artifacts. No customer or unidentified tracked file moves.
All executable/config/native/test hashes stay exact; the failed gate remains
failed. Next is one matching unchanged publication scan, then full quality only
after that guard passes. Four-device navigation remains4/4; M19 stays open.

### Final union formatting receipt — 2026-10-04

Final joined quality 21276 exits one at its first format check, naming only the
preserved desktop failed-navigation-dark.json screenshot receipt. No tests or
SAST execute. Original JSON bytes are saved privately with their digest before
mechanical Prettier formatting; the parsed diagnostic remains identical. No
production/UI/assertion/deadline change is involved. Current four-device 47983
pass and all older failures remain. Next is complete format check followed by
the corrected full quality gate, then SAST only on zero; M19 remains open.

### Current right-toolbox and rounded-arc device proof — 2026-10-04

Corrected canonical navigation 47983 exits zero: four cases on desktop Chrome,
iPhone, iPad and Android, with original two workers, sixty-second test/ten-second
expect deadlines and zero local retries. Image, Video and Documents RIGHT-side
bounds pass wherever their responsive grids have side columns. Actual six-pill
rounded arrangement, positive/equal gaps, visible icon/label containment and one
themed surface pass alongside axe, focus, routing and reduced-motion guards.
Durations are 15.0, 20.6, 37.6 and 27.0 seconds. Current source hashes do not change
during the run. Four fresh expanded PNGs and desktop Image/Documents captures
are visually inspected: labels are readable, destinations remain separate, the
Inspector/toolbox is RIGHT, and the collapsed half-circle stays outside canvas.
These selected images show an actual sample Image and empty Video/Documents;
they do not independently certify populated exports, dark/RTL or the full matrix.

All fourteen sampled process identities/groups and one sampled profile close;
port5273 is free. Only the verified current gate residue is removed, preserving
two prior baseline directories. Complete later transient child history is not
claimed. Failures 36882, 62804 and 84084 remain unchanged, and historical stacked
captures do not certify the current design. Creation main8df is already joined.
Next is one final complete quality/security gate on this exact source, then
original four-profile screenshots and combined API/UI release proof. M19 and
thirteen original PR15 CI failures stay open; no production launch is claimed.

### Existing Documents selector correction — 2026-10-04

Navigation 84084 is terminal one with four failed cases. Each reaches Documents
after the current RIGHT Image/Video bounds and settled rounded-pill/label checks
pass. The newly added caller used `.media-editor-layout`, which actual restored
MediaEditorLayout never renders: its utility grid directly contains reader and
MediaTools. The actual Documents heading is present in all four failure records.
The complete caller/markup review retains all geometry/arc/axe guards, awaits
real Documents heading/toolbox, and reads the existing toolbox parent grid and
first child. No production layout, timeout or retry changes. Existing screenshots
show current arc/right layout only; the four journeys remain failed. Six sampled
PIDs close, port5273 is free, latest verified owned gate residue is removed, and
two prior baseline directories remain. Later Chrome/profile sampling is incomplete.
Next is one corrected four-device journey, then complete final gates; M19 stays
open with every failed receipt and original thirteen PR15 CI failures retained.

### Preparation and scoped result — 2026-10-04

Scoped formatting, ESLint and CSS finish zero. Creation join reaches main8df
metadata before its final all-file hash verification rejects a concurrently edited
receipt; that sequencing mistake is retained, with the first preserved-source
check already passed. Independent readback confirms all 24 creation leaves exact,
three additive docs and only the bootstrap test argument. No product source was
edited during a runtime gate. Current four-device navigation proof is next; M19
and final complete gates remain open.

### Correct right toolboxes and navigation proof caller — 2026-10-04

- Corrected the preceding left-side interpretation to the owner's explicit RIGHT
  toolbox placement for Image, Documents and Video. Responsive narrow flow stays.
- Replaced three invalid string-arrow Locator evaluations with browser IIFEs and
  corrected real geometry assertions/capture names to RIGHT. Responsive controls
  are awaited without changing deadlines. Failed rounded-menu 36882 (iPad caller
  readiness) and 62804 (all four undefined computed-grid results) remain recorded;
  prior stacked 60425 is historical proof only.
- Joined exact creation main 8df277a before final gates, preserving all other video,
  native, menu and guard bytes. Three docs merge additively; package metadata adds
  only the existing creation migration test argument. Source preflight's changed
  Last-updated line failed before writes and is retained. New final-source visual
  and complete gates remain pending.

### Unified labelled navigation pills — 2026-10-04

- Corrected the stacked interpretation: restored the rounded arc while retaining
  separate icon/text pills, uniform gaps and RTL mirroring. Added a rendered arc
  assertion; previous stacked captures are historical, new verification pending.

- Applied the owner's subsequent separation/spacing correction: six individual
  pills with a single uniform-gap layout. Removed the joining SVG/filter layer
  and obsolete constants/styles; preserved soft motion, RTL and the half-circle.
  Added actual settled gap assertions. Scoped checks and three component cases
  pass; canonical navigation passes four device cases with axe/routing/focus.
  Root views all four fresh separate-pill captures. Full later-source gates
  remain pending; the earlier connected design is superseded.

- Changed each expanded gooey destination into one rose pill containing its
  icon and visible text. Removed separate label surfaces and moved hover/current
  styling to the entire control while preserving existing navigation and trigger.
- Added real four-device navigation assertions for visible text/icon containment,
  one shared text color and pill background. Corrected scoped CSS/lint/format
  passes, and canonical navigation passes four cases on all four devices with
  axe/routing/focus/motion checks. Root views all four fresh expanded-pill
  captures; full final gates remain pending. Preserved the first scoped CSS
  failure, old-design screenshot diagnostic and its failures.

### Old-design desktop diagnostic and explicit pill requirement — 2026-10-04

The fresh joined-main build `26534` is observed terminal zero and is not restarted
after interruption. Worker is
`4fa1aa226072ebd931a20212ea14df80e6af7822d535fbcb2b8f0d67c039b661`;
client manifest remains `55e7ddcecea360bec81acf76264ad6717d05ea05dd9eefe655a8e64dc83ff2a8`.
The one original desktop diagnostic `20049` uses that artifact and exits 1 after
50 captures. It does not reproduce the prior pending-worker settlement failure.
Instead the existing gallery recent-photo visibility assertion fails in Arabic/
light after a rendered first-party bootstrap dynamic-import failure. The HTTP
status and true producer remain unknown: this outer locator assertion occurs
outside the guard's evidence writer, so no finite failure JSON is emitted.
No asset-500, timing/resource, tracker-defect or product-fix claim is made.

Original failure 25082, desktop113 and independently complete phone208 remain.
The owned diagnostic/gate end; gate termination is 143, known roots/groups and
port 5273 are absent, and one verified exact generated residue is hashed/checked/
removed. Complete transient browser/profile history is limited. No replay occurs.

The owner explicitly clarifies the design: every expanded destination must show
its icon and visible text inside one themed pill, rather than a circle plus a
separate white label chip. Root owns only gooey markup/CSS and existing related
tests for that coherent correction. The current diagnostic remains an old-design
artifact; source/asset hashes are separately preserved before those edits. The
existing visible labels are not sufficient to certify the new pill design.
Phone visual proof stays held until Root's fresh pill build; labels, clipping,
expanded motion, dark/RTL and outside-canvas half-circle boundaries must be
verified with actual persisted images. No accessibility-only labels substitute.
M19, exact new-source gates and thirteen PR #15 failures remain tracked.

### Approved finite screenshot diagnostic source — 2026-10-04

Root reviews and authorizes the existing-helper-only metadata correction. It now
sets current/next fixed surface IDs and phase before settlement, retains capture
ID, and records bounded pending-request category, owning-frame state and numeric
response status in the same pending map/listeners. Written failure evidence omits
URL/query/body/header and browser-message data, retaining finite error classes.
The original thirty-second/500-millisecond predicate and profile order are exact.
No cache, fallback, new observer framework or product timing change is introduced.

Scoped formatting/ESLint and forced full main-1a52 types pass. Two mechanical
lint failures remain recorded: iterator conversion placement and a nested real
URL expression; the first correction missed the latter before the final local
variable extraction. No rule is suppressed. This source prepares evidence only;
no new browser/full-gate/build or producer-fix proof has run. VideoTool/AppShell
and all native bytes remain frozen while the independent notification hook
contract is reviewed.

Next one original desktop-profile diagnostic waits for creation-quality's owned
runtime closure and an explicitly fresh joined build. The old main-4e artifact,
failed 25082 matrix, independently passing phone profile and original thirteen
PR #15 failures remain preserved. M19 and exact joined-main certification stay
open; no automatic replay or threshold change occurs.

### Seat-main source alignment and request-tracker review — 2026-10-04

PR #25's actual protected main `1a52fb2` has the reviewed tree
`e4f27e04542e3327e03f0ce2a18ce6c096ededee`. All 25 published seat afterimages match
the manifest. Twenty-two own preimages match exactly; PLAN/CHANGELOG/public-billing
merge additively. No runtime/video/native/screenshot-helper contract overlaps.
Only those exact main leaves are copied, and the local baseline is adjusted with
all current files preserved. Original 0020/older metadata and the reviewed 0021
extension remain. Existing native/UI/certificate bytes and the failed screenshot
receipt remain untouched; no whole-tree overwrite, dependency or provider change.

This new backend union has no new combined executable gate yet. Prior full
quality/SAST/UI results keep their main-4e scope. Creation-quality currently owns
the runtime lane, so source-only work continues without any browser/full-gate run.

Installed Playwright source associates dedicated worker network sessions with
the owning frame, uses the same Request object through loading-finished/failed,
and dispatches context events with page association. The existing pending-map
object identity is appropriate; the current failure does not prove an ownership
or asset-transport defect. Existing screenshot state records navigation only
after settlement and misses direct-link transitions, so its retained navigation
cannot identify the true next surface. The last capture/source inference still
places the failure before gallery hard navigation with one worker-script request.

Next Root reviews one minimal existing-helper diagnostic proposal: retain fixed
current/next surface and phase before settlement, plus bounded request category,
response status and owning-frame state inside existing listeners. The original
pending predicate, thirty-second guard, quiet window and profile order remain.
No new observer framework, cache, fallback, timer change or unapproved replay is
introduced. The whole-change reassessment and thirteen PR #15 failures persist;
M19 and exact new-main publication certification remain open.

### Original four-profile screenshot failure retained — 2026-10-04

Fresh-union screenshot command `25082` exits 1 under the unchanged original
profiles, two-profile batching, waits, axe/reflow and inventory assertions. Phone
completes 208 captures. Desktop produces 113 before the request-settle guard
fails; the existing runner rejects that batch, so tablet/Android never start and
the full inventory is not certified. The earlier verification-only workspace
setup boundary is passed using the real password fixture; this later failure
is separate. Current empty-video images prove shell layout only, with actual
edit/export/native and loaded-media evidence retained in its independent scope.

Finite existing evidence shows desktop dark, last completed capture
`editor-adjust-applied/en/dark`, one pending same-origin GET worker-script request,
two earlier aborted API requests and zero browser errors. The only next source
call is the gallery hard navigation, so failure is inferred at the preceding
settle guard; the current receipt did not directly retain surface/next-destination
identity, and its navigation field describes the previous successful navigation.
No worker HTTP status, decoder, resource/concurrency or product cause is inferred.

The screenshot process closes. The owned built gate receives SIGTERM and ends
143; its handler uses awaited close but no explicit shutdown-completion marker
exists. Independent known-resource readback finds sampled thirteen identities/
groups, one profile and port 5273 closed. One exact verified generated gate residue
is hashed, checked for open files and removed; storage is zero. Complete transient
process history remains limited. Source remains the exact tested 122-path union.

M19 and thirteen historical PR #15 CI failures remain open. Full quality and
SAST stay green in their exact scope, while this screenshot gate remains failed.
Next Root reviews the whole existing caller/request contract and, only if needed,
one minimal fixed surface/phase/category diagnostic before any new attempt.
No delay, threshold, cache, observer framework or automatic retry is introduced.

### Complete final quality on protected-main video union — 2026-10-04

After the seat-E2E queue closes, canonical `11182` exits zero on the frozen
122-path main-`4e7dce7` union. It passes 3,071 covered cases across 276 files,
coverage 92.75/85.84/92.51/93.69, native 18, actual workerd 78, bootstrap 35,
gate 16, performance 49, publication 25, vendor 34, CI 4+42 and every original
asset/build/source/built-publication/audit/bundle gate. All original floors,
deadlines and assertions remain. The earlier 61622 failure and static-only 143
interruption remain preserved; the intermittent CDP producer remains unresolved.
Independent pinned SAST already passes 510 rules/2,223 targets/zero findings
with fifteen configured large-file skips on identical code.

All fifteen sampled identities/groups, one captured profile and the actual
returned certificate Chrome/profile are absent afterward; port 5273 is free and
owned gate/TLS storage is empty. Full historical process capture remains limited.
Source hashes stay exact. Fresh built Worker is
`7f2b16820da0a3ec50bfc7392fc897b7e3a5c6abdd75533159769f39efd6c803`;
client manifest is
`55e7ddcecea360bec81acf76264ad6717d05ea05dd9eefe655a8e64dc83ff2a8`.

M19 and original thirteen PR #15 failures remain tracked. Next the existing
canonical built gate serves this artifact for the original four-profile screenshot
command, followed by actual inspection and remaining exact-source publication
checks. No complete screenshot/UI/Linux/hosted or public-launch certificate is
claimed by these local quality/security results.

### Independent final-source security result — 2026-10-04

The separately released pinned SAST command `57364` exits zero: Semgrep 1.174.0
runs 510 rules on 2,223 configured tracked-source targets with zero findings;
fifteen files exceed the standard one-megabyte limit and are skipped. This is
not exhaustive coverage of every file. The short scan completes before its
process identity snapshot, so no historical PID inventory is claimed. No new
product code or source instrumentation changes during the scan.

The failed full quality result remains failed. The independently green 49-case
performance observation and SAST do not replace a fresh terminal-zero complete
quality command. Next that canonical command starts only after billing's
covered/native lane closes, then the original four-profile screenshot and final
publication checks. M19 and original thirteen PR #15 failures remain open.

### Certificate observation and canonical performance proof — 2026-10-04

The original final-quality failure remains terminal 1. The scoped certificate
observation `64981` subsequently passes 1/1 in 2.79 seconds with every original
TLS/H2/wrong-key/reload assertion. It was launched prematurely after scoped
ESLint had failed `preserve-caught-error`; that procedural error and lint failure
remain recorded, not relabelled green. Root corrects only the catch to rethrow
the original error after the finite stage/name marker. Formatting/ESLint and diff
checks then pass. Root executes the complete original performance command at
unchanged concurrency two: `2549` exits zero, 49/49 in 28.414 seconds. The prior
WebSocket-open failure is intermittent and unresolved; no product or TLS fix is
claimed. Known scoped browser/root identities and TLS directories close.

M19 and thirteen original PR #15 CI failures remain. Source now includes only
the minimal existing certificate-test diagnostics in addition to the reviewed
union. Next pinned SAST runs independently; final full quality must pass after
coordinating billing's existing covered/native lane, then the original four
screenshot profiles and remaining exact-source publication checks. No extra
instrumentation, changed deadline, sandbox relaxation or rule suppression occurs.

### Final quality failure retained — 2026-10-04

Final canonical quality `61622` exits 1. Covered tests pass 3,071/3,071 with
92.75% statements, 85.84% branches, 92.51% functions and 93.69% lines. Native
codecs pass 18/18, actual workerd passes 78, bootstrap passes 35 and gate passes
16. Performance controls pass 48/49; the unchanged certificate browser test
fails its original 30-second CDP connection before TLS/H2/wrong-key assertions.
Installed source and the failure log establish a WebSocket-open timeout after
HTTP debugger discovery, not a certificate or product failure. Cause remains
unknown. Later publication/assets/vendor/CI/build stages and SAST are not run.
Frozen source is unchanged through failure; sampled identities/groups and current
native/browser markers close, port 5273 is free, TLS and gate storage are empty.
Transient browser/profile history is incomplete and is not claimed otherwise.

M19 remains open. Root authorizes one minimal existing certificate-file stage/
finite-error-name observation with unchanged launcher flags, deadline and TLS
assertions, then reviews its actual result before any whole-performance or full
quality retry. No source feature, timeout, sandbox or rule changes are allowed;
original thirteen PR #15 failures and prior local receipts remain preserved.

### Final main-based video/source union — 2026-10-04

PR #24 merges normally as `4e7dce7` after all seven exact-head checks and the fresh
thirteen-endpoint policy check. Its complete tree is identical to reviewed capacity
commit `23742a56`. The unpublished video branch now uses that actual main baseline;
all 149 inventoried changed-file bytes survive the metadata-only alignment, with
current phone/Admin/native corrections and exact capacity leaves retained.

The last bounded screenshot-fixture correction carries only the reviewed setup
delta into the video-owned helper: bind its existing password and perform real
same-account sign-in after verification, before guidance/reload. No application
credential guard, deadline, validator or account authority is relaxed. Peer scoped
style/types and the existing 48 real recent-auth cases pass; the four original
screenshot failures retain their uncaptured HTTP-cause boundary. The independent fresh SDK counterfactual now passes: verification-only workspace
creation is 403 with the known code and unchanged list; real same-account
password sign-in is 200, then creation is 200 and the list grows by one. Its first
400 invalid-slug control failure remains preserved. Full four-device screenshot
proof stays pending, and the original job statuses are not retroactively inferred. The exact new receipt is retained with the Admin five-trace receipt.

Final union full formatting and fresh forced full types pass; the isolated MJS
fixture delta also passes scoped formatting/ESLint. Generated local hook files are
present. No new combined full-quality/SAST, full screenshot/performance matrix,
new Linux native or hosted video certificate has run yet. Earlier thirteen PR #15
failures and exact-source independent/failed proofs remain preserved. Next Root
reviews the single final union manifest and releases one final quality/SAST on
this source, followed by the remaining exact-source audit/publication gates.
M19 and public payment/launch work remain open; feature expansion stays frozen.

### Executed phone correction and source-only capacity union — 2026-10-04

The one intentional old-CSS iPhone journey fails the direct initial Play hit
assertion with valid real media (`hitSelf=false`, fixed dock top 608). Exact
reviewed CSS is then restored; all five corrective source hashes match before
the current canonical video/navigation run. That unchanged four-device scope
passes 16/16 in 3.5 minutes, retaining actual codec refusal/edit/export/axe
assertions. Current iPhone Play spans y=409..445 with a flow footer at 2226.3125;
the 24-pixel half-circle stays before the 32-pixel viewer edge, and Play/video
centre hits are self. The full viewer precedes the footer. Android guards pass.

Current actual viewport caller `97383` completes with sixteen persisted captures,
settled radial labels, dark/Arabic RTL and zero page-error events under the finite
name/category/operation observer. Root views four current images. Earlier menu
crowding is a transitional capture, so geometry is unchanged. The historical
unclassified iPhone event is not reproduced and remains unexplained; no producer
fix is claimed. English restoration reaches real HTTP 200. Owned known runtime
closes, port 5273 is free and gate storage is empty. Only twelve canonical runner
identities and one viewport root were sampled; complete ephemeral browser/profile
history is not claimed. The old negative and both failed callers remain preserved.

The exact reviewed Admin fixture independently passes its original five-trace
strict final Document/H2/content/privacy/budget audit, scores 100/100/100, CLS
0.00204195 and TBT 0. Its final receipt is copied exactly; this proves that fixture
slice, not this full unpublished union or the complete M19 matrix.

Capacity commit `23742a56` is integrated source-only above current base `3e7991a`.
All 33 committed after-hashes match the published manifest; 28 own preimages are
exact and copied without runtime edits. PLAN/CHANGELOG/SECURITY/public-billing
histories merge additively. Package changes only add the existing capacity
migration case to the bootstrap test command; native installer/codecs/vendor
scripts and the lockfile remain unchanged. Migration 0020, the 0019 chain and all
current five correction/native bytes are preserved. No payment, provider,
public-launch, new UI feature or dependency work is introduced.

Planning assessment: M19 and original thirteen PR #15 CI failures remain open.
UI/native evidence above retains its exact pre-capacity backend scope. Next
scoped full formatting/types and Root's single union review precede one final
combined quality/SAST command. Actual PR #24 squash alignment later must retain
these exact combined bytes; no blind main reset or hosted/release claim is made.

### Minimal video phone layout and canonical Admin corrective batch — 2026-10-04

The actual viewport receipt proves initial iPhone Play occlusion; moving Play alone
would move the picture farther behind the fixed dock. The same bounded source
batch instead makes the existing phone tab bar participate in document flow only
while the video workbench is present, exposes the existing half-circle navigation,
and reserves the existing desktop 2rem leading gutter. The header menu remains;
other mobile routes retain their current fixed tab bar. Playback controls precede
the tall phone preview, with no viewport observer, resize state, guessed global
padding or new navigation framework.

The existing real-supported video E2E now resets initial scroll, records actual
Play/dock/viewer/half-circle coordinates, asserts Play and video centre hits,
verifies the full viewer ends before the flow tab bar, and checks that the collapsed
half-circle stays outside the viewer. The older layout must produce a negative
initial Play hit. All codec, capability-refusal, edit/export, waveform and axe
assertions/deadlines remain. Existing navigation screenshots now use bounded real
Animation play-state polling and a persisted path; geometry is not changed based
on the earlier transitional expanded image.

The exact reviewed `f2ab71b1422ce3f129953fe46dc3ab7cf1b30b6f59933989353ab283e6d178e2`
Admin fixture and its verification receipt are carried from the independent main
candidate. This uses the shared canonical default URL without relaxing the final
Document/H2 validator or changing production auth/UI. Private caller error
observation retains an allowlisted true exception name/category plus fixed
operation; the previous unclassified iPhone error remains preserved, not resolved.

Scoped format, ESLint and CSS checks pass. The first ESLint run failed with 33
errors because Node-only E2E types cannot type direct browser-DOM callbacks;
correction uses the existing typed browser-expression interface, without casts,
suppressions or simulated responses. No new browser/full-quality gate has run on
this corrective source. All other tested native/auth/dependency/scanner bytes are
unchanged; original thirteen PR #15 CI failures remain. Next Root reviews the
five-codepath delta, then releases one actual old-layout negative and restored
current-source proof plus final quality/security/device/visual audits. M19 stays open.

### Executed viewport, radial menu, dark and RTL observation — 2026-10-04

One coherent private-caller correction was reviewed and executed on the same
actual-main production bytes. It waits for and declines the first fresh account's
actual tour invitation before media intake, reuses the canonical six-link,
visible-Videos and bounded CSS assertions, and restores English through the real
LanguageMenu (account save HTTP 200, `lang=en`, `dir=ltr`) before the remaining
contexts. No product code, style, dependency, deadline or fake response changed.

Caller `47206` completed with exit 0 and persisted sixteen viewport PNGs: top,
centred-transport and bottom on desktop/iPhone/iPad/Android, desktop and iPad
expanded menus, and desktop dark/Arabic RTL. Real sample media is visible on all
four contexts. The later iPad navigation record contains six links and a
336-by-0-pixel landmark, directly demonstrating why landmark-box visibility was
the wrong observation assertion. Prior caller failures `50372` and `17600` remain
preserved and are not relabelled green.

The actual iPhone 390-by-664 viewport proves a limited layout issue at scroll 0:
Play occupies y=640.1875..676.1875 while the fixed dock occupies y=608..664;
its centre hits another element. Scrolling the transport into view (scroll 320)
places Play at y=320.1875..356.1875 and its centre hits itself. The video centre
hits itself at both positions. Android top and centred Play/video hits are also
self. The desktop 24-pixel rail remains outside the video canvas; dark and RTL
states retain readable loaded media. The expanded desktop image shows crowded
lower navigation labels, which remains visual polish to review rather than a
certified pristine menu.

One iPhone `pageerror` event was recorded only as a fixed class. Its true
exception name, method and producer were not retained, so it remains unexplained
and this observational exit 0 is not an error-free UI certificate. The earlier
canonical sixteen journeys independently passed real edit/export/capability and
axe assertions; this caller did not repeat those certification assertions.

All existing helper closes were awaited. Independent post-terminal readback
finds no owned/native/browser markers, port 5273 free and zero owned gate
folders. The attached identity snapshot ran after the short caller had already
completed, yielding zero captured identities/profiles; complete historical
PID-group/profile closure is therefore not claimed. Source checks retain all
107 protected product/test/native hashes with zero mismatches.

Planning assessment: M19 remains open; no automatic rerun or UI fix was made.
Next Root reviews the concrete mobile scroll/occlusion and crowded radial-menu
findings, the unexplained iPhone page error, and the separately reviewed minimal
Admin fixture before a coherent corrective source union. Full exact-source
quality/security/device/performance/screenshots and current Linux native proof
remain required for the unpublished video change. Original thirteen PR #15 CI
failures and all failed local receipts remain part of the complete reassessment.

### Partial viewport observation and caller reassessment — 2026-10-04

The unpublished branch now uses merged main `3e7991a`; all tested production,
video and native bytes remain unchanged. The same-code canonical video/navigation
journeys already passed 16/16 across four devices, including four real edited
exports and four deliberate capability refusals. Their full-page mobile images
do not establish viewport occlusion, and body-only expanded-menu/audio-capability
attachments were not persisted by the list reporter.

Two bounded private viewport callers failed and remain preserved (`50372`, then
`17600`). The corrected caller reached the exact `desktop-navigation-visible`
assertion after three actual desktop viewport captures. Canvas and play-button
centres hit their own elements at scroll positions 0, 100 and 191. The collapsed
rail is 24 pixels wide, outside the media rectangle. The newer images also show
an asynchronously arriving first-use tour invitation; the caller's single early
`isVisible()` check did not establish its dismissal.

The failed assertion asks the navigation container itself to be visible. Its
children are absolutely positioned, and installed Playwright requires a positive
container box; the already-passing canonical navigation test instead checks six
links, the visible Videos link and the real `gooey-spread` CSS. This is a
source-backed caller-contract mismatch, not a demonstrated product defect; menu
box dimensions were not retained in the failed run. No UI/style/product change,
new timeout, automatic retry or complete visual pass is claimed.

Both callers await their browser/context/fixture/gate cleanup. Independent
readback finds no owned runtime/native/browser markers and port 5273 free. One
verified stale generated gate directory predating both callers is hashed, checked
for open-file PIDs and removed; the current owned gate-directory count is zero.
Attached process/profile identities were not captured before these short failed
callers exited, so a complete historical identity inventory is not claimed.

Planning assessment: M19 remains open and the original thirteen PR #15 CI
failures remain unchanged. Next review one coherent private-caller correction:
wait for and decline the actual first-use invitation, reuse the canonical link/CSS
assertions, and retain bounded primitive menu dimensions. Phone viewport/hit-test,
expanded, dark and RTL evidence still must be completed before any mobile style
correction. The separate reviewed Admin audit fixture and full release/UI/Linux
certification remain required; no further runtime is launched without Root review.

### Protected-main alignment — 2026-10-04

PR #23 merged normally as `3e7991a` after all seven required checks and the fresh
13-endpoint policy check passed. Its full tree matches the reviewed `0370bd7`
release source. The unpublished video branch now uses that actual main baseline
with every tested production/video/native byte preserved. Final main verification
receipts are retained exactly; video/native and earlier failed histories remain
additive. Combined local quality/SAST and sixteen actual device journeys passed
on the same production code. Viewport/scroll/hit-test, expanded/dark/RTL proof
comes next; no style change or complete M19/UI/release certificate is claimed.




### Workspace creation restack — 2026-10-04

- Applied only the existing creation/retained-roster prerequisite above reviewed
  seat head `cfde1b7`, then aligned metadata-only to merged main `1a52fb2` after
  verifying entire parent-tree equality and all 28 candidate hashes. Newer main
  controls and old source/evidence remain preserved.
- Corrected omitted 0022 metadata and represented the already-authored index/
  kind check in the schema. Reviewed genuine generation's exact additions;
  preserved original ALTER/backfill/triggers instead of unsafe scratch rebuild
  SQL. Recorded the first absolute-output error despite its zero CLI exit.
- Current real-auth/schema checks pass 38, populated SQLite passes four, actual
  D1 passes 49 across six complete files and forced full types pass. Corrected
  scoped lint/format pass; original template indentation and unsupported-SQL
  formatter failures remain.
- One unchanged complete quality command passes 2,964 covered cases across 264
  files, 86 actual workerd cases across 21 files and every original floor,
  static/publication/audit/script/asset/build gate. Audit findings are zero.
  Pinned SAST passes 510 rules on 2,183 tracked files with zero findings and 15
  oversized skips. All 28 hashes match the gate freeze before this factual
  documentation update; the known quality process group closes, with later
  native child sampling limits retained.
- Fresh canonical onboarding/private-account E2E passes all 16 cases on four
  devices with unchanged waits, two workers, zero local retries and axe/reflow
  checks. Root views all four quota captures: copy/actions are readable without
  observed horizontal overflow. The existing iPhone footer/heading overlap
  remains unresolved; onboarding has no explicit success PNG. All captured
  IDs/groups/profile close, port 5273 is free and only
  verified owned gate storage is removed. Normal publication and exact-head
  hosted checks remain; no public billing, production migration, deployment or
  M19 completion is claimed.

### Atomic workspace seats preparation — 2026-10-04

- Prepared original PR17's two-commit atomic-seat/retained-roster delta above
  merged capacity main `4e7dce7`, preserving prior branches/source. Excluded four
  obsolete scanner changes and their unrelated layout receipt; original seat
  behavior and meaningful permission/quota/race/rollback negatives remain.
- Preserved current guards, role/recent proof, generation metadata and gate/
  dependency controls. Three documentation conflicts retain current history.
  Corrected original 0021 generation drift using only reviewed genuine Drizzle
  snapshot/journal output. Old schema/journal chain remains; original authored
  SQL/backfill/trigger is exact and generated rebuild SQL is not applied.
- Retained both original PR17 CI failures: old cutover fixture rejection and
  subsequent braces-audit refusal. Fresh owned installation passes with zero
  audit findings. Corrected 25-path scoped format/lint/fresh types pass, followed
  by 37 Node, four populated SQL and 37 actual D1 cases with zero failures/skips.
  Both old cutover fixtures and meaningful race/denied-audit/rollback boundaries
  reach assertions. Known runtime closes; short-run native child capture limits
  remain explicit. Full quality then passes 2,955 covered and 82 workerd cases,
  all original floors/gates/build and zero audit findings. Pinned SAST passes
  510 rules on 2,174 tracked targets with zero findings and 15 oversized skips.
- Canonical onboarding/recent-auth E2E passes 12 cases across four devices,
  unchanged waits/local zero retries/axe/reflow. Root views all four fresh
  credential dialogs; text/actions fit. Known processes/groups/port close and
  only verified owned gate storage is removed. New hosted checks/publication
  remain; original two CI failures, final Starter/Free policy and M19 stay open.

### Workspace-capacity alignment — 2026-10-04

- Reapplied the reviewed 33-path foundation above merged main `3e7991a` in a new
  owned tree, preserving the old branch/source/patch/modules. Only additive
  PLAN/CHANGELOG conflicts required resolution; new startup/gate/privacy source,
  existing auth, current 0019 metadata and dependency controls remain intact.
- Focused role/plan/upload proof passes 33 cases, populated actual migration
  passes three and complete real D1 upload bindings pass 26, with zero failures/
  skips. Existing configurations/deadlines remain. The captured runner and
  candidate-CWD runtime are closed; native child identities were not captured
  in the short run. Original `fdd55f2` hosted evidence remains historical;
  new hosted gates still require Root review. No public launch or paid activation
  is claimed.
- One unchanged complete quality command passes 2,950 covered cases, all original
  floors (85.47% branches), 78 real workerd cases and every static/source/audit/
  script/asset/build gate. Full audit findings are zero. Pinned SAST passes 510
  rules on 2,171 tracked targets with zero findings and 15 oversized skips.
  Original source CI remains historical; this new aligned branch has no hosted
  check or publication proof. M19 and final public/Starter policy remain open.
- Fresh canonical gallery/share/onboarding E2E passes all 16 cases across four
  devices, including real saved/downloaded image dimensions, role/visitor
  refusal/revocation and existing zero-axe/reflow assertions. Waits and local
  zero retries are unchanged. Captured processes/groups close and port 5273 is
  free; one exact verified owned gate directory is removed after teardown.
  Later Chromium/profile identities were not sampled; no whole-UI or hosted
  certificate is inferred. Final source review precedes normal publication.

### Verified startup/transport/privacy correction — 2026-10-04

- Complete combined quality passes 2,927 covered cases, 69 actual workerd cases
  and every unchanged static/audit/script/build gate. Pinned SAST passes 510
  rules on 2,158 targets with zero findings; fifteen large files are skipped.
- Actual verified Owner Admin renders with one bootstrap request and zero
  content/axe/page errors. Canonical selected journeys pass 24/24 across four
  devices; Root views eight fresh credential/private-limit captures plus Admin.
  Default Admin query/Document matching and iPhone dock/heading polish remain open.
- One normal five-trace desktop Login audit passes strict H2/content/budgets,
  scores 100/100/100 and bounded nonempty generated attribution. Output is only
  sanitized JSON/summary, without HTML/raw-LHR/Trace/URL/stack data; derived
  evidence is preserved privately. Full release/UI certification stays open.
- Owned processes/gates close. Kept the E2E storage cleanup assertion and shell
  sequencing mistake; removed only its verified generated test residue, leaving
  global browsers and baseline state untouched. No live browser overlap occurs.
  Final source is unchanged; factual docs and bounded protected publication follow.


### Reviewed video, release-gate and owned-startup source union — 2026-10-04

Combined the independently reviewed release seventeen-path slice with the
verified video/native candidate above exact protected base `8354602`. Eleven
code paths and three receipts use verified preimages; .gitignore changes only
its legacy-report comment. PLAN and CHANGELOG preserve both histories additively.
Video/native/scanner/account bytes remain, except the expressly reviewed gate
and startup corrections. No new feature, dependency, threshold or authority
is introduced. No runtime or certification applies to this new source union yet.

The earlier video source independently passed complete quality/SAST and Mac
Chromium ten/WebKit eighteen. The release/startup source independently passed
complete quality with 2,927 covered/69 workerd cases and SAST with 510 rules,
2,158 targets and zero findings. Its actual Admin content/bootstrap/heading/axe
observation passed with one admission, while a canonical document/query mismatch
remains distinct and open. Independent canonical 24 journeys now pass on all
four devices; Root viewed eight fresh prompt/private captures and Admin. The
iPhone fixed dock still overlaps Your Invitations; Android's full-page dock
fits. This remains visual polish to check in the combined video/shell source,
without a style change or pristine-UI claim. These receipts certify prior sources,
not this new union or M19. Original thirteen video CI failures remain.

Next Root reviews exact union hashes and current interfaces, then aligns the
byte-identical squash base and releases fresh combined gates. Actual native
Linux/device/edit-export/UI/Lighthouse/release proof and protected publication
remain required. No runtime, push or source expansion is authorized during this
preparation. The imported entries below preserve preparation history; current
executed results are stated above and retained in the verification receipts.


### Combined owned startup source preparation — 2026-10-04

- Combined scoped format/lint/fresh types and all 53 real client cases pass.
  Preserved failed zero-duplication checks (four setup clones, then one repeated
  preparation); one shared lock fixture removes that real duplication without
  changing production guards, named cases, assertions, rules or thresholds.
  One complete combined canonical execution follows these prerequisite passes.
- Applied the exact reviewed three-codepath startup patch to the preserved
  release-gate/privacy source. Its preimages and final source/proof hashes match;
  copied the concise startup receipt exactly and added only planning/changelog
  entries. Main auth/metadata/guard source and existing gate bytes remain.
- Kept ephemeral same-route admission sharing under existing transition/offline
  validity, including reset/final callback reentrancy guards and post-activation
  validation before seeding. No settled cache, dependency, replay fallback or
  new privilege/coverage/deadline allowance is added.
- Final isolated client proof passes 53 cases, style, fresh full types, deadcode
  and locales. Prior real browser proof passes 11 cases with its syntax/source
  and process-capture limits retained. Stock/intermediate failed boundaries and
  authoring failures remain failed. No combined gates, build, actual Admin,
  Lighthouse, CI, push or deployment runs during this source preparation.

### Actual fixture proof and local report privacy — 2026-10-04

- The reassessed Admin-only fresh-gate observation returns finite heading
  failure with verified Owner/session, two bootstrap 200s and no failed assets.
  Root views the account-generation error PNG; later default-section URL differs
  from its Document response. All nine identities/group/profile/gate close.
  Stopped probes and started complete ownership-startup reassessment, retaining
  every protection. No fourth attempt, source workaround or Lighthouse result.
- Preserved the unsupported .gitignore formatter failure (terminal 2) and the
  corrected supported-text formatting pass. No ignore or formatter rule changes.

- Actual recipient preview remains pending viewer/non-member before and after
  rendering, refuses an unrelated account with 404, and passes document/content/
  axe with zero page errors. Root receives its private PNG for visual review.
- Kept two failed Admin observations as failures, including their avoidable lost
  safe error/status data. The second proves unknown-dynamic refusal but repeats
  complete preparation and never launches its Admin browser. All thirteen/five
  captured identities/groups and owned resources close. Full protocol review
  identifies repeated sign-in work against unchanged real limits as a hypothesis,
  not an observed 429; no product or validator fix is inferred.
- Removed raw chosen-HTML report persistence and now-unused median/report/slug
  handling from the normal Lighthouse driver. Existing stable-label sanitized
  JSON/summary output, five-trace and measurement/validation/budget guards stay.
  Corrected the existing .gitignore comment only; CI already excludes HTML from
  uploads. No raw report is written then deleted. Final gates and actual normal
  sanitized-output integration remain pending after this source privacy change.

### Release-gate corrected canonical proof — 2026-10-04

- The coherent test-options correction passes one complete canonical quality:
  all original static/publication/full-audit gates, 2,909 covered tests (85.42%
  branches), 69 actual workerd cases, every script/asset/CI suite and production
  build controls. The initial duplication failure remains recorded; no rule,
  coverage floor, deadline or application source changes to get green.
- Pinned Semgrep 1.174.0 passes 510 rules on 2,157 targets with zero findings;
  fifteen oversized files are skipped. All 542 captured quality/SAST identities
  and both groups close; owned gate storage is empty and port 5273 is free.
  Profile snapshots captured no paths; no exhaustive profile assertion is made.
- PR #22 merges normally as `8354602`. Its complete committed tree is identical
  to the verified auth base; a soft reset updates only the unpublished gate
  branch ancestry while preserving index, all 75 relevant working path hashes
  and the old auth ref. No remote rewrite or broad source-gate rerun occurs.
- Identified the exact fresh Worker/artifact: SHA-256 `021810ca8445aeff`, 2,522
  native assets and twenty migrations. Preview/default-trace/device/release
  verification and production activation remain pending; M19 stays open.

### Release-gate restack above published authentication — 2026-10-03

- The first complete quality execution stops at the existing zero-duplication
  gate after all earlier static checks pass: one eight-line/78-token repeated
  diagnostics-test region. Publication/audit/tests/build/SAST are not reached.
  Added one small task-options test helper, retaining all named cases/assertions;
  no production source, dependency, deadline, rule or threshold changes.
- On 2026-10-04, the coherent test-only batch passes scoped format/lint,
  unchanged zero-duplication scanning and all fifteen diagnostics cases, with
  zero skips/cancellations. The initial canonical failure remains recorded;
  one complete corrected-source retry is next.

- Prepared the exact eight-codepath gate/fixture/trace slice on published
  recent-auth source `b8defd1` in a new owned worktree. Every code preimage matches;
  both earlier receipts are retained exactly and the old gate tree is preserved.
- Kept all 55 non-planning auth-delta paths byte-identical, including migration
  metadata and credential/session controls. Added only PLAN/CHANGELOG records;
  no prior whole-doc transplant, dependency, app UI or gate-policy change occurs.
- Recent-auth local quality/SAST and twelve selected four-device journeys pass,
  with eight viewed captures. Its hosted run `37183740478` remains in progress;
  main is still `10aae802`. This new combined source has no fresh installation,
  complete gates, build, preview, audit or publication proof at initial handoff.
  Next: Root manifest review, owned installation and released heavy verification.

### Video/Native Restack Preparation — 2026-10-04

- Prepared the complete existing multi-track video editor, cuts/trims, linked
  and independent audio, shared undo, ownership-safe delivery and outside-canvas
  gooey navigation above the protected recent-auth main source.
- Retained exact original two-file AAC clock correction/source offer; current
  package pins, recent-auth bootstrap and all existing gates are preserved.
  Excluded the old deadline increase, already-identical gate bytes and the
  later seven-file SDK variant from `c358434`.
- Preserved current factual dependency/auth receipts; old audit and publication
  allocation records are explicitly historical. The scanner retains 300,000 ms.
- Original 13 canonical failures and exact `4ca0d8c` Linux 18-case proof remain separate.
- Adjusted unpublished local HEAD to the byte-identical protected PR #22 squash
  reference after proving all 297 inventoried/protected before-and-after hashes.
- Fresh normal installation passes with zero audit findings; the seven pending
  dependency-install-script warnings remain. Scoped formatting, ESLint, CSS,
  forced full types, knip and locale checks pass. All 11 actual-artifact vendor
  controls pass with their source/provenance/cache negative cases retained.
- Complete Mac WebKit proof passes all 18 cases. The unchanged canonical quality
  run then fails two Chromium page/Worker timestamp-gap assertions; 3,028 covered
  cases pass and all original coverage floors hold. Static/publication/full-audit
  gates pass, but later workerd/script/build phases are not reached. This failed
  run remains failed; no exact gap value or producer cause is inferred.
- Added an approved test-only real SDK timestamp-setter observer that delegates
  the original method, retains fixed numeric records before assertions and changes
  no production decoder, threshold, deadline or lifecycle authority. Scoped
  formatting passes. Two initial lint attempts failed fixture style rules; the
  coherent mechanical corrections pass without suppression. The one original
  10-case Chromium observation then passes eight and preserves both gap failures.
  Numeric records prove the input discontinuity remains while native-derived
  samples are continuous before the SDK setter. No full quality retry occurred.
- Reviewed the existing seven-artifact AAC span correction and MPL source offer
  read-only. No production bytes, constructor, dependencies or stock baseline
  were changed. The current observer assumes one setter call per emitted sample;
  reuse must explicitly account for the span mapper's two calls rather than
  copying an invalid gate. Root source/regression review comes next.
- Prepared the approved six preferred-source/guard/source-offer paths exactly
  from the existing correction, without importing its constructor-proxy test
  helper. The current fixture describes setter events accurately and preserves
  all original gap, waveform and time bounds, adding real inserted-gap silence,
  post-gap/final tone and exact coded-frame extent controls. No new installation,
  runtime, stock comparison or full quality retry occurred on this source.
- SAST, E2E and release proof remain open. Real edit/export/device visuals and
  the existing mobile dock overlap remain to verify. No push or protected merge
  of this video source occurred; the original 13 CI failures remain unchanged.


### Seven-artifact native regression proof — 2026-10-04

- Fresh normal own installation verifies the seven corrected artifact hashes,
  with zero audit findings and pending script-review warnings unchanged.
- Scoped static gates and all 34 installer controls pass. Original Chromium ten
  and complete Mac WebKit 18 cases pass under unchanged bounds; the added real
  gap-silence, post-gap/tail audio and emitted-frame controls pass.
- Retained the earlier two Chromium failures and original 13 CI failures. No
  new Linux, complete-quality/SAST/device/UI/export/release certification is
  claimed. Full quality then pinned SAST is next, before protected publication.

### Complete local video quality and SAST — 2026-10-04

- One unchanged quality run passes 3,030 covered and 69 actual workerd cases,
  all original coverage floors, complete native codecs and every static,
  source/built publication, audit, script and production-build gate.
- Pinned Semgrep 1.174.0 passes 510 rules on 2,205 targets with zero findings;
  15 oversized files are skipped. Owned captured resources close independently.
- Retained original 13 CI failures and earlier local gap/lint/read failures.
  Mac engine/local gates do not certify new Linux, full device/edit-export/UI
  or production release. Exact reviewed release/startup source integration is
  next; no push, protected merge or feature expansion occurred.


### Workspace-capacity restack preparation — 2026-10-04

- Replayed original PR #16's single capacity commit above current main `8354602`
  on a new owned branch. All original capacity behavior and meaningful role,
  tenant, write-time quota, concurrency and retained-content tests remain.
  Resolved only additive PLAN/CHANGELOG conflicts; old references are unchanged.
- Preserved current auth/administrative guards, generated 0019 metadata and
  dependency/publication controls. Package changes only add the existing plan
  migration regression to the bootstrap command. Corrected original 0020
  generation drift using reviewed real Drizzle output: only the eight-column
  workspace-plan snapshot and journal extension are copied. All 26 old tables,
  the 0019 chain, original SQL/backfill/three triggers and main data remain.
- Original `fdd55f2` hosted green remains attributed to that hash. This preparation
  now has a normal fresh owned install with zero audit findings and one successful
  scratch generation; no tests, build, visual, new CI or publication proof.
  Source preparation contains 33 paths after metadata correction. Alignment to
  post-video/release main precedes executable gates; M19 and public-launch
  certification stay open. Confirmed final Starter/media policy remains required.

### Recent Authentication Restack Preparation — 2026-10-03

- PR #21 merged as `10aae802` after all seven exact-head checks passed and a
  fresh 13-endpoint policy check completed. Its local private-policy journey
  passed eight cases across four devices with axe and viewed quota captures;
  the existing iPhone fixed navigation/heading overlap remains unresolved polish.
- Prepared original PR #14's single-commit, 55-path recent-credential delta on
  a new owned branch above this main. Only an additive CHANGELOG conflict
  required resolution; PLAN/SECURITY merged without source conflicts. Private
  cohort/ledger and the eight-field administrative guard, human controls,
  dependency pins and publication safeguards remain preserved. Original and
  later stack references are unchanged.
- Original recent-auth CI metadata contains one successful attempt; local
  fixture, lint, timing and browser failures remain recorded separately. Four
  retained PNGs are historical captures, not fresh restack evidence. No candidate
  modules, install, tests, build, browser run, push or CI have occurred. Next
  review the complete auth/session/client contract, then fresh real-role and D1
  proof under unchanged gates. M19 stays open; feature expansion remains held.
- Corrected the original migration-generation metadata gap using actual
  installed Drizzle output from an isolated scratch copy. The generated SQL
  adds only the nullable integer credential column; all older journal entries
  and snapshot structure remain unchanged. Copied only the verified journal
  extension and 0019 snapshot, retaining the original SQL/policy comments.
  Fresh normal installation passes with zero vulnerabilities; the revised
  57-path candidate still requires its own scoped and complete gates.
- Preserved an avoidable scoped formatter invocation failure: four historical
  PNGs and the SQL file were passed to a parser that does not support them.
  Corrected only the supported-text selection, without changing artifacts,
  SQL, rules or source; scoped format/lint then pass. Complete real-auth/client
  proof passes 284 cases and actual migrated D1 proof passes 12 cases.
- One unchanged complete `npm run quality` now passes: 2,909 covered cases,
  all original coverage floors (85.44% branches), 69 actual workerd cases,
  every static/source/audit/script/asset gate and production build. Audit reports
  zero vulnerabilities. Pinned SAST passes 510 rules on 2,155 tracked targets
  with zero findings; 15 oversized files are skipped. Owned resources close.
  New exact-head hosted full-device checks and fresh credential/private-policy
  visuals remain required before merge; M19 and production gates stay open.

### Private-admission administrative boundary — 2026-10-03

- Preserved the original private-membership restack and its new-main auth,
  dependency and publication controls. Fresh scoped admission, actual-D1 and
  migration proofs pass 165, 13 and 32 cases respectively.
- Reused the existing account-field guard to protect server-owned identity,
  admission, recovery and moderation state at administrative boundaries. Four
  complete real-auth files pass 101 cases after meaningful stored-state negative
  controls on stock source. Normal profile and supported management flows pass.
- Scoped lint and forced full types pass. The revised 41-path candidate then
  passes one unchanged complete `npm run quality`: 2,847 covered cases across
  257 files, all original coverage floors (85.35% branches), 68 actual workerd
  cases, every static/source/audit/script/asset gate and production build.
  Full audit reports zero vulnerabilities. Existing Python 3.13.7 is selected
  through command PATH; no global launcher or source workaround is added.
- Pinned SAST passes 510 rules across 2,143 tracked targets with zero findings;
  13 oversized files are skipped. All owned processes, six browser profiles,
  port 5273 and gate storage are closed. Original failed CI/local attempts and
  uncorrected stored-state negatives remain preserved. New exact-head hosted
  full-device/aggregate checks, fresh private-policy visuals and production
  activation remain pending; M19 stays open and feature expansion remains held.

### Private Admission Restack Preparation — 2026-10-03

- PR #20 merged as `0b0c9c2` after its exact-head required checks passed. Fresh
  local human-verification proof passed eight four-device cases with axe; all
  four fixture captures were viewed. This proves the named fixture lifecycle,
  not live Cloudflare verification or production activation.
- Prepared the original four-commit PR #13 private-admission delta above that
  protected main on a new owned branch. Only additive PLAN/CHANGELOG conflicts
  required manual resolution. Dependency pins, Node floor, Stylelint policy,
  publication controls and existing human controls remain preserved; the only
  package script change adds the existing membership migration regression to
  `test:bootstrap`. Original and later stack references remain untouched.
- Kept original failed bootstrap-fixture CI and local browser timeout/retry
  history. Original branch CI metadata records one failed run followed by three
  successful runs; those results do not certify this new restack. No new install,
  test, build, browser run, push, CI, remote migration or deployment has occurred
  for this candidate. M19 remains open; the next slice is Root review and fresh
  real-auth role, actual-D1 and migration proof after the native lane is released.

### Protected Main Gate Boundary and Human Restack Preparation — 2026-10-03

- PR #18 merged as `7a3b4a5` after exact-head hosted Quality, SAST, four devices
  and aggregate E2E passed. Linux Quality passed all 2,789 covered tests and 63
  workerd cases; branch coverage was 85.28%, with zero audit vulnerabilities.
  The earlier local 24 failures/84.8% branch coverage remain failed history;
  their cause is not assigned from the Linux pass.
- Prepared the original two PR #12 commits on a new owned branch above that
  main boundary, preserving its dependency and publication corrections. Only
  planning/changelog overlaps required manual resolution. No original/later
  stack branch was rewritten. Fresh normal restack installation passes with
  zero vulnerabilities; 153 focused real-auth/client cases, one actual-D1 case,
  eight bridge cases and four native-browser cases pass.
- The unchanged restack quality command passes 2,830 covered tests and all
  coverage floors (85.31% branches), 64 workerd cases, source publication,
  full audit and subsequent Node suites, then exits 127 at the existing asset
  script because the command PATH cannot find `python`. This failed terminal
  result remains recorded; no full local quality pass is claimed.
- Adding the existing Python 3.13.7 libexec directory only to the remaining
  commands' PATH passes 24 asset tests, four CI policy tests, the production
  build and 42 artifact controls, plus built publication. SAST passes 510 rules
  across 2,137 tracked targets with zero findings; 13 oversized files are skipped.
  No source/global launcher change or broad suite retry was needed. New exact-head
  hosted canonical/security/device checks and protected merge remain required;
  production human-gate activation is not claimed. M19 remains open, feature
  expansion is held, and failed main release UI audits still block deployment.

### Exact Main Quality Failure Boundary — 2026-10-03

- Canonical corrected source publication and unchanged full audit pass; audit
  reports zero vulnerabilities. The complete quality command then fails at
  covered tests: 2,765 passed, 24 failed across ten of 253 files, with branch
  coverage 84.8% below the unchanged 85% floor. Later integration/scripts/build
  stages did not run. Both local failed quality boundaries remain recorded.
- Application, Worker, test and runtime configuration source remain exact main;
  no tests, thresholds, deadlines or assertions were weakened. Updated tooling
  influence remains unknown. A reviewed draft and one exact-head Linux control
  can record this boundary; no merge-ready, M19 or deployment claim is made.

### Publication Byte Accounting Correction — 2026-10-03

- Preserved the initial main full-quality failure at the publication gate.
  Duplicate working/index/history occurrences were charged before dedup despite
  requiring no distinct scanner work; ordinary bytes already exceeded the
  unchanged 512 MiB cap before archive expansion.
- Reused the reviewed existing scanner correction: every original occurrence
  retains path/private-value/LFS checks, while exact filename/bytes/actual-mask
  candidates share one charge. Same-path changed versions use disjoint scanner
  files. All history, rules, exceptions, archive bounds and budgets remain intact.
- Actual main scanner regressions pass 24 cases. Full source publication passes
  15,576 checks with 552,520,986 raw/260,328,234 distinct bytes. Fresh normal
  main installation also passes with zero vulnerabilities. Full quality
  re-execution and required security/device/exact-head CI remain pending;
  no commit, protected merge, deployment or feature expansion is claimed.

### Stylelint Audit Remediation Preparation — 2026-10-03

- Pinned the exact official Stylelint source archive that removes the vulnerable
  micromatch/braces chain, preserving its unmodified upstream metadata and honest
  URL/integrity. This is unreleased development source, not a patched npm release.
- Preserved standard config 40.0.0 and all existing settings; added
  `value-no-invalid` to retain the parse/math checks moved by upstream. Raised
  the Node minimum to 24.15.0 while retaining the existing Node 24 CI selector.
- Prepared only the main-based dependency/configuration delta. Main scripts,
  unrelated dependencies and install hooks remain intact. Separate isolated
  source proof passes 38 behavior cases, current CSS, full audit and fresh
  normal installation; this main-based tree has not been installed or certified.
  M19 and exact-source quality/security/device/merge gates remain open.

### Workspace capacity — 2026-10-02 (unverified candidate)

- Added explicit server plan records, historical-grant migration and member-only
  capacity projection. Public plan limits remain separate from private access,
  invitations, roles and organization metadata.
- Upload admission and metadata commit now read live paid-period/suspension
  authority inside their D1 conditions. Audit and completion are fenced by the
  actual reservation-bound insert; pending cleanup continues to consume quota.
- Added plan, authenticated role/tenant, concurrency, downgrade and recovery
  regression cases. Focused shared/Node cases, real D1 admission and actual
  migration checks passed. Canonical static/publication/dependency gates cleared;
  2,925 covered cases passed with floors retained, while a cron fixture lacked
  its new explicit plan record. Fixed that fixture and its twelve focused cases
  passed. Complete final-source canonical/SAST certification remains pending.
  No subscriptions, production migration or public launch occurred.

### Recent credential proof — 2026-10-02 (unreleased candidate)

- Updated the implementation receipt, checklist and operations status after all
  exact-commit gates passed. Corrected the threat model's obsolete tag-deployment
  description to the current main-only, fully gated production policy.
- Added save/export guidance before the full-page credential sign-in, since its
  navigation follows the existing session-only unfinished-edit lifecycle.
  All twelve prompt messages include it. The preceding complete local quality
  run passed 2,903 covered cases and 69 workerd cases, with every coverage and
  bundle floor retained. Final wording passed focused/catalogue checks and all
  four built browser/axe journeys; their actual captures were reviewed. Final
  SAST passed 510 rules over 2,152 files with zero findings. Exact-commit hosted
  canonical quality and the full 144-journey matrix then passed for runtime
  `77f6a9a` in CI `37009328785`. Three unrelated journeys used existing retries;
  all new credential journeys passed first attempts. No merge or deployment occurred.
- Visual review of the credential prompt found mobile background text visible
  through the glass surface. The dialog now uses an opaque theme surface;
  screenshot evidence captures its viewport. The initial new browser journey
  passed two of four devices; the corrected capture/layout run passed all four,
  retaining refusal, actual sign-in, explicit retry and axe checks. All four
  actual prompt captures were opened and reviewed. Full matrix certification
  remains pending.
- Added server-owned session credential proof, with a nullable migration for
  historical sessions. Successful password/validated identity sign-in creates
  proof; email verification, challenge completion, renewal and browser fields
  cannot. Sensitive custom APIs and organization/admin/account-security plugin
  mutations refuse proof older than ten minutes, absent proof or future dates.
  Ordinary permitted editing, saving, reads and personal bootstrap remain usable.
- Added cloud credential/connection checks and reserved the billing subtree.
  Fresh proof never replaces role, cohort, verified-email or account binding.
  Same-account sign-in retains a selected workspace only if membership remains;
  a new account or revoked membership cannot inherit it.
- Added a lazy, account-generation-bound re-sign-in dialog in all twelve locales
  and a bounded internal return route. Denied mutations are not silently replayed.
  Established-user fixtures use real password sign-in; verification-only negatives
  still exercise an unproved session.
- The initial server-focused suite passed 84 cases. Expanded tests found case
  mismatches in new dialog-name assertions and a renewal fixture that aged only
  `updatedAt`; the pinned auth library renews based on expiry. Corrected both,
  retaining the negative proof assertions and forcing an actual renewal.
  Final complete gates and production enforcement remain pending.

### Private membership and bounded admissions — 2026-10-02 (unreleased)

- Added server-owned pending/public/private membership. Migration preserves
  historical private accounts and workspace grants. New private admission
  consumes its email-bound offer and activates its role/cohort transactionally;
  revocation races leave the candidate pending, even after email verification.
  Client cohort fields cannot grant private membership.
- Public accounts cannot list, issue, revoke or rotate private invitations/links,
  regardless of workspace role. Pending accounts cannot reach custom workspace
  APIs or privileged auth-plugin endpoints. Production public signup stays closed.
- Added a lifetime grant of two new successful admissions, shared by targeted
  email invites and reusable links. Pending offers reserve capacity; unused
  revocation/expiry releases it. Accepted spend survives recipient deletion and
  rotation. The send-rate budget remains independent.
- Migration retains the two oldest live pending offers per inviter, revoking
  excess reservations without removing admitted users or workspace access.
  Historical accepted offers do not consume the new grant. Link rotation/revoke
  now also revokes its unused email reservations, freeing their slots.
- Corrected initial-owner bootstrap for the new pending-by-default schema: it
  explicitly grants private membership while preserving mandatory email
  verification. The real full-migration bootstrap test protects this path.
- Full hosted coverage found that the separate real-auth owner-bootstrap
  fixture still omitted the newly explicit private membership. Corrected that
  fixture to match the tested production bootstrap SQL; pending accounts remain
  refused. The failing run passed the other 2,840 covered tests and all coverage
  floors, but correctly blocked the browser matrix and is not a quality pass.
- Local browser verification timed out within the unchanged 60-second journey
  limit. Split quota/refusal/revocation proof into its own real journey while
  preserving the existing account/workspace isolation assertions and all
  deadlines. No case, role, device or accessibility assertion was removed.
- Added an own-account budget response and distinct quota-conflict error so a
  spent lifetime allowance is not reported as a temporary email-rate limit.
  The separate real quota journey exercises two reservations, refusal of a
  third, unused revocation and replacement. It passed locally with axe on all
  four devices; all four quota-error captures were opened and reviewed. The
  existing iPad isolation journey timed out at its final denial screen, leaving
  the local expanded batch at 7/8. An isolated recheck also timed out before the
  Members dialog while the independent publication scanner consumed about seven
  CPU cores. Both failures remain recorded; browser deadlines were not changed.
- Hosted run `36989072536` passed all seven gates for source `e83ae04`:
  canonical quality (2,841 covered tests, unchanged global floors, 68 workerd
  tests, script checks and build), SAST (510 rules, 2,141 files, zero findings)
  and all 136 existing Playwright/axe cases. Desktop sharing and iPad isolation
  used the existing retry and remain recorded as flaky. The new separate quota
  journey still needs the expanded 140-case hosted matrix. No deployment or
  full M19 certification is claimed.
- Expanded exact-source workflow `36992631513` passed every gate for `08834df`:
  2,841 covered tests, unchanged floors, 68 workerd tests, complete script/build
  gates, zero-finding SAST and all 140 Playwright/axe cases. All four devices
  passed private isolation and quota/refusal/revocation/replacement. The iPhone
  gallery journey passed on the existing retry and is recorded as flaky.
  Membership verification is complete; public signup, recent authentication,
  plan quotas, payments, public navigation and complete M19 release audits remain
  unfinished. The next recent-authentication requirements explicitly distinguish
  credential presentation from email verification and session renewal.

### Human verification evidence — 2026-10-02

- Pushed runtime source `b908155` in draft PR #12. Hosted run `36976426895`
  passed canonical quality, exact-source SAST and all 136 four-device
  Playwright/axe journeys. Quality included 2,830 covered tests, all coverage
  floors, 64 workerd tests, script checks and production build. SAST ran 510
  rules across 2,135 targets with zero findings.
- Stopped the duplicate local quality process tree after verifying its ownership
  and the hosted pass. It exited 130 during covered tests; no local full-quality
  pass is claimed. Earlier local lint/native/fixture failures remain recorded.
- Passed eight local challenge lifecycle/configuration-failure cases with axe,
  reviewed all four widget-fixture captures and actual English desktop/Arabic
  phone auth renders in light/dark, and found no clipping or browser errors.
  Named fixtures do not prove live provider verification.
- Reviewed planning: M19 remains open. Public/private cohort admission, atomic
  two-invite grants, Stripe ownership/webhooks/entitlements and paid workspace
  policies are the next slice. Video regressions, live provider verification
  and unchanged Lighthouse/screenshot release audits still block deployment.

### Human verification follow-up — 2026-10-01

- Added human challenges to password sign-in and verification-email resend, shared
  one admission challenge between email and OAuth controls, and rejected existing
  unverified or banned sessions before custom account/workspace reads and writes.
- Siteverify now validates bounded JSON with Zod and exact boolean success,
  hostname and action. Verification has a ten-second deadline, refuses redirects,
  sends no user identifiers, email or IP, and returns fixed errors without logging
  provider credentials or response bodies.
- Added translated retry controls after widget/script failure and removed failed
  script tags before retry. Responsive sizing uses the provider's actual 300×65
  or 150×140 dimensions and reserves space before loading. Size changes invalidate
  the previous widget and ignore its late callbacks.
- Existing unverified/banned sessions are refused before Better Auth organization
  and admin plugin endpoints as well as custom APIs. Focused verification passed
  101 tests; real workerd/D1 admission wiring passed one integration test. Added
  explicit browser lifecycle fixtures for expiry, retry, configuration failure
  and bounds. Complete quality, SAST, four-device and visual gates remain pending.
- Replaced temporary shared dependency links with an independent `npm ci`:
  786 packages installed and zero audit findings. Restricted Vitest concurrency
  and sequenced native browser files after Node suites without changing any
  assertion deadline, coverage floor or performance budget.
- Replaced expired Cloudflare OAuth through owner-completed browser login.
  Readback confirmed the existing managed Turnstile widget covers `lumafoil.com`
  and production already has its verification secret. No duplicate widget,
  credential rotation or production deployment was needed. Live verification of
  the new implementation and release certification remain unclaimed.
- Corrected the native QR backdrop test after a full quality run exposed an
  assumption that glyph pixels should have the backdrop color. It now samples
  actual placement padding and compares an unboxed negative control, retaining
  the original color threshold. All 21 native pipeline tests passed afterward;
  the next full run passed all 2,830 covered tests and all 64 workerd integration
  tests, but the performance harness exposed a separate 100 ms asynchronous
  heading fixture race. A focused rerun reproduced the same test-only bound
  failing for already-loaded headings. Content fixture assertions now exercise
  the existing production readiness bound, with wrong-screen/content/view checks
  and a never-completing image decode as negative controls. Production readiness
  deadlines and Lighthouse budgets are unchanged. After lint rejected an empty
  callback in the stalled-decode fixture, replaced it with a standard pending
  promise. Focused lint and all four native content tests passed. Another
  complete quality run is required before certification.
- Updated the privacy date and all twelve locales to disclose browser/network
  information processed by Cloudflare's widget, separately from the minimal
  server verification body, and linked the provider's privacy addendum.

### Human Verification — 2026-10-01

- Added mandatory real production Turnstile keys and HTTPS-origin validation.
  Bound signup/OAuth entry and password recovery to distinct form actions and the
  canonical hostname, through a narrowly scoped Better Auth plugin. Tokens are
  schema-bounded before provider calls; unsupported/failing verification does not
  create an account. Challenges remain separate from email verification and roles.
- Corrected strict rate-limit routing from the obsolete `/forget-password` name
  to `/request-password-reset`, and included OAuth entry. Added negative regressions
  for dummy keys, missing/oversized/forged/expired/replayed challenges, wrong host
  and action, and provider failure. Their first execution remains pending while
  the separate video checkout completes its four-device verification.
- Held protected client controls while configuration is unknown, refreshed
  single-use challenges after each request, shared one signup challenge between
  email/OAuth controls, and translated human-verification guidance in all locales.
  These changes are implemented in an isolated worktree; no production human-gate
  configuration or completed UI/security certification is claimed yet.

### CI/CD And Repository Protection — 2026-10-01

- Added automatic PR quality/Semgrep/four-device checks and automatic main
  deployment through the same CI plus the unchanged complete UI release audits.
  Two current-main guards reject non-main and superseded production sources;
  bounded jobs, serialized deployment and a parsed health response fail closed.
- Added CODEOWNERS, a verification-focused PR template, bounded weekly Dependabot
  updates, versioned GitHub policy and a read-only remote-drift check. Repository
  settings now restrict Actions to reviewed full-SHA pins, require external-fork
  approval, retain read-only tokens and restrict production to main.
- Added regression exercises for failed/skipped/cancelled/missing device results,
  stale/non-main releases and missing/weakened GitHub controls. Added pinned
  actionlint to canonical quality and fixed its newly detected unused readiness
  counter in the existing audit workflow without suppressing the rule.
- Updated locked brace-expansion and fast-uri, and narrowly pinned Cloudflare's
  Undici 7.29.0 requests to 7.29.1. The current npm audit reports zero findings;
  the seven-day package-age policy and all coverage thresholds remain intact.
- Protected main with PR/check requirements and no administrator bypass, and
  made version-tag history immutable. Relocated both Cloudflare deployment
  credentials into production environment secrets through a one-time encrypted
  Actions artifact; removed repository copies and all transfer artifacts/keys.
- Consolidated the two production-source guards into one composite after the
  unchanged zero-duplication gate caught repeated YAML; both call sites retain
  negative source tests.
- Fixed the newly reproduced local publication-scan timeout: complete candidate
  scans retain every rule/byte but receive a five-minute completion bound.
  Scanner errors now expose only finite timeout/execution/signal/exit reasons,
  with negative regression tests; private scanner output remains withheld.
- Replaced dynamic regex construction in the workflow-shell test extractor
  with numeric indentation slicing after hosted Semgrep caught the pattern.
  The source-guard behavior assertions remain intact; no SAST rule was suppressed.
- Reconciled the current plan, security policy, README and release runbook with
  the owner's automatic-deployment/solo-review decisions. Older manual-only
  entries remain historical. M19 performance and certification work remain open.
- Corrected workflow guidance to identify production environment secrets and
  protected-main deployments after the credential-scope and trigger changes.

### Release Verification — 2026-09-22

- Pushed the modern README, reconciled M19 status evidence, generated Worker
  bindings and WebKit navigation corrections directly to `main`; current source
  for the guarded run was `41694af`.
- Manual Deploy run `35698316774` passed canonical quality, pinned SAST, all four
  Playwright/axe device jobs and all four complete screenshot/axe profiles. A
  fresh failed-job rerun replaced a transport-unstable desktop runner without
  changing source or suppressing failures.
- Lighthouse passed 33 of 36 desktop surfaces and 3 of 36 mobile surfaces. Three
  desktop and 33 mobile performance failures kept the UI aggregate red, so
  migration/deployment was skipped and no `v2.0.0` tag or GitHub release was
  created. Budgets remain unchanged.

### Fixed — 2026-09-21

- Mobile menu links now remain mounted until route navigation commits, preventing
  WebKit from cancelling the destination when the sheet closes. Email-verification
  journeys use the existing bounded navigation retry for the same documented
  WebKit interruption.
- The multi-account iPhone viewer journey now uses the existing slow-test budget
  so hosted WebKit can finish its terminal axe scan without removing assertions,
  retries or accessibility coverage.

### Documentation — 2026-09-21

- Regenerated committed Worker bindings so `DROPBOX_ACCESS_TYPE` is represented
  in `worker-configuration.d.ts`; the manual release workflow now sees the same
  environment shape as `wrangler.jsonc`.
- Rebuilt the README around current light/dark editor and feature images, with
  direct hosted, self-hosting, status and security paths.
- Replaced stale release automation and broad readiness wording with current
  source-backed boundaries: GitHub workflows are manual-only, cloud storage is
  preview, video support is capability-dependent, and remaining offline, UI,
  performance, hardware and final-tag gates stay explicit.
- Removed volatile test totals and compressed the long feature manual into a
  product overview, quick start, architecture, verification and documentation
  map so future changes are less likely to leave false claims behind.

### Production Deployment — 2026-09-13

- Pushed source `4c5a2ed` directly to main and deployed it to `lumafoil.com` as
  Worker `94614672-421b-4ef6-bb85-a577e6f19914`, including the final Save Image
  label. Build, bundle limits and the eight-value protected publication scan
  passed. No migration or credential change was needed.
- Twelve hosted public checks passed with exact current asset hashes. Read-only
  checks retained one anchored Owner, no Admins and existing content counts.
  Production Logs and Traces remain disabled. The first deployment's D1
  authorization failure is retained separately from the successful retry.
- Google Drive and Dropbox authorization and real refresh-token exchange now
  pass. OneDrive and the remaining live file/folder/share workflows are still
  being verified; broader screenshot, performance and final certification gates
  remain explicitly open.

### Editor Organization And Accessible Tour — 2026-09-13

- OneDrive upload sessions now pass the filename only in the URL and retain the
  explicit rename-on-conflict body. Real personal-account probes rejected the
  redundant body name with HTTP 400 and accepted the rename-only request; probe
  sessions were cancelled without uploading data.
- The local audit server now pools static-file HTTP connections while retaining
  SDK dispatch for application routes and uploads. This fixes reproduced Windows
  loopback socket exhaustion without reintroducing the rejected-upload failure.
  Sustained exact-byte, real authentication and negative origin/header checks
  passed; the broader screenshot inventory still requires completion.
- Microsoft cloud identity parsing now accepts optional name/email claims while
  requiring the provider's stable subject. Available full/given/family names or
  email supply the label; a bounded real subject is shown when those claims are
  absent. Missing or empty subjects still fail. Live diagnostics isolated the
  OneDrive failure to identity parsing after successful token exchange.
- Failed cloud callbacks now append a private audit classification using only
  the authenticated actor, provider, finite internal stage/reason and HTTP status.
  Codes, tokens, provider messages, callback URLs and personal claims are excluded.
  The callback page and one-use session-bound authorization remain unchanged.
- Separated included Presets from Saved user watermarks in the editor tools.
  Navigation now reads Images, Documents, Videos, Bulk, Saved Watermarks and
  Watermarked Images. Existing user content keeps its storage identities.
- Moved Save Image beside New above the canvas while retaining the existing
  output panel. Export PDF and Export Video now sit in their canvas toolbars and
  retain their existing export actions. Crop occupies the former Export tool slot.
- Renamed the image canvas action to Save Image after the final label request;
  its output, download and cloud-save controls retain their existing behavior.
- Link-backed actions now share the same title casing as ordinary buttons.
- Fixed a late sample-photo decode invalidating the first preview of a newly
  selected photo and leaving output controls disabled. Original-resolution
  export readiness and stale-frame disposal remain enforced.
- Failed or terminated image workers now reject subsequent requests promptly.
  Refused message transfers release their untransferred bitmaps and clear only
  the failed pending request, preserving other work.
- Moved link management into a Watermarked Images modal and removed the redundant
  Shares page. Public links and their copy, share and revoke actions remain.
- Added a six-pixel selection clearance outside painted watermark bounds. Full
  circular text is available without overlapping end glyphs; saved half-circle
  values retain their appearance.
- Attached the character/detail toolbar to the text field, shortened its helper
  to the character limit, centered link actions and zoom/grid controls, condensed
  synchronization status, and allowed canvas/tools to have independent heights.
  Headers now scroll with the page on every device.
- Replaced automatic feature tips with an optional, replayable guided tour.
  Account Settings includes tour replay and discreet font, symbol, sticker and
  interface license links.
- Corrected shared glass gradients, text, button, switch and focus colors for
  contrast. Current visual/contrast and aggregate release verification are tracked
  in PLAN.md; implementation alone does not establish complete WCAG conformance.
- Fixed the shared server request option that prevented Google Drive, Dropbox
  and OneDrive connections from completing. The native Worker rejects
  `redirect: 'error'` before sending a request; token, account-identity and
  revocation requests now use manual redirects and refuse redirection. Credentials
  are never forwarded to a redirect destination. Real Worker regression tests
  and protocol refusal cases passed; post-deployment provider journeys remain
  separately tracked until they have actually completed.

### Production Deployment — 2026-09-12

- Deployed source commit `0d764ec` to `lumafoil.com` as Worker version
  `fbbf320b-9041-4801-8373-f8d7fb022191`. The protected deployment applied
  migrations 0013–0017, confirmed the remote database current, accepted all four
  cloud secret bindings and passed the build/publication checks.
- Twelve hosted public checks passed. A fresh browser restored the original
  photo and showed the new Image controls and available cloud Connect actions.
  Read-only checks preserved the sole Owner, no Admins and existing content.
  Post-deployment readback confirmed the new version serving traffic with
  Workers Logs/Traces disabled. Microsoft Cloud Storage now retains only the Web
  server callback; its separate sign-in registration was unchanged.
- This receipt accompanies publication of the deployed source; remote-HEAD
  verification is separate. At the owner's request to stop for the night, the
  pending Google attempt was cancelled without granting access. All providers
  remained Not Connected; live provider and performance checks resume next session.

### Local Release Verification

- The canonical quality command passed with 2,742 unit/browser tests, 61 real
  workerd tests and all 42 built-artifact checks. Coverage meets the unchanged
  thresholds; static, dependency, publication and bundle checks passed.
  Staged-source SAST passed 509 rules over 2,098 targets with zero findings.
  This checkpoint precedes the Account overflow and named Dropbox credential
  format corrections found during subsequent release checks.
  The corrected Account build subsequently passed all 42 artifact checks and
  a fresh protected publication scan comparing all eight configured private
  values, including the new cloud credentials, without exposing them.
- All 128 four-device E2E cases have passing evidence across the initial run
  and the corrected 49-case rerun, counting nine repeated setup cases once.
  This is combined case closure, not one clean 128-case run. The original
  failures and exact log hashes remain in the M19 verification records.
- Consolidated screenshot/axe evidence covers every one of 752 required
  surface/profile/locale/theme combinations with 800 PNGs across desktop,
  iPhone, iPad and Android profiles. Completed profile evidence spans four
  invocations; original failures remain preserved. Every selected file was
  hashed and matched before/after archiving; raw evidence stays in ignored
  local storage and a compact per-file inventory keeps the publication budget.
- Production deployment and scoped hosted checks are recorded above.
  Live cloud-provider journeys remain unverified. Performance work stays deferred until
  after launch. Microsoft publisher verification is deferred because the owner
  has no verified Partner Center/MPN account; work/school tenants may require
  administrator approval, as disclosed in the cloud UI and landing copy.
  Account's horizontal overflow was corrected and passed a native iPhone check
  and fresh build. The subsequent screenshot harness fixes wait for pending
  requests before navigation and distinguish workspace Audit from site Admin
  Audit; strict browser-error, axe and overflow checks remain in force.

### Landing Page Reconciliation

- Updated feature descriptions across all twelve languages for mixed-file Bulk, the inline PDF
  reader, video timestamp placement and fades, common templates, first-party
  folders, persistent cloud connections, and explicit workspace sharing. Removed
  the unsupported selected-PDF-page claim and qualified offline, video-format,
  image-quality, Google Drive access and Microsoft tenant-consent limits.
- Replaced the landing-page screenshots with actual current-build captures:
  light/dark Image editors, a font dropdown with recent choices and rendered
  typefaces, sticker tiles, a generated QR watermark, and fitted template tiles.
  Responsive image variants are regenerated from those captures. The approved
  rose-glass layout remains in place; these assets are included in the combined deployment.

- Reconciled the first-use guide after the media, folder and canvas layout work:
  instructions now explain templates, named saves with folders, selection handles,
  inline PDFs, video keyframes/fades and mixed-file processing. The existing
  thirteen topic identities remain stable; shared media tool tabs use the same
  one-at-a-time guidance queue as Image.

### Added

- CSV batch reports quote spreadsheet formula prefixes as literal text in
  filenames, output paths, preset names and errors, while retaining ordinary
  numeric report cells. Alternate separators and embedded quotes remain inside
  their CSV field.

- Saving a new video watermark now retains its timeline poses and fades after
  the draft receives its saved layer identity. Replacing a clip retains the
  watermark designs but clears the previous clip's timing and undo history.
  After Clear, typing in the inline tools starts a new visible draft.

- Mixed-file Bulk processing for images, PDFs and videos, with format-specific
  exports, separate video settings, preserved folder paths, per-file failures
  and bounded mixed-batch concurrency. Image-only Gallery saves now expose a
  destination folder; cloud saves and downloads retain all output types.

- Eighteen editable starter watermark templates, including Draft, Confidential,
  Internal Use Only, Do Not Copy, Proof, Sample, review stamps and photo credits.
  The searchable category picker uses original project-licensed layouts and
  normal watermark specs; applying a template does not create a server record.
- An inline PDF editor with a real page reader, page navigation, accessible page
  text, shared watermark controls, canvas handles and cloud output. Its exporter
  analyzes each page and preserves original text, vector artwork and embedded
  images while respecting the visible page crop and rotation.
- A native video viewer with a scrubbable timeline, per-layer timestamp poses,
  shortest-path rotation and fade-in/out effects. The same motion functions drive
  the preview and the worker that writes each encoded frame.

- Twenty geometric shape tiles, including arrows, stars, polygons, a heart,
  shield and speech bubble, rendered by the same watermark engine as exports.
- A compact text toolbar for common symbols and photo-detail tokens, with
  caret-aware insertion and the editor's shared undo/redo history.
- Snap to grid using the displayed grid spacing, with rotated watermark bounds
  constrained inside the photo. Background touch gestures pan and zoom the view;
  gestures on the selected watermark move, scale and rotate the mark.
- New starts a fresh unsaved watermark while retaining the source photo. Saving
  an inline watermark opens a preset-name dialog before writing the preset.
- Manage access in the account menu beneath the active workspace name, opening
  a compact sharing modal over the current tool. Workspace owners can grant
  View/Edit access, silently add verified existing users, send email invitations,
  create expiring invitation links, revoke links and remove members. Site
  admission remains separate, and existing legacy invitations remain revocable.
- First-use guidance with thirteen stable topics and two short pages each. A
  shared queue shows one tip at a time, pauses for conflicting menus/modals and
  drops tips from a previous page. Server-side claims prevent repeats across
  reloads and devices; unavailable connections defer unknown tips. Cards support
  swipe, keyboard paging and permanent dismissal.
- A centered optional PayPal donation prompt in the application header, using
  the owner's supplied hosted button and a locally served official provider mark.
- Direct canvas manipulation in both preset design and photo editing: click a
  mark to select it, drag to move it, use visible resize/rotate handles, pinch
  to scale, twist to rotate, and use the documented keyboard controls.
- Undo and redo inside the watermark designer, including visible controls,
  Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z and Ctrl/Cmd+Y. A complete drag, resize, rotate,
  pinch or twist gesture forms one history step.
- Recently used fonts in the searchable 551-family picker. Recent choices and
  view preferences remain scoped to the signed-in account.
- Account- and workspace-scoped Editor session restoration for the active
  canvas document, draft watermark and original source photo after a reload.
- One-click reset controls beside placement and appearance sliders.
  Letter Spacing and Curve use the same control and reset independently to zero.
- Official provider marks beside Google and Microsoft account actions, Google
  Drive, Dropbox and OneDrive file actions, connected accounts, and the GitHub
  source link. The unmodified assets and their usage sources are documented in
  `public/providers/README.md`.

### Changed

- Fresh browser verification caught a build-hook ordering error that omitted
  PDF.js worker assets and a media policy that blocked local video playback.
  The client build now emits versioned reader assets independently of HTML hook
  order, verifies their exact bytes/offline inventory, and admits local blob video.
- Persistent cloud OAuth replaces the old browser token SDK/redirect bridges;
  unused MSAL dependencies and script/frame allowances were removed.
  An intermediate same-origin Microsoft popup/silent-iframe response bridge was
  superseded before this release by the confidential server callback flow.

- Selection handles appear when a watermark is clicked or keyboard-focused,
  then hide on an outside click, focus leaving the mark, or Escape. Shape
  selection and placement include the outside of the stroke; round joins stay
  inside those bounds. Shapes use their explicit stroke controls rather than
  a separate text-shadow outline setting.
- Subtle themed separators divide shape proportions, fill, stroke and text/style
  control groups without adding nested cards.

- Single-line form controls and text buttons use the same
  40-pixel height. The Gallery's Check A Photo action uses primary styling.

- Image, document and video toolboxes allow native scrolling to continue into
  the main page when the toolbox reaches its top or bottom.

- Curved text now uses the same measured glyph layout for drawing and selection.
  Rotated ink bounds include glyph corners and overhangs; curve measurement no
  longer leaks its probe font into final rendering. Angular spacing prevents
  curved glyphs from colliding, and multiline curves remain separated.

- Photo replacement cannot export the previous file while the new image is
  loading or after decoding fails. Source changes also invalidate an in-flight
  export, preventing mismatched pixels, metadata and output names.
- Image and bulk exports default to lossless PNG at the original dimensions.
  JPEG/WebP compression and resizing require an explicit choice; previews remain
  separate from the original file used for exports. A high-frequency pixel check
  guards against accidentally exporting an enlarged, downsampled preview.
- The canvas status bar stays on one line, truncating long captions while
  retaining their full text. Interface captions use title casing and English
  interface copy uses American spellings. User-facing organization terminology
  is now workspace; compatible route, database and API identifiers remain intact.
- Desktop tool content scrolls in its own clipped region beneath the header;
  mobile headers scroll naturally with the page. Valid unsaved watermark drafts
  can be exported directly without first creating a library preset.
- Google and Microsoft sign-in retain the validated internal return destination,
  including workspace invitations. Referrers now send only the origin even for
  same-origin requests, omitting invitation/share paths without dropping the
  origin required by provider key restrictions.
- Unified mobile button, range and choice controls; compact visible canvas
  handles retain larger invisible touch targets. Taps select without moving the
  mark, and a two-finger gesture continues as a drag when one finger lifts.
- The closed font selector shows only the font name in the interface typeface.
  Open choices load and display their own fonts; recents remain available without
  font-count or category headings. The popup escapes the scrolling tools panel
  while preserving an enclosing dialog's scroll boundary when used in a modal.
- Photo name and dimensions sit beside the bottom canvas instructions, aligned
  right. Canvas Fit accounts for original output dimensions; zoom affects the
  view without changing the exported photo.
- Standard users now enter the Editor directly and no longer have a redundant
  dashboard. Owners and Admins retain a compact Overview. The workspace primary
  rail contains Library, Editor, Bulk, Video, Documents, Gallery and Shares;
  account, invitations, members and audit are reached from the account menu.
  Account routes use a contextual rail with a return to the workspace.
- Moved Recent work into the Library for presets and Gallery for photos, with
  thumbnail, list and details views on both pages. Moved offline synchronization
  state, counts and Sync now to the bottom of the desktop rail and phone menu.
- Administration now uses a contextual desktop sidebar and the phone's More
  sheet for Users, Organizations, Audit trail, Health and Client errors. The
  selected section is validated URL state, so direct links, reloads and browser
  history retain the destination; Users is the default section.
- Organized the account page into identity and global-role information alongside
  a separate sign-in-method panel, including connected providers and the existing
  account-linking actions.
- Rebuilt the public, authentication and application surfaces from the supplied
  liquid-glass reference with a visible rose/peach scene, translucent panels,
  stronger depth, floating desktop chrome and responsive fallbacks for reduced
  motion, reduced transparency and forced colors.
- Replaced the separate font search and native 551-item selector with one
  searchable, categorized dropdown. Font names and specimens render in their
  own faces; the clipped list supports wheel, touch and keyboard navigation.
  Replaced the QR-only checkbox filter with a pressed-state filter button.
- Rebuilt photo, video and PDF import panels with a clear drop target, a large
  primary file action, a separate folder action and a secondary provider row.
  Preset actions now sit in a grouped top-right toolbar instead of an unlabeled
  row under the description.
- Embedded the complete watermark designer in the Editor side panel, replacing
  the separate Create watermark dialog. Export, gallery and cloud destination
  actions now share one full-width action layout.
- Split Presets and Watermark into separate Editor tools with distinct icons.
  The Watermark controls now live directly in their panel without a nested
  glass card. Editor is first in the desktop and phone workspace navigation.
- Applied rose-themed thin scrollbars throughout the app and clipped the Editor
  panel's scrolling region inside its rounded container.
- Scheduled interactive previews one frame at a time with latest-input
  backpressure, discarded stale subject results and coalesced pointer movement.
  Mouse, touch, pen, pinch, twist, keyboard and control changes remain responsive
  while the rendering worker is busy.
- Global account roles are now **Owner**, **Admin** and **User**. Migration
  `0012_site_roles.sql` preserves the anchored owner, starts with zero admins,
  and makes every other existing account a user. Owners and admins can manage
  non-owner users; the owner cannot be removed, demoted, banned or altered by
  an admin. These roles remain separate from private-workspace roles.

### Fixed

- Accepted Dropbox's 15-character alphanumeric app-secret format as a private
  scan input only when named `DROPBOX_APP_SECRET`. The global 16-character minimum
  remains in force for other secret inputs, and every encoded comparison remains
  active. Nineteen focused publication tests passed, including an encoded canary
  that fails the real scan and passes again after removal; no credential finding
  was suppressed.

- Repaired offline build identity after the service-worker source version changed.
  The builder now replaces the cache declaration itself and refuses a missing or
  duplicate declaration. A built-output check executes the worker's message
  handler and requires its reported identity to match both application shells.
- Corrected earlier documentation and UI that conflated the single site owner
  with an `admin` role and failed to distinguish global roles from workspace
  ownership.
- Preserved each photo's intrinsic aspect ratio in editor, designer and video
  previews when both viewport width and height constraints apply. Portrait and
  landscape photos no longer stretch to fill both limits.
- Kept font results clipped below their sticky search and section headers so
  scrolled names cannot show through or behind the selected-font area.
- Allowed preset-card titles and action toolbars to wrap on tablet widths instead
  of collapsing the description to zero width.
- Prevented dragging the rendered canvas photo from re-importing it as another
  file. Empty Logo drafts stay off the renderer until a workspace logo is
  selected, avoiding a false cross-workspace image error.
- Centered the navigation's Sync now action.
- Removed duplicate undo and redo buttons from the embedded watermark controls.
  The Editor canvas toolbar remains the single visible history control, while
  keyboard shortcuts still use the same document history. Renamed and centered
  the embedded preset Save action because its changes already appear on canvas.
- Kept the desktop canvas at its height-derived display size so workspace and
  tool sidebars cannot shrink it; narrower viewports scroll the editor workspace.
  Removed the unrelated font selector from the Symbol picker. Unfinished Logo
  drafts now persist locally without entering the renderer or saved canvas layers.
  Centered the empty-library New preset action and every Export destination label.
  Centered the watermark section selector. Replaced the Invisible mark checkbox
  and Frame checkbox with themed accessible slide switches. Added Clear canvas beside Undo and Redo;
  it removes canvas edits and layers while retaining the loaded photo, and saved
  document changes can be restored with Undo. Logo upload and signature actions
  now share one uniform centered layout.
- Moved the active photo name and pixel dimensions into the canvas status bar
  beside fit, zoom and grid controls. Replaced the Shape dropdown with a direct,
  accessible two-column shape palette inspired by professional visual editors.
- Unified shape tiles with the shared choice control so arrow keys select shapes
  and the active tile has a visible rose highlight. Watermark type labels wrap
  within their buttons instead of clipping the QR code label.
- Replaced the synthetic editor sample with the same licensed coast photograph
  used on the landing page and included it in offline preparation. Versioned
  the sample and offline cache so existing installations receive the new photo.
- Made the independently scrolling canvas a named keyboard-focusable region.
- Removed the authenticated shell width cap so app pages expand with wide
  browser windows. The editor canvas now defaults to measured Fit zoom, supports
  10–400% zoom with Fit and 100% actions, and provides an optional adjustable
  image-pixel grid overlay without changing exported pixels. Photo name and
  dimensions now live in the canvas status bar instead of the top action row.
- Unified all boolean controls on the themed Switch primitive: editor and bulk
  invisible marks, frames, grid, shape fill/stroke colour, aspect lock, text
  backdrop, tiling, logo background removal and transparent-edge trimming.
- Centered Reset crop, Reset size and Reset all inside their tool panels.
- Disabled automatic GitHub Actions runs and removed the hosted dependency-review
  job. CI, UI audits and deployment remain available only by manual dispatch;
  Dependabot security updates were already disabled and no Dependabot config exists.
- Enabled Cloudflare Always Use HTTPS for the canonical domain and raised its
  minimum edge protocol to TLS 1.2.
- Kept every workspace tool bound to the live, account-checked organization
  shown in the shell after creating or switching workspaces. Audit, Editor,
  Library, Gallery, Bulk, Video, Documents, Shares and preset pages can no
  longer keep reading the previous route-loader organization.

## [2.0.0] - 2026-09-10

_Note (2026-12-01): no `v2.0.0` tag or GitHub release exists; treat this
section as an untagged 2.0.0 candidate. Whether to tag is open (PLAN.md §4
Q18)._

M19 is the production-readiness release for Lumafoil. Source and local evidence
live under [docs/verification/m19](docs/verification/m19/); provider and domain
cutover outcomes are recorded separately because they occur after the tagged
candidate passes its hosted gates.

The owner directed the 2026-09-10 production launch while mobile Lighthouse
timing remained open. The guarded account split and `lumafoil.com` deployment
completed; functional, security and four-device gates passed. Interactive
provider journeys, Web Analytics disablement, final performance/screenshots and
the version tag remain explicit post-launch work.

### Added

- Private personal workspaces, separate site invitations, each user's unique
  rotatable invitation link, count-only referral attribution, and
  administrator-only aggregate account/invitation statistics. Workspace
  collaboration remains a separate explicit action.
- A per-user recent-work dashboard with thumbnail, list and details views,
  account-scoped preferences, real photo/preset previews and offline event replay.
  Access denial hides previously cached rows immediately.
- Database-anchored sole site administration, streaming request-size limits and
  atomic photo/logo/thumbnail storage reservations with durable cleanup recovery.
- Google and Microsoft account sign-in with invitation-gated new identities,
  explicit authenticated provider linking, email-ownership checks, encrypted
  provider tokens and no stored ID-token claims or external avatar URLs.
- A guarded migration for the original two unused accounts, plus an explicit
  empty-database owner bootstrap and a self-hosting guide. No public bootstrap
  endpoint or temporary production-signup bypass is provided.
- A private SQL replay preparation tool that verifies the recorded backup hash,
  refuses Git destinations and existing output, and orders table definitions,
  original data, then indexes/triggers. It executes no backup rows or remote
  commands. Actual isolated D1 restoration and account/workspace preservation
  were rehearsed separately before production changes.
- 500 additional open-licensed font families, bringing the library to **551
  distinct families**, and **400 Microsoft Fluent vector stickers** with search,
  categories, provenance, checksums and locally distributed licence notices.
- A saved-QR creation shortcut and filter. Named codes retain independent
  destinations; exported QR images have independent decoder regression checks.
- Durable account-scoped preset/photo/logo saves and an outbox, reconnect
  replay, visible pending/blocked/conflict states, explicit discard confirmation,
  and keep-both conflict recovery. Stable server identities make lost-response
  retries idempotent; preset updates detect concurrent changes.
- Explicit native cloud-link creation and revocation after Google Drive,
  Dropbox or OneDrive saves. Saving does not automatically publish files.
  Confirmed file identities and partial-batch outcomes are preserved.
- A complete Lumafoil brand kit with outlined wordmarks, approved rounded marks,
  provider/PWA icons, social assets, colours, typography, email signature and
  portable guide/archive. Real editor, QR and library captures and bundled-font/
  sticker specimens support the feature page.
- Bundled software license notices generated by Vite, plus a deterministic
  corresponding-source archive and explicit MPL source offer for the pinned
  Mediabunny video library.
- Support shared mailbox **support@lumafoil.com**, with direct sign-in blocked
  and access limited to the existing licensed owner. Inbound and Send As mail
  were received successfully; recipient checks passed SPF, DKIM and DMARC.
- Correlation IDs, bounded browser-error reports, scheduled database-health
  checks and administrator health/error views. Operational records retain the
  existing seven-day window; sensitive route/query values are redacted.

### Changed

- Private query restoration, account observers and offline admission now load
  only before an `/app` route is admitted. Public auth pages avoid that private
  startup work; same-document sign-in still installs it before rendering a
  workspace. Signed-in public language changes use a fresh exact-session fence
  and never restore workspace data to save the account preference.
- Core login, audit and invitation queries now load a four-schema validation
  leaf instead of initializing unrelated media and administration schemas.
  Desktop file-launch delivery, the bulk engine pool, mark resource catalogues,
  photo metadata parsing and PDF processing load only when their actual action
  needs them; account leases and early error reporting remain synchronous.
- Updated the exact compatible dependency pins for MSAL Browser, i18next,
  react-i18next, Lucide, Mediabunny, Testing Library user-event and
  chrome-launcher. TypeScript 7 and Vitest 5 remain held by the installed
  typed-ESLint and Cloudflare Workers test peer ranges.
- Recent work now uses a stable scrollable results panel, with compact horizontal
  thumbnails on phones and the full card grid on larger screens. This removes
  the large Tools-section shift without delaying the page or adding an empty
  placeholder. The first visible thumbnail is eager/high priority; later images
  remain lazy.
- Inter remains the interface and watermark font. The application shell keeps
  its normal stylesheet discovery so the font does not compete with private
  startup, while prerendered landing/legal documents preload the one built Inter
  file before their stylesheet. Linux evidence identified the public font swap
  as the layout-shift source; the targeted preload removes it.
- Commit hooks invoke the pinned formatter and linters through Node directly.
  Native Windows argument handling avoids repeated small command batches while
  retaining staged-only formatting, strict lint and publication checks. Isolated
  positive/negative proofs preserve partially staged and unstaged changes.
- Device verification now runs in four separate GitHub jobs with the existing
  required aggregate check. Release UI audits derive their parallel matrix from
  the shared page inventory, and tag deployment requires both code/device gates
  and UI audits. Local browser scheduling uses two workers after paired offline
  journeys passed under unchanged deadlines; all 104 device cases remain.
- Authenticated startup now uses one origin-checked `POST /api/me/bootstrap`
  response to seed the existing session, workspace-list, selected-workspace and
  role queries. Every account receives its private workspace; a valid selected
  collaboration remains selected. Revoked selections return to the workspace
  chooser without rendering stale content or looping through sign-in.
- Product identity is **Lumafoil**, with **lumafoil.com** as the sole planned
  production origin and no redirects from retired app domains. Provider
  registrations and mail settings were moved to the new identity; hosted
  cutover and provider-flow proof remain tracked release work.
- Replaced purple with **#C86B82** rose, stronger action contrast and warm neutral
  surfaces. The first generic serif landing was rejected and replaced with
  concrete illustrated feature explanations, following the owner's eZy
  reference. All twelve languages retain equivalent feature/access copy.
- Applied the supplied MIT-licensed liquid-glass reference to application panels,
  navigation and controls, with solid reduced-transparency/forced-color fallbacks.
  The approved landing composition remains; responsive picture variants reduce
  screenshot transfer and follow manual or system theme selection.
- The landing explicitly explains invitation-only hosted access and free
  GitHub source for self-hosting; the footer links to the actual repository.
  The owner chose the original rounded landing icon over the heavier
  intermediate OAuth mark; the kit and provider icons now follow that choice.
- Public landing markup is shared with a build-time renderer for all twelve
  locales. The earlier preview-dependent prerender procedure is superseded by
  a build that needs neither a running server nor account credentials.
- Earlier cache-first online account rendering is superseded by live identity
  checks and immediate account-boundary clearing. Offline display snapshots
  exclude session credentials; sign-out does not silently discard pending work.
- Offline caches use a complete byte-versioned static inventory and independent
  shell. Private URLs, invitation/share tokens and API responses are not public
  cache entries. Old static caches remain while another tab may still need them.
- Creative/media/cloud code loads at its use site. The earlier broad Radix/UI
  chunk group and eager MSAL import were removed. Bundle tooling measures actual
  surface dependencies; final budget and Lighthouse evidence remains required.

### Fixed

- Verified Google sign-in can recover an existing matching verified account
  whose provider rows were lost or never created, but only when that account has
  no sign-in method. Existing password/provider accounts still require explicit
  authenticated linking; unverified, mismatched, forged, replayed and uninvited
  identities remain refused.
- Administrator totals and Gallery filters/actions now retain their final
  geometry while real responses are pending. Loading, empty and failure states
  remain labelled; actions stay disabled until valid data exists. Held-response
  checks across desktop, iPhone, iPad and Android report no shift, overflow or
  axe violations.
- Library export and invitation referral controls now reserve their final
  layout while data loads, eliminating the measured desktop and phone shifts
  without enabling actions before valid data exists. The language chooser is a
  labelled nonmodal menu, so opening it no longer hides the page landmarks or
  headings from assistive technology.
- Filled preset designers now constrain grid tracks, font specimens and hidden
  radio inputs at phone and tablet widths. English and Arabic production-build
  checks keep every visible control inside the viewport and preserve keyboard
  selection with the matching native radio state.
- Lighthouse content checks wait a bounded interval for the final asynchronous
  heading and visible-image decode, while still rejecting wrong screens, broken
  images and decode timeouts. CI report JSON retains only
  finite benchmark, layout-path, rectangle and task-source diagnostics; page
  text, selectors and full URLs are omitted.
- Selecting an Insert detail token could let the closing menu return focus to
  its trigger after the designer restored the text caret. Selection now retains
  the insertion field; Escape dismissal still returns focus to the trigger.
- Bulk filename validation now exposes its composite token/example feedback
  through `aria-describedby` and reports the real invalid state. Device tests
  assert both the blank-pattern failure and valid-pattern negative control.
- Lighthouse previously closed its internally created tab before the rendered
  content assertion ran. The runner now supplies and owns the exact measured
  browser target until route, seeded-state and image decoding checks finish.
- WebKit's automation-level offline switch disabled service-worker cache delivery
  even when the complete cache was active. Offline browser journeys now sever a
  per-test loopback proxy, prove uncached traffic is blocked and cached assets
  remain readable, then reconnect the same origin. A one-operation transport
  fault drops only a real successful photo acknowledgement so replay and
  idempotency remain end-to-end checks. Production offline code is unchanged.
- GitHub's Ubuntu runner could not start the pinned audit browser under its
  namespace sandbox. The ephemeral runner now verifies the exact publisher
  sandbox helper by browser version and SHA-256 before installing that same file
  root-owned with its required mode. No sandbox is disabled and no developer
  machine is changed.
- Completed bulk and video results could expand the iPhone document by six and
  eight pixels. Their grids now use a zero-minimum flexible column and
  shrinkable cards. Replay of the captured pages shows no overflow or axe
  violations, with every control remaining within the viewport.
- Linux audit startup now retains the pinned Chromium build while allowing a
  verified existing root-owned sandbox helper. Startup failures are classified
  before profile cleanup; no operating-system permissions or global browser
  settings are changed.
- Folder import could mount after preset loading, after its mount-only setup
  effect had already run. The directory attribute is now attached when the
  actual input mounts. A loading-to-ready regression reproduced the missing
  attribute; normal photo input remains a separate control.
- The first populated Lighthouse run misclassified browser-local blob images as
  HTTP requests because they share the page's origin. Protocol checks now apply
  only to HTTP(S) traffic, while visible in-viewport images must already be
  complete and decode successfully. Audits use the real sample photograph and
  a normal thumbnail instead of a one-pixel photo fixture.
- PDF export assumed `OffscreenCanvas` existed and failed on the WebKit device
  profile. Rasterization now uses the existing canvas backend, including its DOM
  fallback. A real pixel test first reproduced the missing-capability failure
  and then passed without changing PDF page/content assertions.
- Empty or loading Recent work views constructed a date formatter before any
  dates were needed. Formatting now initializes on first use and reuses the
  locale's formatter across view changes; populated and locale-change tests
  preserve the actual displayed dates.
- Bulk CSV reports incorrectly marked every result as having no per-photo
  override. Reports now distinguish customized and ordinary rows; a regression
  test demonstrated the wrong output before the correction.
- Visual certification could overwrite distinct designer, crop, menu and
  administration captures. New and saved designers now have separate names,
  duplicate capture names fail, and a shared inventory covers every leaf route.
  Reset-password forms, matching-recipient collaboration invitations, language
  menus and bilingual share dialogs are included in the pending visual run.
- Lighthouse reports now use fixed surface names rather than fixture-token URLs.
  Real local accounts, invitations, presets, photos and view preferences prepare
  the audited states; rendered-content checks reject a successful HTTP response
  that displays the wrong page or missing fixture content.
- The browser gate now uses the supported Workers test harness with native
  service/asset dispatch and isolated D1/R2. Routing parity and cancellation
  checks precede adoption. Offline conflict verification now waits for the real
  service-worker lifecycle before asserting readiness, without increasing its
  timeout. The PDF test reader also handles pdf-lib's legitimate normalized
  content streams while retaining original-content and watermark-pixel checks.
- Delayed operating-system file reads could repopulate the launch buffer after
  an account change. Launch ownership is now captured before reading; explicit
  locks and newer launches invalidate older work. Trusted initial admission can
  preserve a new unowned launch, while mounted editor/bulk views receive later
  same-route launches. Editor metadata completion also checks account, request
  and mount lifetime before adopting a file.
- Automatic browser diagnostics could transmit private data embedded in raw
  error messages, rejection values or stack URLs. Reports now retain only fixed
  error classifications, own-asset code coordinates and known redacted route
  shapes. Direct API submissions are normalized again; full user-agent strings
  are no longer stored. Negative canary tests cover both transport and storage.
- A hosted Cloudflare probe disproved the assumption that disabling invocation
  logs removes sensitive request context from custom logs. Persistent Worker
  logs and traces are now disabled in the release configuration, with source
  and generated-output checks; sanitized application diagnostics remain.
  Query redaction alone does not remove bearer tokens embedded in paths.
- Better Auth per-request callbacks could consume an old account's response
  before the SDK's global response hooks ran. The shared account boundary now
  checks request callbacks, retry callbacks and session updates before adoption.
  Mismatched custom-API account headers receive a neutral denial rather than an
  internal authentication exception becoming a server error.
- Cancelling or unmounting video export while preparing a watermark could start
  a worker afterward. Cancellation now covers preparation and worker startup;
  synchronous worker-message failures clear pending work, and disposed clients
  reject new requests instead of hanging.
- A rejected Dropbox loader remained cached and prevented recovery after a
  network failure. Failed loader state and script elements are cleared so a
  later attempt can retry while concurrent requests still share one load.
- Retired the previously published Google Picker key, installed its restricted
  replacement as an encrypted Worker binding, and resolved the GitHub alert as
  revoked. Account OAuth credentials are also installed as encrypted bindings.
  Publication checks permit only the exact revoked historical finding and keep
  current source, index, build and private-value checks strict. Repository-local
  Gitleaks ignores cannot silently bypass the independent publication audit.
- A cached null or different active organization could leave onboarding stuck
  at “Your workspace”. Account/workspace refresh now rejects that stale state.
- Private media cache fallback could bypass a live authorization denial;
  in-flight responses and shared-file inboxes could survive account changes.
  Owner-generation checks, account-bound requests, scoped inboxes and explicit
  local-store cleanup close those paths.
- Native IndexedDB Blob persistence failed on the WebKit test host. Versioned
  byte buffers retain exact content and MIME type, reconstruct Blob values when
  read, and remain compatible with existing locally stored Blob entries.
- Button color interpolation briefly failed rendered contrast checks. Foreground
  and background now change together while shadow transitions remain.
- Delayed sign-out responses could redirect a new login or erase a newer
  account's local saves. Global `Clear-Site-Data` was replaced by serialized,
  account-scoped cleanup that rechecks the outbox transactionally; newly queued
  work survives for its original owner. HTTP session revocation and no-store
  responses remain enforced.
- Cached offline boot now distinguishes a real transport failure from a live
  authorization refusal even when the browser still reports being online.
  Structurally valid display snapshots remain available across long outages;
  online identity validation still precedes private rendering.
- The dependency-cycle gate found a lazy recent-work notification back edge;
  notification state now has an independent shared module. Generated temporary
  repo mirrors are excluded from lint and forbidden by publication checks.
- Earlier coverage exclusions incorrectly assumed browser code could not be
  instrumented. Actual V8 counters disproved that; canvas, cloud, PDF, locale
  and main-thread video modules are now included under unchanged coverage floors.
- Delayed URL-import bodies and cancelled dialogs could still deliver a file.
  Owner checks cover body completion and editor adoption; cancelled requests
  cannot populate a reopened dialog.
- Private photo/logo/shared-file HTTP responses now use **private, no-store**.
  Public analytics allowances inherited from the old host were removed.
- Fractional QR modules created seams that prevented an actual scan. Four-module
  quiet zones and integer-aligned module edges now pass independent decoding.
- Unsupported font weights persisted after a family change; selection now
  chooses a shipped weight atomically. Narrow editor/designer tabs now wrap
  instead of clipping labels.
- Dropbox PKCE now validates state, cancels on account change and times out.
  App-folder saves avoid an unnecessary nested folder. OneDrive creates its
  destination explicitly and uses conflict-safe uploads instead of silently
  overwriting same-named files.
- Manual themes now change semantic surfaces as well as component variants.
  Unavailable localStorage no longer prevents the system theme from applying.
- The invalid wildcard SharePoint CSP origin was removed; the valid existing
  subdomain source covers the required hosts.
- Pinned sharp **0.35.4** and the legacy esbuild-kit loader's esbuild **0.25.12**
  to remove the observed audit advisories, preserving release-age checks.
  Sharp raster tooling and jsQR decoder tests are direct development dependencies.
  Semgrep's launcher now resolves Windows Python user installs outside PATH.

## [1.10.0] - 2026-09-08

M18 (localisation): the whole interface is available in twelve languages,
including one right-to-left script, and follows the user's preference.

### Added

- **Twelve languages**: English, Spanish, German, French, Italian, Brazilian
  Portuguese, Dutch, Japanese, Korean, Simplified Chinese, Russian, and Arabic
  (right-to-left). A language picker in the header and on the signed-out pages
  applies a choice immediately, remembers it in the browser, and â€” when signed
  in â€” saves it to the account (a new `user.locale` column via a validated
  `PATCH /api/me`) so it follows the member across devices. Before a choice is
  made the app picks from the saved preference, then the browser's languages,
  then English; `<html lang>`/`dir` follow the locale.
- Every user-visible string now comes from the i18next catalogues under
  `src/client/locales/` (English is the typed source of truth; the eleven
  translations were produced and self-checked against a product-term glossary,
  with the plural forms each locale's `Intl.PluralRules` requires). Catalogues
  are code-split and loaded on demand.
- Right-to-left support: the client layout mirrors under `dir="rtl"` (Arabic). A
  one-off codemod (`scripts/logical-utilities.mjs`) rewrote physical Tailwind
  utilities to logical ones across the client (`ml`/`mr`â†’`ms`/`me`,
  `pl`/`pr`â†’`ps`/`pe`, `left`/`right`â†’`start`/`end`, `text-left`/`text-right`â†’
  `text-start`/`text-end`, `border-l`/`border-r`â†’`border-s`/`border-e`); a new
  ESLint rule (`watermark-rtl/no-physical-utilities`) keeps them from creeping
  back; and direction-implying icons (undo/redo, the folder and breadcrumb
  chevrons) flip with `rtl:-scale-x-100`. The editor overlays and the centred
  modals keep physical geometry on purpose (marked `physical: geometry`; see
  PLAN Â§9), since pointer/keyboard coordinates and `translate` are not mirrored
  by `dir`.

### Gates

- New: the `no-literal-string` ESLint gate (a hard-coded string in a component
  fails lint), a catalogue completeness test (every locale has English's keys,
  no empty values, placeholder and plural parity), and `i18n:check` (no dead or
  missing keys) â€” all part of `npm run quality`.

### Notes

- Date, number and file-size formatting still follow the browser default rather
  than the active locale, and error-message and email text stay English â€” a
  localisation follow-up (PLAN Â§4).

## [1.9.0] - 2026-09-07

M17 (video and PDF): the same presets, placement and contrast now go onto video
and onto every page of a PDF, both in the browser, from two new tools.

### Added

- **Video** tool (`/app/video`): drop one MP4, WebM or MOV (up to 2 GB, 600 s,
  3840 px) and watermark every frame with the chosen layers, keeping the audio.
  Runs entirely in a dedicated Web Worker with WebCodecs and `mediabunny`; picks
  the best codec the browser can encode and shows the output up front ("Saves as
  MP4 (H.264)"). Quality is a bitrate ladder (Low/Standard/High) and the output
  fits Original, 1080p or 720p. Audio is copied when it fits the container, else
  re-encoded at 128 kbit/s. Progress shows a frame count and ETA, with Cancel.
  Over-limit files are refused before any frame is decoded. Nothing is uploaded;
  the gallery does not store videos. Browsers without a WebCodecs `VideoEncoder`
  see an unsupported message.
- **Documents** tool (`/app/documents`): watermark every page of up to 50 PDFs
  (â‰¤ 50 MB, â‰¤ 200 pages each) with `pdf-lib`. The layers are rasterised once per
  distinct page size at 150 dpi and drawn on every page; smart placement falls
  back to a bottom-right anchor on the blank page. Output is
  `<name>-watermarked.pdf` (a ZIP for several), the Info dictionary kept with
  `Producer` set to "Watermark Pro". Encrypted PDFs are refused. Runs in the
  browser; nothing is uploaded.

### Changed

- The bulk and documents tools share one preset checklist (`PresetChecklist` +
  `selectedSpecs`).
- `mediabunny` (video) and `pdf-lib` (documents) each load in their own route
  chunk, so no other page carries them.

## [1.8.2] - 2026-09-07

M16 (cloud read **and** write): save watermarked photos straight back to Google
Drive, Dropbox, and OneDrive, and make the whole cloud feature work for every
user (not just the owner). This completes "read and write to cloud storage".

### Added

- **Save to cloud** from the editor (the export panel gains a "Save to Google
  Drive / Dropbox / OneDrive" button next to Download) and from the bulk tool
  (a "Save to <provider>" button after a batch finishes). Each writes the
  watermarked photos into a "Watermark Pro" folder in the user's account,
  created if missing. Google uses the same `drive.file` sign-in as the picker;
  Dropbox signs in with a browser PKCE flow; OneDrive uses Microsoft Graph.

### Changed

- The Google OAuth app is **published to production**, so any Google account can
  use Drive import and save (no verification â€” `drive.file` is non-sensitive).
- The OneDrive app was **re-registered on the correct Microsoft account** and now
  requests `Files.ReadWrite` (read for the picker, write for save).
- Dropbox gained `files.content.write` and a PKCE redirect for the save flow.
- CSP `connect-src` gains the write endpoints (`api.dropboxapi.com`,
  `content.dropboxapi.com`, and the OneDrive upload hosts). See `public/_headers`.

### Fixed

- The `adjustPixels` 12-megapixel timing guard flaked on a saturated CI runner
  (6220 ms against a 6000 ms ceiling; real cost is ~250â€“450 ms). Its headroom is
  raised to ~48x the real cost so a genuine large regression still trips it
  without flaking under gate contention. See PLAN.md Â§9.
- The accept-invitation end-to-end navigations wait for the navigation to commit
  rather than the full `load` event, which WebKit (iPhone/iPad) aborts while the
  router resolves the route on the client â€” Playwright reported that abort as
  "Frame load interrupted". The rendered-page assertions are unchanged. See
  PLAN.md Â§9.
- The D1 rate-limit test no longer pins the throttle to the exact `(max + 1)`th
  attempt. Cloudflare's Rate Limiting binding is approximate, so the test asserts
  the 429 engages within a small margin while still proving every pre-throttle
  attempt is a 401 (never a success). See PLAN.md Â§9.

## [1.8.1] - 2026-09-07

M16 (cloud pickers): import photos straight from Google Drive, Dropbox, and
OneDrive â€” the follow-up the 1.8.0 notes held for vendor app registration. The
three OAuth applications are now registered in the owner's accounts, and each
button appears only where its keys are configured.

### Added

- **Import from Google Drive**: opens the Google Picker after a one-tap Google
  sign-in for the narrow, per-file `drive.file` scope; chosen images download
  through the Drive API and drop into the editor or bulk tool.
- **Import from Dropbox**: opens the Dropbox Chooser; selected images are
  fetched from their temporary direct links.
- **Import from OneDrive**: sign in with Microsoft, then browse your OneDrive
  in a small in-app dialog (folders navigate with a breadcrumb, images
  multi-select) and add the ones you pick. Uses Microsoft Graph with a
  `Files.Read` token; the MSAL sign-in library is bundled, not loaded from a CDN.
- The cloud buttons show up in both the editor (loads the first photo) and the
  bulk tool (loads all selected), next to "Take photo" and "From a link", and
  only for the providers this deployment has configured.

### Changed

- The public config (`GET /api/config`) now also carries the cloud-import
  picker identifiers (all public, non-secret client keys); the browser uses them
  to decide which import buttons to show.
- Content-Security-Policy gains the picker vendor origins (Google, Dropbox,
  Microsoft) for their SDKs and downloads, and `Cross-Origin-Opener-Policy` is
  relaxed to `same-origin-allow-popups` so the pickers' sign-in popups can hand
  their result back. See `public/_headers` and PLAN.md Â§9.

### Notes

- The Google app is in testing mode, so its Picker is available to the owner and
  designated test users; general availability needs publishing the app (no
  Google review is required because `drive.file` is a non-sensitive scope).

## [1.8.0] - 2026-09-07

M16 (autonomous phase): more ways to get a photo into the app. The cloud
pickers (Google Drive, OneDrive, Dropbox) are held for a follow-up because they
need vendor app registrations in the owner's accounts.

### Added

- **Import from a URL**: paste a link in the editor or bulk tool and the Worker
  fetches the image on your behalf, under an SSRF policy â€” https only, no
  credentials in the link, no IP-literal or internal hosts, every redirect hop
  re-checked, a size cap enforced by both the declared length and the streamed
  bytes, the type sniffed from the bytes, a 15 s timeout and a dedicated
  per-address rate limit. Gated by the upload permission and audited by host.
- **Camera capture** on phones: a "Take photo" button (shown only on
  coarse-pointer devices) opens the OS camera through the file input's
  `capture` attribute â€” no `getUserMedia`, no camera permission prompt.
- **Web Share Target** (Android): share photos from any app into Watermark Pro;
  a single-purpose service worker (scoped to `/share-target`) stashes them and
  the bulk tool picks them up.
- **Desktop file handling** (installed PWA): open image files with the app; one
  goes to the editor, several to the bulk tool.
- **/privacy** and **/terms** pages, generated honestly from the project's
  data-handling facts, linked from the landing footer.

### Notes

- The SSRF policy (`src/worker/url-policy.ts`) and the import route are covered
  by Node tests against a mocked upstream plus a workerd test of the real
  rate-limit binding; four red drills guard the policy, the redirect re-check,
  the streamed size cap and the byte sniff.
- **Deferred to a follow-up (needs the owner):** the Google Drive, OneDrive and
  Dropbox pickers require registering an application in each vendor's account.
  Those credentials, the vendor SDK loads and the picker CSP origins are not in
  this release.

## [1.7.0] - 2026-09-07

M15: preset files, logo tools and an invisible mark.

### Added

- **Preset files**: export any or all presets to a portable `.wmp.json` bundle
  (logos embedded) and import them back, with a name-collision check that
  renames rather than overwrites. Round-trips through the same Zod schema the
  app validates presets with.
- **Logo prepare tools**: when a logo is chosen, a "Prepare" step can remove a
  flat background (corner-seeded flood with an adjustable tolerance and a
  one-pixel feather) and trim transparent margins, then uploads a clean PNG.
- **Invisible mark**: the editor and the bulk tool can hide a short message in
  the pixels of a PNG export (LSB steganography along a seeded walk, protected
  by a CRC). It is PNG-only â€” a lossy re-encode is refused â€” and defaults to the
  workspace name. A new **/app/verify** page and a gallery "Check a photo"
  entry read the message back (or report that a photo carries no mark).

### Notes

- The steganography, background-removal, preset-file and read-back logic are
  pure modules unit-tested in jsdom; the canvas decode/encode wrappers
  (`read-invisible.ts`, the logo-prepare panel) are browser-only and covered by
  their callers, excluded from coverage like `engine/render.ts` (PLAN.md Â§9).
- New red drills: an invisible mark written into a lossy JPEG, a corrupted
  payload read as valid, a preset spec imported without validation, and a
  background removal that ignores its tolerance.

## [1.6.1] - 2026-09-07

M14 (completion): the two carried-forward bulk features now ship.

### Added

- **Per-photo override**: an "Adjust" button on any bulk row opens that photo
  in the full editor (embedded, without its own export step). "Apply to this
  photo" re-runs just that job with the override; "Apply to all photos"
  reuses the same edits across the batch; "Remove override" restores the batch
  settings. A row with an override wears a "Custom" badge.
- **Watch a folder**: pick an input and an output folder (File System Access
  API, desktop only) and new photos dropped into the input are watermarked
  with the ticked presets and written to the output while the page stays open.
  Absent the API (e.g. mobile) the panel does not render.

### Notes

- The override decision (which marks, transform and output size a job uses) is
  factored into pure helpers (`marksForJob`, `transformForJob`,
  `outputSizeForJob`) unit-tested in jsdom; the watch scanner (`scanDirectory`,
  `diffScans`, `writeOutput`) is tested against in-memory fake handles, and the
  `WatchFolder` component is driven in jsdom with a stubbed directory picker.
- New red drills cover both features: batch presets drawn despite an override,
  an adjust that skips its re-run, and a watch that reprocesses seen files.
- The local dev/preview origin moved from `http://localhost:5173` to
  `http://localhost:5273` (the `APP_URL` same-origin guard, both npm scripts
  and the e2e preview move together) so it no longer collides with another
  local project that holds 5173. Production is unaffected.

## [1.6.0] - 2026-09-07

M14: bulk power â€” folders, output-name patterns, pause/resume, and a batch report.

### Added

- The bulk tool accepts **folders**: an "Add a folder" button (where the
  browser supports it) and folder drag-and-drop, with the tree preserved in
  the ZIP (each output keeps its source sub-folder). Non-image files are
  skipped and counted.
- An output **file-name pattern** with a live example and the tokens `{name}`,
  `{index}` (zero-padded to the batch's digit count), `{count}`, `{date}`,
  `{preset}`, `{width}` and `{height}`. Unsafe characters become hyphens and
  an empty result is refused. Duplicate names still get ` (2)` in the ZIP.
- **Pause and resume** a running batch: pausing lets the jobs already running
  finish and stops starting new ones.
- A **batch report** (CSV, "Download report") with one row per job â€” source,
  path, output, status, size, duration, error and presets â€” with proper CSV
  escaping.
- The photo list is capped at 60 rows with a "Show all" control, so a
  500-photo batch stays responsive.

### Changed

- The bulk job input is now typed (`file`, `relativePath`, `metadata`) and
  each photo's EXIF is read in a small concurrent pool when files are added.

### Notes

- **Carried forward** (recorded in PLAN.md M14): the per-photo **override**
  (opening one photo of a batch in the embedded editor) and the Chromium
  **watch-folder** mode. The queue's `rerun` and per-job re-processing are
  built and tested, ready for the override UI; the folder scanner, name
  patterns, pause and report ship now. The watch folder is a bonus no
  competitor offers, so it is not a parity gap.
- Per-milestone certification runs `npm run quality`, semgrep and the red
  drill; e2e, Lighthouse and screenshots are deferred to M19.

## [1.5.0] - 2026-09-07

M13: photo metadata â€” EXIF tokens, a keep/strip export policy, and preserved DPI.

### Added

- Text marks can print camera metadata through new tokens: `{taken}`,
  `{camera}`, `{lens}`, `{iso}`, `{aperture}`, `{shutter}`, `{focal}`,
  `{location}` (GPS), plus `{index}`, `{count}`, `{width}` and `{height}`.
  `{date}` and `{time}` now prefer the capture date when the photo has one.
  An "Insert detail" menu in the designer inserts a token at the caret. When a
  token has no value it is removed and any separator it left behind is tidied
  (`{camera} Â· {lens}` with no lens becomes `Canon EOS R6`).
- An export **Metadata** policy in the editor's Export tab and the bulk output
  settings: **Strip** (default â€” no camera data, no location), **Keep except
  location** (camera, lens and capture time stay; GPS removed) and **Keep
  everything**. WebP is always stripped (its keep modes are disabled with a
  note). In both keep modes the Orientation tag is reset to 1 (the pixels are
  already upright) and the pixel-dimension tags are rewritten to the output
  size; GPS is emptied for keep-except-location.
- Print density (DPI) is preserved on JPEG (JFIF APP0) and PNG (`pHYs`)
  regardless of policy â€” it is not personal.
- Metadata is read in the browser with `exifr` (never uploaded); the raw
  Exif/XMP/density bytes are written back by our own byte code
  (`src/client/engine/metadata/`). Untrusted input never throws: a fuzz test
  runs 400 random mutations of a fixture through the scanners.

### Security

- The default export policy stays **strip**. Keep modes are an explicit
  per-export choice, GPS is named in the "keep everything" option, and
  `{location}` is opt-in by typing the token. GPS removal in
  keep-except-location is proven by test and by a red drill.

### Notes

- `exifr` 7.1.3 added (MIT, no dependencies). Icon search, the editor Shuffle
  button and the "Any character" input from M12 remain carried forward.
- Per-milestone certification runs `npm run quality`, semgrep and the red
  drill; e2e, Lighthouse and screenshots are deferred to M19.

## [1.4.0] - 2026-09-07

M12: richer marks â€” text effects, shapes, frames and random placement.

### Added

- Text marks gain a Text tab with **letter spacing** (âˆ’10% to +100% of the
  font size), a **curve** slider (âˆ’100% to +100%) that bends the line into an
  arc, and four **paint effects** â€” Solid, Outline, Emboss and Engrave.
  Spacing is measured per grapheme cluster (`Intl.Segmenter`), so emoji and
  combining marks space correctly.
- A new **Shape** mark kind: rectangle, rounded rectangle, ellipse or line,
  with an aspect/length slider, an optional fill (colour and opacity) and a
  stroke (width and an optional custom colour; otherwise the auto-contrast
  ink).
- A **Frame** control in the editor's Adjust tab and the bulk tool's Photo
  adjustments: a solid border of a chosen width (up to 10% of the shorter
  side) and colour is drawn around the photo, and every mark's placement is
  offset by the border so anchors stay correct.
- A **Random** placement mode: each photo gets a per-file pseudo-random anchor
  and jitter, seeded from the file's name, size and modified time
  (`src/client/engine/random.ts`), so a batch and its preview reproduce the
  same layout.
- An **Emoji** group in the symbol picker (96 glyphs) drawn with the platform
  colour-emoji font; the ink only tints their outline and shadow.

### Changed

- `DEFAULT_TEXT_SPEC` and `DEFAULT_SHAPE_SPEC` are now typed as their narrowed
  spec members (`TextSpec`, `ShapeSpec`), removing defensive `kind ===` guards.
- `hashString` (placement seed) now hashes UTF-8 bytes (canonical FNV-1a),
  removing an unreachable branch.

### Notes

- Per-milestone certification for M12â€“M18 runs `npm run quality`, semgrep and
  the red-drill suite; e2e, Lighthouse and screenshots are deferred to M19.

## [1.3.0] - 2026-09-07

M11: photo adjustments and orientation.

### Added

- Orientation in the editor's Crop tab: rotate left and right in quarter
  turns, flip horizontally and vertically, and a straighten slider (âˆ’45Â° to
  +45Â°) that auto-crops the tilt to the largest rectangle of the original
  aspect, so an export never has empty corners.
- An Adjust tab with brightness, contrast, saturation, warmth, sepia and
  vignette sliders (each with a reset) and eight one-tap filters â€” Original,
  Mono, Sepia, Vivid, Warm, Cool, Fade and Noir â€” previewed as thumbnails of
  the current photo. A mark's auto contrast is computed from the adjusted
  pixels, so ink stays legible after a darkening filter.
- The bulk tool gains a "Photo adjustments" section: one rotation, flip and
  filter applied to every photo in the batch.
- Adjustments run as pure pixel maths in the engine (`src/client/engine/adjust.ts`):
  brightness and contrast fold into a lookup table, saturation, warmth and
  sepia into one colour matrix, and vignette is spatial. A 12-megapixel
  frame is adjusted well within a 250 ms budget (browser test logs the time).
- The engine's orientation geometry (`src/client/engine/orient.ts`) maps the
  oriented, straightened output frame back onto the source with a single
  affine, so crop, resize and adjustments compose in one draw.

### Documentation

- Specifications for milestones M11â€“M19 under `docs/plans/` (photo
  adjustments, mark engine extensions, metadata, bulk power, preset files
  and logo tools, import surfaces, video and PDF, localisation,
  performance), with an agent runbook, and their entries and open questions
  in `PLAN.md`.

## [1.2.0] - 2026-09-06

M10: parity with the market. Everything `docs/competitor-research.md` found
missing against eZy Watermark and its peers, except pricing: the product
stays free.

### Added

- Ink colour: a third contrast mode beside Auto and Light/Dark takes any
  `#rrggbb` colour from a native colour input; the outline, shadow and box
  take the tone opposite to the ink's own luminance so readability rules
  still hold.
- Multi-line text marks (up to four lines) and an optional box behind text
  and symbol marks ("Box behind the mark", with its own opacity). Placement
  measures the whole block.
- Several marks per photo: the editor holds up to eight layers, each a
  preset with its own placement and style; the list under the preset picker
  chooses the layer the handles and panels edit, later layers paint over
  earlier ones, and export, save, share and undo cover all of them. The
  engine takes an ordered list of marks and reports placement and contrast
  for each. Bulk applies several presets in the order ticked.
- Snap to grid while dragging: the mark's centre snaps to the margin lines,
  the thirds and the centre within 8 px, guides are drawn while snapped, and
  Alt (Option) frees the drag.
- Share sheet: the editor's export panel and every finished bulk file offer
  Share where the browser can share files (`navigator.canShare`), so an
  iPhone gets "Save Image" and the social apps; download stays.
- Drawn signature: a pad in the designer's logo section (four pen widths,
  undo, clear) that saves the strokes as a transparent PNG logo at 1024 px
  through the existing asset route and selects it for the preset.
- Date, time and file-name stamps: text marks accept `{date}`, `{time}` and
  `{filename}`, resolved per photo from the file's last-modified time and
  name in the designer preview, the editor and bulk.
- QR-code marks: a fourth mark kind, up to 512 characters, drawn from the
  module matrix of `qrcode-generator` 2.0.4 (MIT, no dependencies) as dark
  modules on a light field with a quiet zone, whatever the background.
- Metadata policy: exports are re-encoded from pixels and carry no EXIF (no
  GPS, camera or capture time); the orientation tag is applied to the
  pixels first. A browser test feeds a JPEG with a hand-built Exif segment
  through the bulk processor and checks the output. Documented in README,
  SECURITY.md and the threat model.
- Ten red drills for the new behaviour (layers, colour, line breaks, box,
  QR field, tokens, snap, share capability, signature padding, bulk preset
  order), each seen red before the full drill.

### Changed

- The editor's preset select reads "Add another preset" once a layer is
  present; "Revert" restores the active layer's preset.
- The designer's Text field is a textarea; extra line breaks beyond the
  fourth are folded into the last line.
- `PLATFORM_ADMIN_ROLE` moved to `src/shared/constants.ts`, where both the
  Worker and the client read it.
- Pre-commit: lint-staged runs with `--max-arg-length=4000`; its Windows
  default overflowed cmd.exe on a milestone-sized commit. Generated drill
  reports are excluded from Prettier, and Vitest's failed-test screenshots
  from git.
- CI runs Playwright with two workers (the hosted runner has two cores; four
  browsers on it timed out) and uploads `test-results/` (traces, screenshots
  and page snapshots) when the end-to-end job fails; the GitHub reporter
  writes no HTML report, so the old upload never had anything to upload.

### Fixed

- The library page (and the dashboard, landing and placement grids) could
  grow wider than a phone: an implicit `auto` grid column takes a card's
  min-content width, and a long preset description pushed the page 86 px
  past a Pixel 7, putting the tab bar off-screen. Every responsive grid now
  has an explicit single base column, and the end-to-end suite asserts on
  every page that nothing scrolls sideways.
- The editor and designer requested their first-paint image (the sample
  scene) only after the session and organization fetches; routes now declare
  it and boot preloads it for the matched URL. Mobile Lighthouse: editor 81
  to 85, designer 83 to 86, both within the budget.
- The bulk page test ticked one preset, so a batch that dropped every preset
  but the first would have passed it; found by the red drill, the test now
  ticks two in reverse order and checks the order the runtime receives.
- The bulk end-to-end fixture's two-line stamp had lost its line break to
  the shell that wrote it.
- Red drill runner: strips terminal colour codes before matching a runner's
  failure line (tsc colours its output even with `FORCE_COLOR=0`, which hid
  its "error TS" line), stamps reports with the local date instead of UTC,
  and the main-thread engine drill follows the shared bitmap release helper.

## [1.1.0] - 2026-09-06

M9: mobile and Safari certification, red drill.

### Added

- Phone layout for the signed-in app: a compact top bar (menu, brand, theme,
  account), a bottom tab bar with Library, Editor, Bulk and Gallery, and a
  "Menu" sheet with the organization switcher and every other destination.
  Safe-area insets on the header, tab bar and sheet; `scroll-padding` keeps
  focused fields and tapped tabs clear of both bars; `viewport-fit=cover`,
  theme-colour metas that follow the applied theme, an apple-touch-icon and
  a web manifest for "Add to Home Screen".
- Editor touch gestures: two fingers on the mark pinch to resize, twist to
  rotate and slide to move; mark and crop handles keep a 44 px hit area on
  coarse pointers. Synthetic multi-pointer tests cover the gesture.
- Main-thread rendering path: the engine draws through a `CanvasBackend`
  (`OffscreenCanvas` in the worker, `HTMLCanvasElement` on the page) and
  `LocalEngine` runs the same pipeline on the calling thread where workers
  cannot draw (Safari before 16.4, Playwright's Windows WebKit). Chosen by
  capability detection, loaded on demand, covered by browser tests.
- Playwright projects `iphone` (iPhone 14, WebKit), `ipad` (iPad Mini,
  WebKit) and `android` (Pixel 7, Chromium) beside `desktop-chrome`; every
  journey runs on all four with axe on every page. `navigateTo` and
  `expectNoNavLink` helpers drive whichever navigation the layout shows; a
  per-test client address fixture keeps the four projects out of one
  credential-limit bucket.
- `POST /api/dev/promote`: the console-provider-only platform-admin
  promotion the end-to-end suite and audit scripts use instead of
  `wrangler d1 execute --local`, which crashed Miniflare when four journeys
  ran it concurrently against the serving database. 404 in any other
  configuration; tested in Node and against real D1.
- The red drill: `npm run test:drill` applies every mutation in
  `scripts/red-drills.mjs` (RBAC, CSRF, rate limits, share tokens, uploads,
  configuration, cookies, placement, contrast, crop analysis, engine
  ownership, capability switch, undo, pinch, thumbnails, theme, shell, four
  gates, two end-to-end journeys), runs the test or gate that owns each,
  restores the file and fails on survivors. Its first run found three:
  viewers updating presets, JSON requests from a foreign origin, and the
  photo count quota had no failing test; all three now have one.
- `scripts/lighthouse.mjs <milestone> mobile`: Lighthouse's phone emulation
  with its own budgets (PLAN.md Â§5.5), audited through a brotli proxy
  (`scripts/lib/compressing-proxy.mjs`) because the preview serves
  uncompressed bytes and production does not; median of three runs per page.
- `scripts/screenshots.mjs <milestone> [desktop|phone|tablet|all]`: the
  visual record at 1440Ã—900, on an iPhone 14 and on an iPad Mini (WebKit).
- Dashboard tool cards; a sample-scene placeholder so the editor and
  designer paint the photo with the page instead of a spinner; a
  metric-matched fallback face for Inter so the font swap moves nothing.
- `docs/competitor-research.md`: feature matrix for eZy Watermark,
  Watermarkly, Visual Watermark, iWatermark+, uMark and three Android apps,
  the input to the M10 parity plan.

### Changed

- CSP no longer sets `upgrade-insecure-requests`: HSTS and source lists of
  `'self'` and explicit https origins already forbid http subresources, and
  WebKit applies the directive to plain-http localhost, which made the app
  unrenderable in Safari-engine tests.
- Build: the UI primitives and every icon in use are one `ui` chunk instead
  of thirty 1 kB files; the authenticated layout stays in the entry chunk;
  matched route chunks download alongside the session check; the active
  organization is requested alongside the organization list.
- `PLATFORM_ADMIN_ROLE` lives in `src/shared/constants.ts` (it was defined
  twice); `OrganizationStore` gains a `UserStore` sibling.
- Landing page: no "early access" badge, honest security copy, wrapping
  header at phone widths.
- Playwright: 60 s test timeout, 10 s expect timeout, at most four workers.
  Vitest page tests: 20 s timeout and a 4 s Testing Library async budget,
  because the whole suite under coverage on a busy workstation timed out at
  five seconds while every test passed alone.

### Fixed

- Safari: the app rendered nothing against the local preview (see CSP
  above) and the engine threw `Can't find variable: OffscreenCanvas` where
  that constructor is missing.
- The phone header overflowed sideways with nine icon links; the audit and
  organization tables were scroll regions without keyboard access; the
  gallery lightbox squeezed its title to nothing beside four buttons; the
  library card's title link overflowed its heading on an iPad; the designer
  kept showing the previous mark's frame after switching to a logo mark
  without a logo.
- The dashboard still carried the M1 "what is next" roadmap copy.
- `env.ts` refused a half-configured Turnstile but nothing tested it; now
  `env.test.ts` does.

## [1.0.1] - 2026-09-06

### Changed

- Turnstile is enabled in production: the `watermark-pro` widget (managed
  mode) protects sign-up and password reset at `watermark.blowmoney.net`.
  Verified live: sign-up without a token answers 400, with a bad token 403,
  reset without a token 400, sign-in untouched.
- `main` is protected by a GitHub ruleset: the three CI checks must pass,
  no force pushes, no deletion; repository admins may bypass.
- Runbook: the enable/disable order for Turnstile and the short
  `invalid_configuration` window between `secret put` and the deploy.
- Tag-driven deploys are live: with `CLOUDFLARE_API_TOKEN` and
  `CLOUDFLARE_ACCOUNT_ID` in the repository secrets, the v1.0.1 Deploy
  workflow ran gates, migrations, deploy and the smoke check successfully.
- CSP allows Cloudflare's Web Analytics beacon (`static.cloudflareinsights.com`,
  `cloudflareinsights.com`), which the `blowmoney.net` zone injects into every
  HTML response and the policy had been blocking with a console error on
  every page. Documented as a zone-level choice in PLAN.md Â§9.

## [1.0.0] - 2026-09-06

Milestone M8: enterprise hardening and release. First stable release.

### Added

- Platform administration at `/app/admin` for users with the Better Auth
  `admin` role: search users by email, ban and unban with a mandatory reason
  (sessions revoked, sign-in refused), grant or remove the platform role,
  sign a user out everywhere, list every organization with member, photo and
  storage counts, and browse the global audit trail. Worker routes
  `GET /api/admin/organizations` and `GET /api/admin/audit` behind
  `requirePlatformAdmin`; Better Auth's admin plugin handles user management
  and every admin action is written to the audit log (`admin.user_banned`,
  `admin.user_unbanned`, `admin.role_set`, `admin.user_removed`,
  `admin.sessions_revoked`).
- Optional Cloudflare Turnstile on sign-up and password reset: when
  `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are set the forms render the
  widget, hold their submit until it produces a token, and the Worker verifies
  the `x-captcha-response` header with Cloudflare before Better Auth runs.
  `GET /api/config` publishes the site key; the CSP allows
  `https://challenges.cloudflare.com` for scripts and frames.
- Tag-driven production deploys: `.github/workflows/deploy.yml` runs the
  quality chain and the Playwright suite on a `v*` tag, then `npm run deploy`
  in the `production` GitHub environment. GitHub dependency review on pull
  requests fails on high-severity advisories and disallowed licences. Both
  workflows share a composite action for Node, gitleaks and `npm ci`.
- `docs/threat-model.md` (assets, trust boundaries, STRIDE mitigations with
  the tests that prove them, accepted residual risks) and `docs/runbook.md`
  (deploy, rollback, secrets and rotation, logs, D1 Time Travel, R2, first
  admin promotion, incident playbook, rate limits).
- End-to-end admin journey (`e2e/admin.spec.ts`) and Lighthouse and
  screenshot coverage of the admin console; the audit scripts promote their
  throwaway user through `wrangler d1 execute --local`, the same operation
  the runbook prescribes.

### Fixed

- The admin organization overview counted members through Better Auth's
  adapter, whose `findMany` stops at 100 rows, so tenants created after the
  hundredth member showed zero members. Counts now come from a grouped D1
  query (`OrganizationStore.listSummaries`), proven in workerd.
- The "not a platform administrator" refusal on `/app/admin` rendered
  without a page heading (axe `page-has-heading-one`); the heading now
  precedes the refusal.
- `src/client/routeTree.gen.ts` is committed (it was git-ignored), because
  ESLint and `tsc` run before the build in the quality chain and a fresh
  checkout had no route tree; CI verifies the committed copy matches the
  build's output.
- `npm run cf-typegen` now passes `--env-file .env.example`, so the
  committed Worker types no longer depend on the secrets in a developer's
  `.dev.vars`; the CI typegen check had failed on the first GitHub run for
  that reason.

## [0.8.0] - 2026-09-06

Milestone M7: sharing.

### Added

- Share links: publish selected gallery photos (or one photo from the
  lightbox) under a signed, expiring (1, 7, 30 days or never), revocable
  link. Table `share` (migration `0003_shares.sql`), routes under
  `/api/orgs/:orgId/shares` behind the `share` permission, and public routes
  under `/api/share/:token` that carry no session, are rate limited per
  address, serve only the photos in the link, and refuse expired, revoked
  and tampered tokens with one neutral 404.
- Share dialog with Copy link and Shareâ€¦ (the platform share sheet through
  the Web Share API, clipboard fallback); `/app/shares` to review, copy,
  share and revoke links; the public `/share/:token` album page with a
  lightbox, downloads and a "Share this link" button.
- Audit entries `share.created` and `share.revoked`.

### Fixed

- `npm run deploy` runs the migration step non-interactively and refuses to
  deploy while remote migrations are pending; previously a closed stdin could
  skip the migration and deploy the Worker ahead of its schema.

## [0.7.0] - 2026-09-06

Milestone M6: storage and gallery.

### Added

- Stored photos: D1 table `photo` (migration `0002_photos.sql`) and routes
  under `/api/orgs/:orgId/photos` for listing (newest first, cursor pages of
  60, preset filter, name search), usage, upload, file and thumbnail
  streaming, and bulk delete of up to 200 photos, all behind the `photo`
  permission and recorded in the audit log.
- Upload limits: 40 MB per photo, 1 MB per thumbnail, 10 000 photos and 2 GB
  per organization, PNG/JPEG/WebP by file signature.
- `/app/gallery`: storage usage bar, search, preset filter, thumbnail grid
  with "Load more", multi-select with confirmed bulk delete, and a lightbox
  with download and delete.
- "Save to gallery" in the editor and "Save n to gallery" after a bulk run;
  thumbnails are built in the browser.

### Changed

- Photos remember the preset's name after the preset is deleted.

## [0.6.0] - 2026-09-06

Milestone M5: bulk processing and export.

### Added

- `/app/bulk`: apply a library preset to up to 500 photos at once. Photos
  are decoded in the browser and rendered in parallel by a pool of engine
  workers sized to the machine; smart placement and auto contrast are
  computed for every photo separately.
- Progress bar with a live summary and throughput, per-file status, error
  message and download, Cancel (finished results are kept), Retry for
  failed or cancelled photos, and Clear.
- Output as PNG, JPEG or WebP with a quality slider and an optional
  fit-to-long-edge resize (1080, 2048 or 4096 px).
- "Download n as ZIP": a streaming, stored ZIP built with fflate.
- Bulk throughput measurement in `docs/benchmarks.md`.

### Changed

- Font, icon and logo resolution for a spec lives in `MarkResources`, shared
  by the designer preview, the editor and the bulk tool.

## [0.5.0] - 2026-09-06

Milestone M4: editor.

### Added

- `/app/editor`: watermark one photo with a library preset, then adjust the
  preset for that photo only (placement, contrast, opacity, size, rotation,
  margin, tiling) without touching the library. Drag the mark, scale it from
  the corner handle, rotate it from the top handle, or use the keyboard
  (arrows, Shift, `+`/`-`, `[`/`]`).
- Crop tool with free, original, 1:1, 4:3, 3:2, 16:9, 4:5 and 9:16 ratios,
  draggable frame and handles, thirds grid, and numeric fields.
- Resize tool with a proportion lock, 25/50/75 % and fit-to-1080/2048/4096
  shortcuts, and an 8192 px output ceiling.
- Export to PNG, JPEG or WebP with a quality slider; rendered at full
  resolution in the browser and downloaded, so photos never leave the device.
- Undo and redo for every step (Ctrl/Cmd+Z, Ctrl+Shift+Z, Ctrl+Y), with a
  drag counted as one step.
- Photos open from disk or by drag-and-drop; the sample scene is the default.
- "Open in editor" on every library card; "Editor" in the navigation.

### Changed

- The engine reports the mark's box and rotation with each result.
- `PreviewRenderer` accepts source-pixel crop and resize transforms, exposes
  the subject's size and scale, and exports at full size.

## [0.4.0] - 2026-09-06

Milestone M3: watermark library, fonts, and symbols.

### Added

- Preset and logo storage: D1 tables `watermark` and `asset` (migration
  `0001_library.sql`), an R2 bucket binding, and organization-scoped routes
  under `/api/orgs/:orgId/watermarks` and `/api/orgs/:orgId/assets`, all
  behind the `watermark` permission (viewers read; editors, admins and
  owners write) and recorded in the audit log.
- Logo uploads validated by file signature rather than the declared type,
  limited to 5 MB and 50 logos per organization, served privately through
  the Worker, and protected from deletion while a preset references them.
- Font catalogue of 51 open-licensed Fontsource families across sans,
  serif, display, script and monospace, loaded on demand per family and
  weight; a symbol catalogue of eight glyph groups and 70 lucide icons.
- The preset designer: text, symbol and logo marks; smart, corner or custom
  placement; automatic or manual contrast; opacity, size, rotation, margin
  and tiling; a live preview rendered by the engine worker on a bundled
  sample scene or a photo of the user's choosing; draft retention when
  switching mark types.
- Library page listing presets with their kind, placement and contrast, with
  create, edit and delete for editing roles and a read-only view for viewers.
- `scripts/lighthouse.mjs` and `scripts/screenshots.mjs` now cover the
  library and designer.

### Changed

- TypeScript `lib` raised to ES2025 (Iterator helpers) for all projects.
- `fetchJson` now surfaces the Worker's error code and a user-facing message
  on `ApiRequestError`; `sendNoContent` handles 204 responses.
- The members page shares the `canRole` helper with the library.

## [0.3.0] - 2026-09-06

Milestone M2: watermark engine.

### Added

- Serialisable watermark specification (`src/shared/watermark.ts`): text,
  symbol (Unicode glyph or bundled icon) and image marks; anchor, smart or
  custom placement; automatic or manual contrast; opacity, rotation, scale,
  margin and tiling.
- Client-side engine in `src/client/engine/`: luminance and Sobel analysis on
  a 256px map, smart placement scored on edge density, texture, centre and
  scene-contrast saliency plus photographer convention, auto contrast with
  an outline that strengthens on mid-tones, brick-pattern tiling, canvas
  rendering, PNG/JPEG/WebP encoding with MIME verification, and a typed Web
  Worker with transferred bitmaps and in-worker font loading.
- Vitest browser project (real Chromium) for rendering, encoding and worker
  tests, included in coverage; `npm run test:browser`.
- `docs/benchmarks.md` with the M2 throughput measurement.

### Added

- `production` wrangler environment (`APP_ENV=production`,
  `APP_URL=https://watermark.blowmoney.net`, `EMAIL_PROVIDER=cloudflare`,
  own routes and bindings) and `scripts/deploy.mjs`, which builds with
  `CLOUDFLARE_ENV=production`, applies remote D1 migrations and deploys.
- First production deployment on 2026-09-06: D1 database created, secret set,
  `https://watermark.blowmoney.net` serving with the expected headers.
- Cloudflare email delivery errors now carry Cloudflare's reason in the
  logged message, since Better Auth logs rather than fails on delivery errors.

### Changed

- The top-level wrangler configuration is renamed `watermark-pro-dev` so an
  accidental environment-less deploy cannot overwrite production.

- Email Sending enabled on `watermark.blowmoney.net` (records created under
  that subdomain only); sender changed to `no-reply@watermark.blowmoney.net`.
  Delivery verified against the live Worker.
- First organization ("Blow Money") and its owner and admin were provisioned
  directly in the production database on 2026-09-06, each with a verified
  email and no password; both received a password-setup link. The audit log
  records the bootstrap as `organization.provisioned`.

## [0.2.0] - 2026-09-06

Milestone M1: foundation. Accounts, organizations, roles, audit trail, and
the design system. No watermarking yet; that begins in M2.

### Added

- Better Auth 1.7 on Cloudflare D1 via Drizzle: email + password sign-up
  with mandatory email verification, sign-in, password reset, sessions in
  HttpOnly SameSite=Lax cookies (Secure on https origins).
- Organizations with owner, admin, editor and viewer roles declared once in
  `src/shared/permissions.ts` (Better Auth access control) and enforced by
  `requireSession` / `requirePermission` middleware on every custom route.
  Invitations by email, role changes, member removal, and organization
  update/delete through Better Auth's organization endpoints.
- Append-only `audit_log` table written from Better Auth hooks for sign-ups
  and every organization, invitation and membership change, with the actor's
  name snapshotted; `GET /api/orgs/:orgId/audit` for owners and admins.
- Rate limiting through two Workers Rate Limiting bindings (strict for
  credential endpoints, general for the rest), with Better Auth reporting an
  accurate `X-Retry-After`.
- Same-origin guard on every state-changing `/api` request, closing the gap
  left by form-only CSRF checks for JSON bodies.
- Transactional email behind a provider interface: Cloudflare Email Sending
  (`send_email` binding, `no-reply@watermark.blowmoney.net`) or a console provider for
  development and tests that also exposes `GET /api/dev/mailbox`. Configuration
  validation refuses the console provider in production.
- Fail-closed validation of every variable and binding (`APP_URL`,
  `BETTER_AUTH_SECRET`, `EMAIL_PROVIDER`, `EMAIL_FROM`, `DB`,
  `AUTH_RATE_LIMITER`, `API_RATE_LIMITER`, `SEND_EMAIL`).
- Client: landing page, sign-up, check-your-inbox, sign-in with redirect
  target, forgot/reset password, invitation acceptance, authenticated shell
  with sidebar navigation, organization switcher, account menu and theme
  toggle (system/light/dark, persisted), dashboard, members management, audit
  log viewer, organization creation with slug derivation.
- Design system on Tailwind CSS 4 tokens (brand and semantic colours, Inter
  Variable self-hosted) with Radix-based primitives: button, input, field,
  card, alert, badge, avatar, dropdown menu, select, spinner.
- Schema drift guard: a test compares the drizzle schema with the tables
  Better Auth derives from the runtime options.
- Node test harness running the real Hono app and real Better Auth on the
  in-memory adapter; Workers test project applying D1 migrations per file and
  exercising real D1 and rate-limit bindings; Playwright onboarding journey
  (sign-up â†’ verify â†’ organization â†’ invite â†’ accept â†’ viewer denied) with axe
  on every page; Lighthouse and screenshot audit scripts.
- npm scripts `db:generate`, `db:migrate:local`, `db:migrate:remote`,
  `audit:lighthouse`, `audit:screenshots`; `deploy` now applies remote
  migrations first.

### Changed

- Target Cloudflare plan is Workers Paid (owner upgraded on 2026-09-05), which
  lifts the CPU constraint on password hashing and includes Email Sending from
  `no-reply@watermark.blowmoney.net`. PLAN.md A5, A6, A13, Q7, Q8 updated.
- Production hostname is now the Custom Domain `watermark.blowmoney.net`
  (`routes` in `wrangler.jsonc`); the `workers.dev` subdomain is disabled.
  The owner supplied the domain after the 0.1.0 scaffold, which had assumed
  no custom domain.
- `npm run preview` serves on port 5173 so the preview origin matches
  `APP_URL`; Playwright never reuses an existing server.
- `/api/health` answers 500 `invalid_configuration` until every binding is
  present, so a partially configured deployment is visible immediately.

### Fixed

- Switching organizations from the shell did not refresh cached queries or
  the parent route context (caught by a shell test and the e2e journey).
- `eslint --fix` had stripped `as` assertions on `Response.json()` results
  because Cloudflare's types make `json<T>()` generic; tests now parse
  responses with Zod instead of asserting.
- Zod's JIT probe (`new Function`) was reported as a CSP violation on every
  page; Zod now runs in `jitless` mode from the first client import.

### Decisions recorded

- Node unit tests run Better Auth on the memory adapter; D1-only wiring
  (`src/worker/db/**`, `services.ts`) is excluded from coverage and verified
  by the Workers project instead, because the Workers pool cannot instrument.
- The Better Auth CLI (1.4.21) is older than Better Auth 1.7 and would have
  generated a schema without `account.issuer`; the drift test replaces it.
- `--config auto` for semgrep requires telemetry and is not used; explicit
  rulesets are.

## [0.1.0] - 2026-09-05

Milestone M0: scaffold and quality gates. No product features yet.

### Added

- Single Cloudflare Worker serving a React 19 + Vite 8 single-page application
  from Workers Static Assets and a Hono 4 JSON API under `/api`.
- `GET /api/health` returning the validated environment name.
- Runtime configuration validation (`src/worker/env.ts`) that fails closed with
  a JSON 500 and a logged reason when `APP_ENV` is missing or unknown.
- Hardened response headers on API responses (CSP `default-src 'none'`, HSTS,
  `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options`) and on
  static responses via `public/_headers`.
- CSRF origin check on state-changing requests (Hono `csrf` middleware).
- TanStack Router file-based routing with a root layout shell and a home route
  that loads the health check through a schema-validated API client.
- Tailwind CSS 4 design tokens (brand palette, semantic surface/ink/line
  tokens, light and dark schemes) in `src/client/styles/app.css`.
- Quality gates wired as npm scripts and proven to fail on deliberate defects:
  Prettier, ESLint 10 (type-checked, unicorn, import-x, react-hooks,
  react-refresh), `tsc -b` across three project references, stylelint, knip,
  dpdm, jscpd, gitleaks, `npm audit`, semgrep, Vitest with coverage
  thresholds, Playwright + axe end-to-end smoke, production build.
- Vitest projects: `unit-client` (jsdom), `unit-worker` (Node), `workers`
  (real workerd via `@cloudflare/vitest-pool-workers`).
- Husky pre-commit hook running gitleaks on the staged diff and lint-staged.
- GitHub Actions workflow with quality, e2e, and semgrep jobs; actions pinned to
  commit SHAs; semgrep image pinned by digest.
- `.npmrc` with `save-exact`, `engine-strict`, and `min-release-age=7`.
- Documentation: `README.md`, `PLAN.md`, `SECURITY.md`, `CHANGELOG.md`,
  agent instruction files (`AGENTS.md`, `CLAUDE.md`, Cursor rules, Copilot
  instructions).

### Fixed

- `onError` initially converted Hono's CSRF `HTTPException` (403) into a 500;
  caught by the CSRF unit test and corrected to pass `HTTPException`
  responses through.

### Decisions recorded

- TypeScript pinned to 6.0.3 because typescript-eslint's peer range excludes
  6.1+ and TypeScript 7 would silently disable type-aware linting.
- Vitest pinned to 4.1.11 because the Workers pool does not support Vitest 5.
- `compatibility_date` pinned to 2026-08-22, the newest date the Workers pool's
  bundled workerd accepts.
- knip runs without `--strict`: in knip 6 that flag implies `--production` and
  analysed only two files while a real unused dependency went unreported.
- `eslint-plugin-jsx-a11y` and `eslint-plugin-react` deferred (ESLint 9 only);
  axe in e2e and a Lighthouse accessibility budget compensate.
