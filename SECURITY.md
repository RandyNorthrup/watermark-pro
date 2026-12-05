# Security policy

This document describes vulnerability reporting and Lumafoil's application
security controls. The threat model and accepted residual risks live in
[docs/threat-model.md](docs/threat-model.md). Dated dependency-audit and CI
receipts that used to sit here are in
[docs/history/security-receipts-2026-10-to-2026-11.md](docs/history/security-receipts-2026-10-to-2026-11.md).

For reviewers: an OWASP ASVS 5.0 Level 2 self-assessment with evidence and
gaps for every Level 1 and 2 requirement is in
[docs/assurance/asvs-5.0-l2.md](docs/assurance/asvs-5.0-l2.md) (self-written,
not an audit; Lumafoil does not meet Level 2 today). Service objectives,
severity levels and incident handling are in
[docs/operations/slos.md](docs/operations/slos.md) and
[docs/operations/incident-response.md](docs/operations/incident-response.md).
Accessibility: [docs/assurance/accessibility-statement.md](docs/assurance/accessibility-statement.md)
and the self-written conformance report
[docs/assurance/acr-vpat-2.5.md](docs/assurance/acr-vpat-2.5.md).

## Reporting a vulnerability

Please do not open a public issue for security problems. Email
[support@lumafoil.com](mailto:support@lumafoil.com), or use
[GitHub's private vulnerability reporting](https://github.com/RandyNorthrup/watermark-pro/security/advisories/new).
Include
steps to reproduce, the affected version or commit, and impact. You will get
an acknowledgement within three business days.

## Supported versions

Only the `main` branch and the currently deployed build receive fixes. The latest
tag is `v1.10.0`, but production runs later, untagged source (`172128c`,
deployed 2026-09-13; see [STATUS.md](STATUS.md)).

## Dependency status — 2026-12-01

As of 2026-12-01 (PR #47 on `main`): `npm audit` reports 0 vulnerabilities, and
0 code-scanning and 0 Dependabot alerts are open. The full
`npm audit --audit-level=high` gate, including development dependencies, stays
the release requirement. These fixes are on `main`; production still runs the
2026-09-13 build until the next deploy.

Known low-severity item: a workspace owner can add an existing account without
sending email (`notify: false`), and the 204/409 answer reveals whether that
email is registered. The path has no per-owner budget yet. Planned fix: charge
silent additions against a per-owner rate limit.

## Controls in place

Every control below is on `main`. Production was last deployed on 2026-09-13
(source `172128c`, D1 at migration 0017). Controls marked **(on main, not yet
deployed)** arrived after that deploy and are not enforced at `lumafoil.com`
until the next deploy applies migrations 0018–0023 and the new Worker. Unmarked
controls were already in the deployed build.

- Workspace creation capacity **(on main, not yet deployed; PR #26, migration 0022)**: creation provenance is bound to the authenticated account, live
  private admission is checked and the shared creation allowance is fenced
  inside the D1 INSERT. Client metadata, workspace roles and paid plan names
  cannot authorize additional creation. Historical/private rosters remain
  intact, and provenance cannot be reassigned to free another account's slot.
  Paid creation requires a separate verified billing writer, which is not on
  `main`.

- Account-state protection **(on main, not yet deployed; merged with PR #21)**:
  generic administrative editing and account creation reject protected identity,
  admission, recovery and moderation fields. The existing profile, role and
  moderation flows retain their authority. Stored-state negative and
  normal-operation positive tests pass. See the
  [verification receipt](docs/verification/m19/private-membership-2026-10-02.md).

- Bulk CSV reports escape delimiters/quotes and prefix spreadsheet-like text
  values so imported file names, preset names and error strings are not emitted
  as formulas. This is an export safeguard, not a guarantee about later editing,
  re-saving or interpretation by every spreadsheet importer. See
  [OWASP CSV Injection](https://owasp.org/www-community/attacks/CSV_Injection).

- Response headers: CSP, HSTS, `Referrer-Policy`, `Permissions-Policy`,
  `X-Content-Type-Options`, `X-Frame-Options` on both API and static responses.
  The default referrer policy is `strict-origin`: request referrers contain only
  the origin, including same-origin requests from invitation/share pages. This
  removes bearer paths while retaining the origin used by provider key
  restrictions. Cloud authorization callback responses use the stricter `no-referrer` policy.
- Same-origin guard on every state-changing API request, plus Hono's CSRF
  check for form bodies and Better Auth's own origin checks.
- Invitation-only signup with mandatory verified email. Google and Microsoft
  identity sign-in are separate from cloud-file connections; existing accounts
  do not need another invitation. Additional sign-in methods require explicit
  authenticated linking. Passwords use a 12-to-128-character policy; reset tokens
  expire after one hour and revoke other server sessions. Sessions use HttpOnly,
  SameSite=Lax cookies, Secure on HTTPS. A session unused for 7 days ends; use
  renews it at most once a day, but never past 30 days after sign-in, when it
  ends however active it is (absolute lifetime, PLAN §4 Q26: Better Auth has no
  setting for it, so the Worker caps every renewal, skips the renewal once the
  cap is reached, and migration 0027 capped the sessions that already
  existed). Signed OAuth state cookies last ten
  minutes and are always checked. Provider access/refresh tokens are encrypted;
  identity tokens and provider avatars are not persisted.
- Site invitations and reusable referral links grant separate private accounts,
  never membership in the inviter's workspace. Admission rechecks that the
  inviter exists, has verified email and is not banned, including during OAuth
  callbacks. Banning through the application revokes outstanding admissions;
  unbanning does not revive those links. Deleting the inviter cascades their
  invitation/link rows. Workspace sharing requires an explicit owner grant for
  the selected workspace, including when its owner chooses to share a personal
  workspace. Site admission alone never grants access to the inviter's content.
- Exactly one anchored site Owner. Workspace owner/admin roles do not grant
  global site management. The Owner may appoint Admins; both roles can manage
  non-owner users. API and D1 guards refuse another Owner, anchor changes,
  owner removal/demotion/ban, impersonation, or administrative takeover of
  another user's email or password.
- Rate limiting through Workers Rate Limiting bindings: 10 requests per minute
  per address on credential endpoints, 120 on the rest of the auth API.
- Role-based access control enforced server-side on every custom route;
  non-members and insufficient roles both receive 403 without revealing
  whether the organization exists.
- Application audit records cover account, workspace, invitation, library,
  gallery and sharing changes. Workspace audit routes require an owner/admin
  role; the site Owner and Admins can review global moderation and audit records.
  Account/invitation totals are site-manager-only; recent-work history is per user.
- The audit trail is append-only in the database: D1 triggers (migration 0026)
  refuse every `UPDATE` and `DELETE` on `audit_log`, so neither a bug nor a
  compromised Worker can rewrite history; a legally required purge is a manual,
  recorded maintenance step (`docs/runbook.md`, "Audit log retention"). Rows
  are kept for the life of the service and survive workspace and account
  deletion, as the privacy notice states. Owners and admins can page through
  and export their workspace's trail as CSV or JSON; the export needs a recent
  sign-in, is itself audited, and neutralises spreadsheet formulas (cells
  starting with `=`, `+`, `-`, `@`, tab or CR get a leading apostrophe).
- Validated offline display snapshots have no arbitrary age cutoff. Online boot
  validates the live session before showing private workspace data. A real
  transport outage may admit only the prepared account and unchanged account
  generation; server 401/403, sign-out, malformed data, and future timestamps
  never authorize a cached fallback. Cached display state is not a credential.
- Private offline copies and queues are scoped by account and workspace. Account
  changes invalidate in-memory state; unsynchronized changes block sign-out and
  unsafe account switches. Replay requires a server-checked account binding.
  Successful sign-out clears local app data. A disconnected device can retain
  copies until it reconnects or its browser data is cleared.
  The earlier global `Clear-Site-Data` logout policy is superseded: a delayed
  old-account response must not erase a newer account's queued work. Cleanup is
  awaited and scoped to the departing account; public service-worker assets
  contain no private data and can remain cached.
- Installed-app file launches capture account ownership before asynchronous file
  reads. Explicit locks, account changes and newer launches invalidate old work;
  only trusted initial admission can preserve a new unowned launch. Editor and
  bulk intake consume only their matching target, and delayed editor metadata
  cannot replace another account's or a newer selection's photo.
- Real-stream API limits include Better Auth regardless of declared content
  type/length. Photo/logo quota admission is atomic in D1 and accounts for
  thumbnails and pending work. Metadata, audit and receipts commit together;
  durable cleanup and lease-specific object keys protect failure recovery.
  Database guards prevent dangling/foreign logo references and workspace
  deletion while saved content or storage cleanup remains.
- Auth and Worker diagnostics omit raw tokens, request bodies, state details,
  provider identity fields and database parameters. Better Call's raw fallback
  logger is bypassed in favor of the sanitized Worker error handler.
- Automatic browser reports send only a fixed error classification, code
  coordinates from the app's own compiled assets and a known route shape.
  Arbitrary messages, rejected objects, stack text, URL parameters, content IDs
  and full user-agent strings are not stored. The server normalizes direct
  submissions too; detailed local browser errors remain on the user's device.
- Release configuration disables persistent Cloudflare Worker logs and traces:
  a hosted probe showed that custom-log enrichment otherwise retains bearer
  request paths despite invocation-log disabling. Application diagnostics and
  audits remain separate. Private live-tail envelopes still contain request
  URLs and must not be published. See
  [the platform privacy evidence](docs/verification/m19/platform-observability-privacy.md).
- Fail-closed configuration validation; the console email provider is
  refused in production. Two test-only routes exist solely with that
  provider: the development mailbox (`GET /api/dev/mailbox`) and the
  initial singleton site-owner bootstrap used by isolated verification
  (`POST /api/dev/promote-site-owner`), which refuses a second owner. Both answer 404 in
  any other configuration, and a Node test proves it.
- Transport: HSTS (one year, subdomains included) and every CSP source list
  limited to `'self'` or an explicit `https:` origin, so an https page can
  load no http subresource. `upgrade-insecure-requests` is deliberately not
  set: it adds nothing on this origin and WebKit applies it to plain-http
  localhost, which made the app unrenderable in Safari-engine tests.
- HTML email bodies are built with a library escaper; no raw interpolation.
- Secrets scanning in the pre-commit hook and in CI, including full Git history,
  current source, index and release archives. The independent publication audit
  compares configured private values against original bytes and does not trust
  generic repository ignore files. One revoked historical Picker key has an
  exact immutable finding/digest exception; current and built copies receive no
  exception. The aggregate candidate cap charges only the existing exact
  original-path/byte/historical-treatment dedup identity; raw occurrence bytes
  remain reported. Every original path/private-value/file-size/LFS check and all
  history/archive bounds remain enforced before or alongside that sharing.
  See [the retirement record](docs/verification/m19/picker-key-rotation.md).
- Dependency vulnerability audit in CI at the `high` level.
- Static analysis with semgrep (`p/default`, `p/typescript`, `p/react`,
  `p/secrets`) locally and in CI.
- Exact dependency pinning, `min-release-age=7` in `.npmrc`, GitHub Actions
  pinned to commit SHAs, semgrep container pinned by digest.
- Fonts, stickers, styles and application code are self-hosted. Turnstile uses
  Cloudflare's challenge origin; explicitly invoked cloud connections also use
  the Google, Dropbox and Microsoft script, frame and API origins enumerated in
  `public/_headers`. Cloud OAuth callbacks and encrypted refresh credentials now
  stay on the Worker; obsolete browser token/redirect bridges and their SDK were
  removed. The native video viewer admits only same-origin and local blob media.
  PDF.js, its parsing worker and font/decoder assets are self-hosted; its image
  and color decoders use narrowly allowed WebAssembly compilation, without
  allowing general JavaScript eval. Earlier analytics CSP allowances were
  removed, and the hosted audit confirmed Cloudflare automatic Web Analytics
  injection is disabled on `lumafoil.com`.
- Logo uploads (M3): type decided by file signature, never by the declared
  MIME type or extension; size limited before the body is read; per-workspace
  plan quota (`src/shared/plans.ts`, migration 0020 on main); objects stored in
  R2 under workspace-scoped keys, never public,
  streamed only to signed-in members with `Cache-Control: private`; deletion
  refused while a preset references the file. Every preset and logo change is
  audited.
- Preview rendering happens in the browser's Web Worker; a chosen photo is
  never uploaded to preview a preset.
- Stored photos (M6): both the photo and its thumbnail are typed by file
  signature, size-limited before the body is read, and counted against the
  workspace's photo and byte plan quota; objects live under
  workspace-scoped R2 keys, are served only to signed-in members with
  `Cache-Control: private`, and every upload and deletion is audited.
- Share links (M7): tokens are `<id>.<expiry>.<HMAC-SHA-256>` signed with a
  key derived from the application secret and verified in constant time;
  expiry is enforced from the token and revocation from the database; the
  public routes carry no session, are rate limited per address, serve only
  the photos listed in the share, return one neutral 404 for expired,
  revoked, tampered and unknown tokens, and mark the album JSON `no-store`.
  Creating and revoking links needs the `share` permission and is audited.
- The editor (M4) and bulk tool (M5) keep photos and exports on the device:
  files are decoded in the browser, rendered in workers, zipped in memory,
  and downloaded through a same-origin object URL that is revoked
  immediately.
- Metadata policy (M10, extended M13): every export is re-encoded from pixels
  by the canvas, so no metadata is carried unless the user chooses to. The
  default is **strip** — no camera data and no location reaches the output,
  the share sheet or the gallery. Two explicit per-export keep modes exist:
  **keep except location** copies the source's Exif with the GPS IFD emptied
  and its pointer zeroed (and the orientation tag reset to 1, since the pixels
  are already upright), and **keep everything** copies the Exif and XMP as-is.
  WebP is always stripped. GPS is named in the "keep everything" label, and
  the `{location}` token is opt-in by typing it. Metadata is read and written
  in the browser; nothing is uploaded for it. GPS removal in keep-except-
  location is proven by a unit test (`exif-edit.test`), a browser test
  (`metadata.browser.test`) and a red drill; an untrusted-input fuzz test runs
  400 random mutations through the scanners without a throw.
- Sharing an export through the Web Share API (M10) hands the file to the
  operating system's share sheet; the browser only offers the button where
  `navigator.canShare({ files })` accepts the output type, and the app
  itself never sees where the file goes.
- QR-code marks (M10) are rendered from the content typed into the preset;
  the content is stored with the preset (limited to 512 characters) and
  rendered as pixels, never interpreted or fetched by the app.
- Video watermarking (M17) runs entirely in the browser: each file is demuxed,
  decoded, watermarked frame by frame and re-encoded with WebCodecs and
  `mediabunny` inside a dedicated Web Worker with no network or storage access,
  so no bytes leave the device. Size, duration and dimension limits
  (`MAX_VIDEO_BYTES`, `MAX_VIDEO_SECONDS`, `MAX_VIDEO_SIDE`) are enforced from
  the file's metadata before any frame is decoded, and the watermarked file is
  downloaded through a same-origin object URL; the gallery does not store videos.
  Multi-clip projects are Zod-validated, bounded to 32 source assets and 64 clips,
  two video/four audio tracks and ten minutes of timeline duration. Aggregate
  source bytes retain the 2 GiB cap. Native demuxing and decoding determine media
  kind and source bounds, regardless of claimed MIME or extension. Worker export
  rechecks source identities, dimensions, duration and decode support; audio is
  mixed in bounded chunks rather than loading complete source PCM. Edited audible
  tracks are refused when their target encoder is unavailable. Sources, project
  state and pending outputs retain account/workspace-generation guards and are
  disposed on a new project, identity change or unmount. Native audio decoding retains
  the stock SDK capability/queue/error/flush/close authority. A guarded downstream
  correction translates negative native input timestamps while its existing
  output handler restores presentation. Installation/build/native gates check
  exact original package/lock provenance and source hashes; unknown vendor source
  fails explicitly. The multitrack editor merged as `ff40994` **(on main, not
  yet deployed)**; device and release certification remain open
  (production-readiness §1 and §4).
- PDF watermarking (M17) runs entirely in the browser: `pdf-lib` parses the
  chosen documents' untrusted bytes in the page, while PDF.js supplies a
  dedicated local parsing/rendering worker. There is no upload unless the user
  explicitly chooses a cloud save. Encrypted documents are refused rather than
  processed, and each file is bounded before work begins by a size cap
  (`MAX_PDF_BYTES`), a page cap (`MAX_PDF_PAGES`, enforced in
  `watermark-pdf.ts`) and the shared 500-file Bulk cap; the marks are
  drawn from the same presets as photos and the watermarked file is downloaded
  through a same-origin object URL. `pdf-lib` is unmaintained (last release
  2021); its maintained fork `@cantoo/pdf-lib` is the migration target if a fix
  is ever needed (PLAN.md §3.1).

- Import from a URL (M16): the Worker fetches only public `https` domains
  (`src/worker/url-policy.ts`): no other scheme, no embedded credentials, no
  IPv4/IPv6 literals or their decimal/hex forms, no single-label or internal
  host names; every redirect hop is re-checked. The route needs the workspace
  `photo: upload` permission, is rate limited per client address
  (`IMPORT_RATE_LIMITER`), refuses bodies over `MAX_PHOTO_BYTES`, types the
  result by its bytes rather than the declared type, and audits only the target
  host name. Known limits (production-readiness §2): the body is buffered up to
  that cap rather than streamed, and the rate limit is per address, not per user.
- Web Share Target (M16, Android installed app): `public/share-target-sw.js`
  owns only the `/share-target` scope. A shared file is stored only for the
  account the app last admitted on this device, and only while the server still
  confirms that session; otherwise the worker answers 401 and stores nothing.
  Stored files are scoped to that account and handed to Bulk.
- Preset import (M15): `.wmp.json` files are size-capped
  (`MAX_PRESET_FILE_BYTES`) and validated with the shared `presetFileSchema`
  before anything is created; embedded logos go through the same audited,
  signature-checked asset routes as direct uploads.
- Watch folder (M14, Chromium desktop): reads and writes only the folders the
  user picks through the File System Access API, in the browser; nothing is
  uploaded.
- The invisible mark (M15) is **not a security control**. It is a short text
  message written into the blue-channel least-significant bits of a PNG export,
  with a CRC but no encryption or signature (`src/client/engine/invisible.ts`).
  A lossy re-encode destroys it, and anyone can strip or rewrite it. It does not
  prove ownership or resist removal.
- Human verification **(on main, not yet deployed; PR #20)**. The deployed
  build runs the earlier Turnstile integration, which was optional and enabled
  by setting both keys. On main, production
  requires both real Turnstile keys and an HTTPS origin. Cloudflare's dummy keys
  and incomplete/missing pairs fail configuration validation. Email signup, password sign-in and
  OAuth entry use the admission action; password recovery and verification-email
  resend use a separate action.
  Tokens and response bytes are bounded; Siteverify has a ten-second deadline,
  cannot redirect, sends no email, user ID or client IP, and Zod requires exact
  boolean success. Tokens must match the configured hostname and
  action; missing/malformed tokens are 400 and rejected tokens are 403. Provider
  failure refuses admission. Non-production isolated fixtures may omit both keys.
  Client controls wait for verified configuration and a solved challenge; every
  attempted submission removes its consumed token and remounts the widget.
  Every custom account/workspace API and privileged organization/admin plugin
  endpoint also refuses an existing session whose email is unverified or whose
  account remains banned. Bans, rate limits and workspace permission checks remain
  independent. Passing a challenge never establishes real-world identity or
  grants roles, paid entitlements, private invitation rights or another user's
  content. The recovery endpoint's actual Better Auth route and OAuth entry now
  use the strict credential limiter. A live Turnstile check against the current
  code remains open (production-readiness §4).
- Private membership **(on main, not yet deployed; PR #21, migration 0018)**:
  server-owned membership is
  independent of payment and workspace/site roles. Historical accounts retain
  their cohort and grants; new rows remain pending until server admission. A
  revoked-during-creation invitation cannot activate a pending account through
  later email verification. Public accounts have no private invitation rights;
  both API and D1 inviter eligibility enforce the cohort, verification and ban.
  Two new admissions are reserved atomically across targeted/reusable requests;
  accepted spend survives recipient deletion and token/link changes. The cutover
  retains at most two oldest live promises per inviter and revokes excess
  pending promises. Historical accepted invitations are excluded from new spend.
  Unused rotation/revocation releases reservations; independent rate limits
  continue to bound repeated mail/link operations. Public sign-up and billing
  entitlements are not on `main`.
- Workspace capacity **(on main, not yet deployed; PRs #24 and #25, migrations
  0020–0021)**: server plan records
  separate historical/private base grants from expiring, suspendable paid
  periods. Member-visible responses omit billing identifiers and admission
  state. Upload quota admission reads current authority inside the D1 write;
  commit rechecks it before metadata/audit/completion. Downgrade retains stored
  data, and outstanding cleanup continues to consume capacity. Metadata or
  client plan names cannot activate paid access. Seat limits (#25) and creation
  limits (#26) are enforced atomically in D1. Signed payment reconciliation
  exists only on the unmerged `codex/lumafoil-integration` branch; public
  sign-up stays closed.
- Recent credential proof **(on main, not yet deployed; PR #22, migration 0019)**:
  a server session field with `input: false` records successful password or
  validated identity sign-in. Nullable migration leaves old sessions unproved.
  Sensitive custom invitation/access/share/deletion/admin and reserved billing
  mutations, cloud credentials/connection changes and auth-plugin security
  mutations require proof from the preceding ten minutes. Missing, malformed,
  future or expired proof is refused. Verification, challenge success, payment,
  profile/session fields and renewal do not establish or extend it. Ordinary
  authorized reads/saves/editing remain available. Reauthentication never grants
  a role or membership; selected workspaces are rechecked before carryover. Both
  browser transports provide an account-bound prompt without automatic replay.
  Full-page sign-in follows the session-only editor lifecycle; the prompt tells
  users to save or export unfinished edits before leaving.
- Site administration (M8, role model revised by migration `0012`): one
  anchored Owner, Admins appointed by the Owner, and ordinary Users. Site-manager
  checks run server-side on the organization and audit listing routes and through
  Better Auth's admin plugin on user management. Bans (with a mandatory
  reason), unbans, role changes and forced sign-outs are written to the audit
  trail with the acting Owner or Admin as the actor. Banned users cannot sign in
  and lose their sessions. Impersonation is refused.
- Supply chain: dependencies and licences are checked by local quality and
  release gates. Pull requests automatically run canonical quality, Semgrep and
  all four Playwright/axe devices; main merges also run full UI release audits
  before automatic deployment. Dependabot version/security PRs require those
  same checks and are never automatically merged.
- Repository governance (2026-10-01): required PRs, strict current-branch quality
  and fail-closed E2E checks from GitHub Actions, resolved conversations, linear
  history, no ruleset bypass, and no main/version-tag deletion or force pushes.
  Zero independent reviews is explicit for the single-owner repository.
- Actions accept only the three reviewed full-SHA action pins; tokens default to
  read-only, PR approval by Actions is disabled, checkout credentials are not
  persisted, and external fork workflow runs require maintainer approval.
  Production accepts only main; source guards reject stale or non-main releases.
  Credentials are available only to the final deployment step, after all gates.
  The credential relocation receipt and live control verification are in
  [docs/verification/github-ci-2026-10-01.md](docs/verification/github-ci-2026-10-01.md).
- The threat model in [docs/threat-model.md](docs/threat-model.md) lists the
  assets, trust boundaries, mitigations and accepted residual risks; the
  operational playbook (rollback, secret rotation, Time Travel restores,
  bans, share revocation) is in [docs/runbook.md](docs/runbook.md), and how an
  incident is run and communicated is in
  [docs/operations/incident-response.md](docs/operations/incident-response.md).
- Health alert email **(on main, not yet deployed)**: three failed health
  checks in a row email the site owner's verified address through the
  existing sender; state is kept in R2 so a D1 outage can still be counted,
  and nothing is sent unless the state was saved, so it cannot repeat-send
  (`src/worker/health-alert.ts`; limits in
  [docs/operations/slos.md](docs/operations/slos.md#alerting)).

### Breached-password check (on main, not yet deployed)

In production, new passwords (sign-up, change, reset) are checked against the
Have I Been Pwned corpus using k-anonymity: the Worker sends only the first
five characters of the password's SHA-1 and compares the returned suffixes
itself. Breached passwords are refused; an unreachable service fails closed.

### Camera RAW parsing (on main, not yet deployed)

RAW files are untrusted binary input. They are parsed only inside a dedicated
Web Worker by FlashRaw compiled to WASM, so a malformed file can at worst fail
or exhaust that worker's memory; the page reports "couldn't be read" and the
worker is replaced. The RAW file itself is never uploaded: the worker hands
back a JPEG, and only that JPEG (with a compact Exif block built from parsed fields,
never the camera's maker notes) continues through the app. The decoder is
loaded from Lumafoil's own origin under the existing `wasm-unsafe-eval` CSP
allowance.

### HEIC parsing (on main, not yet deployed)

HEIC/HEIF photos are untrusted binary input too. Where the browser has its own
decoder (Safari) it reads them; elsewhere libheif and libde265 (LGPL-3.0,
compiled to WASM) parse them only inside a dedicated Web Worker, loaded from
Lumafoil's own origin under the same `wasm-unsafe-eval` allowance, so a
malformed file can at worst fail that worker. The HEIC file is never uploaded:
it becomes a JPEG on the device, carrying only a compact Exif block built from
parsed camera fields. License text and source pointers are in
`public/open-source.md`.

### Two-step sign-in (on main, not yet deployed)

People who sign in with a password can turn on two-step sign-in from Account
settings: an authenticator-app code (TOTP, RFC 6238) after the password, with
ten one-time backup codes. Turning it on, off, or replacing the backup codes
needs the password and a sign-in within the recent-authentication window; it
takes effect only once a code from the app confirms the setup. With it on, a
correct password ends in a short-lived challenge rather than a session, and
only a correct code or unused backup code completes the sign-in, which then
counts as fresh credential proof. Code checks use the strict rate limiter and
Better Auth's lockout (10 wrong codes lock the account's second step for 15
minutes; one sign-in challenge allows 5 tries). The authenticator secret and backup
codes are stored encrypted. "Don't ask again on this device" lasts 30 days and
is revocable server-side. Google and Microsoft sign-in rely on that provider's
own second step; a workspace can require two-step sign-in or a passkey (below).

### Passkeys (on main, not yet deployed)

Any signed-in account can add passkeys (WebAuthn credentials) from Account
settings and then sign in with one instead of a password. The server stores
only each credential's public key, signature counter and display metadata;
attestation is `none`, so it learns nothing about the authenticator's make.
Every registration and sign-in requires user verification (biometric or device
PIN), so a passkey counts as two factors and a passkey sign-in is full
credential proof. Adding or removing a passkey needs the account binding and a
recent sign-in; the passkey sign-in endpoints use the strict rate limiter.
Credential IDs are unique across accounts. The relying-party ID is the app's
own host name, so a passkey works only on that site.

### Workspace sign-in policy (not yet deployed)

A workspace owner or admin can turn on "Require two-step sign-in or a passkey"
on the workspace's access page (PLAN §4 Q28). The policy is bound to the
session, not the account: a session satisfies it only if it was signed in with
a passkey, or with the password and an authenticator or backup code. The
session-create hook records that in `session.strong_sign_in_at`, which the
browser cannot set. Password-only sessions, Google and Microsoft sign-ins
(their second step is the provider's and unseen), trusted-device sign-ins that
skip the code, and every session from before the release do not count, even
when the account has a passkey. While the policy is on, every request to that
workspace's API (`/api/orgs/:orgId/...`) from a member whose session does not
count is refused with 403 `strong_sign_in_required`, a translated message that
tells them to sign out and sign in again with their passkey or authenticator
code. A non-member gets the ordinary 403 `forbidden`, the same as for a
workspace that does not exist, so the policy reveals nothing. The check runs
in `requireSession`, the middleware every workspace route passes through.
Account and authentication routes (`/api/me`, `/api/auth`) and the app
shell's bootstrap carry no workspace and stay reachable; the member's other
workspaces are unaffected. Better Auth's own organization endpoints
(workspace name, member list, switching workspaces) also stay reachable for
the shell; the workspace's content, files, access management and audit log do
not. Changing the policy needs the owner or admin role, a sign-in within the
recent-authentication window, and, to turn it on, a session that itself
satisfies it (409 `strong_sign_in_setup_required` otherwise). The role check,
the session check, the change and its `workspace.sign_in_policy_updated` audit
entry are one atomic D1 batch. The setting is stored in its own server-owned
table, not in Better Auth's organization metadata, which workspace admins can
rewrite. It applies to personal workspaces as well, since their owners can
grant others access.

### Personal data export (on main, not yet deployed)

Account settings → Your data downloads everything Lumafoil keeps about the
account as one JSON file (`POST /api/me/export`): profile, sign-in methods,
passkey names, sessions (with IP address and browser), workspace memberships,
invitations, access links, connected cloud storage (provider and label only),
recent activity, preferences and the account's own audit history. It needs
the account binding and a recent sign-in, is never cached, and is itself
recorded in the audit log. Password hashes, session tokens, passkey public
keys, invitation token hashes and encrypted provider tokens are never
selected; tests check that none of them appear in the file.

### Account deletion (on main, not yet deployed)

People delete their own account from Account settings; site administrators
remove accounts with `/admin/remove-user`. Both go through one Better Auth
`user.delete.before` hook (`src/worker/auth/account-deletion.ts`):

- **Authority.** Self-deletion needs a sign-in within the recent-authentication
  window (`/delete-user` is a sensitive path), not an emailed link, so it works
  for accounts without a password. The client also asks for the account's email
  address, which grants nothing. Administrator removal keeps its existing
  checks (site-management role, recent proof, never the site owner).
- **Refused before anything changes:** the site owner; a personal workspace
  other people were given access to; being the only owner of a shared
  workspace that has other members, or the only member of one that still has
  content. Each refusal has its own code.
- **Quiesced while it runs.** A temporary ban with a marked reason stops new
  sessions, API requests (the session middleware refuses banned accounts),
  upload commits and personal-workspace creation. Any failure lifts only that
  marked ban; a moderator's ban placed meanwhile is never undone, and the
  final user-row delete requires the marked ban to still hold.
- **Nothing is deleted from storage directly.** One D1 batch queues every
  personal photo, thumbnail and logo key as an upload cleanup reservation and
  removes the records and sharing links; the existing 5-minute cleanup cron
  erases the R2 objects and then retires the workspace row. Keys outside the
  workspace's own prefix make the batch refuse.
- **Third-party tokens.** Every stored cloud connection is disconnected and
  revoked at the provider before the user row goes; a provider that cannot be
  reached does not block deletion and is recorded in the audit entry.
- **Kept on purpose:** audit rows (PLAN.md §4 Q3, no auto-delete), including
  an `account.deleted` entry with the account id and who deleted it but no
  email address; shared workspaces and content owned by others; copies
  already downloaded or shared. A copy of the account's data can be downloaded first (Personal data export, above).

### Better Auth surface

Endpoints that would return a sign-in provider's tokens to the browser
(`/get-access-token`, `/refresh-token`) are disabled, and Google and Microsoft
sign-in accept only the redirect flow (`disableIdTokenSignIn`). Names people
choose are stripped of control, line-break and bidirectional-override
characters and length-limited before they are placed in an email.

### Cryptography inventory

Lumafoil's own code creates no public-key signatures or key exchanges (no RSA,
ECDSA, EdDSA or JWT signing); its own keys are all symmetric. The one
public-key operation is verifying a passkey's signature against the public key
stored when it was added.

| Use                                     | Key / secret (`wrangler secret`)                                                                                                                                         | Algorithm & KDF                                                               | Allowed scope                                                                    |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Session and signed cookies              | `BETTER_AUTH_SECRET` (or active entry in `BETTER_AUTH_SECRETS`)                                                                                                          | HMAC-SHA-256 (Better Auth)                                                    | Authentication cookies and signed auth flows only                                |
| Password storage                        | Per-password random salt (no server pepper)                                                                                                                              | scrypt (`N=16384, r=16, p=1`, Better Auth)                                    | Account password hashes in D1                                                    |
| Breached-password lookup                | None                                                                                                                                                                     | SHA-1 5-char prefix, k-anonymity only (not a security control)                | Checking new passwords against Have I Been Pwned in production                   |
| Two-step secrets and backup codes       | `BETTER_AUTH_SECRETS` (versioned envelope) / `BETTER_AUTH_SECRET` legacy                                                                                                 | XChaCha20-Poly1305 with versioned key derivation (Better Auth)                | Encrypting TOTP secrets and backup codes at rest in D1                           |
| Sign-in OAuth provider tokens & state   | `BETTER_AUTH_SECRETS` / `BETTER_AUTH_SECRET`                                                                                                                             | XChaCha20-Poly1305 with HKDF purpose keys; HMAC-SHA-256 signed state cookies  | Better Auth `encryptOAuthTokens` and OAuth state cookies                         |
| Two-step codes                          | Per-user encrypted TOTP seed                                                                                                                                             | HMAC-SHA-1 TOTP (the authenticator-app standard)                              | Second-factor verification codes                                                 |
| Passkey sign-in                         | Per-credential WebAuthn public key                                                                                                                                       | Verifies WebAuthn signatures (EdDSA, ES256 or RS256); stores public keys only | Passwordless strong sign-in                                                      |
| Share links                             | `SHARE_TOKEN_SECRET` (+ optional `SHARE_TOKEN_PREVIOUS_SECRET`; fallback `BETTER_AUTH_SECRET` until provisioned)                                                         | HMAC-SHA-256 with HKDF-SHA-256 (`lumafoil-share-token`)                       | Signing and verifying public share-link tokens only                              |
| Referral links                          | `REFERRAL_TOKEN_SECRET` (+ optional `REFERRAL_TOKEN_PREVIOUS_SECRET`; fallback `BETTER_AUTH_SECRET` until provisioned)                                                   | HMAC-SHA-256 with HKDF-SHA-256 (`lumafoil-referral-token`)                    | Deriving per-owner reusable invitation tokens only                               |
| Invitation and PKCE lookup digests      | None (high-entropy random tokens)                                                                                                                                        | SHA-256                                                                       | One-way D1 lookup hashes for invitations, OAuth state and PKCE S256              |
| Stored cloud-provider tokens            | `CLOUD_TOKEN_SECRET` (+ optional `CLOUD_TOKEN_PREVIOUS_SECRET`)                                                                                                          | AES-256-GCM with HKDF-SHA-256 (`v1` envelope + account/provider/purpose AAD)  | Encrypting Google/Microsoft/Dropbox cloud-picker refresh/access tokens at rest   |
| OAuth & Turnstile client credentials    | `GOOGLE_AUTH_CLIENT_SECRET`, `MICROSOFT_AUTH_CLIENT_SECRET`, `GOOGLE_CLOUD_CLIENT_SECRET`, `MICROSOFT_CLOUD_CLIENT_SECRET`, `DROPBOX_APP_SECRET`, `TURNSTILE_SECRET_KEY` | Provider-issued confidential credentials                                      | Authenticating Worker-to-provider token exchange and Turnstile verification only |
| Audit and sync fingerprints             | None                                                                                                                                                                     | SHA-256                                                                       | Deterministic sync and audit integrity digests                                   |
| Transport (browser ↔ Cloudflare ↔ APIs) | Cloudflare-managed edge certificates                                                                                                                                     | TLS 1.3 (X25519MLKEM768) / TLS 1.2 (ECDHE), ECDSA P-256 cert                  | All browser and upstream HTTPS connections                                       |

#### Key-management lifecycle (NIST SP 800-57 aligned)

- **Generation:** Every symmetric secret is at least 32 random bytes from a CSPRNG (`crypto.randomBytes(32).toString('base64url')`), validated at startup by `src/worker/env.ts` (`AUTH_SECRET_MIN_LENGTH`).
- **Activation & isolation:** Each domain (`BETTER_AUTH_SECRET`/`BETTER_AUTH_SECRETS`, `SHARE_TOKEN_SECRET`, `REFERRAL_TOKEN_SECRET`, `CLOUD_TOKEN_SECRET`) is stored as an independent Cloudflare Worker secret via `wrangler secret put --env production` and never committed or placed in CI variables. Once a domain's dedicated secret is provisioned and its `*_PREVIOUS_SECRET` is removed, compromise of `BETTER_AUTH_SECRET` grants zero authority over share links, referral links or cloud credentials.
- **Cryptoperiod & zero-downtime rotation:** Rotate symmetric secrets at least annually or immediately upon suspected exposure using the domain-specific procedures in `docs/runbook.md` ("Key separation and rotation"). `BETTER_AUTH_SECRETS` preserves 2FA and OAuth token decryption across rotations; `*_PREVIOUS_SECRET` keeps live share links, referral links and cloud connections working during the overlap window.
- **Compromise response & destruction:** Immediately promote a fresh primary key, omit the compromised key from `*_PREVIOUS_SECRET` (or `BETTER_AUTH_SECRETS` once affected records are re-encrypted/revoked), delete retired secrets with `wrangler secret delete --env production`, and revoke affected sessions or provider grants per `docs/runbook.md`.

Post-quantum position (reviewed 2026-12-03 against the NSA's December 2026
post-quantum advisory, which binds National Security Systems only): 256-bit
symmetric keys and SHA-256 are not meaningfully weakened by known quantum
attacks. The public-key exposure is in transport, where Cloudflare offers
hybrid X25519MLKEM768 key agreement to clients that support it and plans
post-quantum certificates. Checked from outside on 2026-12-03: lumafoil.com
negotiates TLS 1.3 with X25519MLKEM768 by default, still accepts TLS 1.2
(classical ECDHE) for older clients, and presents an ECDSA P-256 certificate.
Passkeys use WebAuthn signatures (EdDSA, ES256 or RS256) because browsers offer
no post-quantum option yet; the accepted algorithm list will be widened when
they do, and password plus two-step sign-in stays available.

## Supply chain

Added 2026-12-04; the attestations start with the next production deploy.
Repository controls are in [docs/ci-cd.md](docs/ci-cd.md).

- **Pinning.** npm versions are exact with a seven-day minimum release age;
  every GitHub Action is pinned to a full commit SHA that the repository's
  Actions allowlist names (`.github/repository-policy.json`, checked by
  `npm run test:ci`); the Semgrep container is pinned by digest. One exception
  is upstream's: the pinned Scorecard action starts its own container image by
  tag (PLAN.md §9).
- **SBOM.** Every CI run writes a CycloneDX 1.5 SBOM of the production
  dependency tree (`npm run sbom -- <file>`), artifact `sbom-cyclonedx`.
  It lists the packages the lockfile installs for production, including
  optional platform packages present on the build runner, and leaves out
  development tooling. npm's own `--omit dev` is not used: it dropped react,
  react-dom, zod, @tanstack/react-router and Better Auth's core packages,
  which test tooling also reaches.
- **Build provenance.** Each production deploy signs SLSA build provenance
  (Sigstore, GitHub's public-good instance) for every Worker bundle file, the
  static-asset manifest `client-assets.sha256` and the SBOM, plus an SBOM
  attestation binding the SBOM to the same bundle. The files are the Deploy
  run's `release-<commit>` artifact (kept 14 days); the attestations stay on
  the repository.
- **OpenSSF Scorecard** runs weekly and on each main push; results are public
  at `https://scorecard.dev/viewer/?uri=github.com/RandyNorthrup/watermark-pro`
  and appear in code scanning.
- **Dependency review** on every pull request fails on a new high or critical
  advisory and on a runtime dependency whose licence is not on the allow list
  (no GPL or AGPL in the distributed app; MPL-2.0, LGPL-3.0 for the separately
  loaded HEIC decoder, and OFL-1.1 fonts are allowed with reasons).
- **Signed commits** are not yet required; see the runbook's "Signed commits"
  section and PLAN.md §4 Q23.

Verify a deployed release (GitHub CLI 2.49 or later; `gh auth login` first):

```sh
gh run download <deploy run id> --repo RandyNorthrup/watermark-pro --name release-<commit sha>
gh attestation verify worker/index.js --repo RandyNorthrup/watermark-pro \
  --signer-workflow RandyNorthrup/watermark-pro/.github/workflows/deploy.yml \
  --source-ref refs/heads/main
gh attestation verify lumafoil.cdx.json --repo RandyNorthrup/watermark-pro
# The SBOM attached to the bundle, from the attestation itself:
gh attestation verify worker/index.js --repo RandyNorthrup/watermark-pro \
  --predicate-type https://cyclonedx.org/bom --format json
# Any static asset: its digest must be in the attested manifest.
gh attestation verify client-assets.sha256 --repo RandyNorthrup/watermark-pro
sha256sum <asset> && grep '  assets/<asset name>$' client-assets.sha256
```

## Handling secrets

Local secrets go in `.dev.vars` (git-ignored). Production secrets are set with
`wrangler secret put`. `.dev.vars.example` lists every variable the Worker
reads. Never commit a real value; the pre-commit hook will reject known secret
shapes, but the hook is a safety net, not permission.
