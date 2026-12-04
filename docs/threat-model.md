# Threat model

Scope: Lumafoil's `main` branch as it runs on Cloudflare Workers (single
Worker, D1, R2, Rate Limiting, Email Sending, Turnstile and a health cron).
Production at `lumafoil.com` still runs the 2026-09-13 build (`172128c`, D1 at
migration 0017; see [STATUS.md](../STATUS.md)). Rows that depend on controls
added after that deploy are marked **(on main, not yet deployed)**; they are
not enforced in production until migrations 0018–0023 and the new Worker ship.
Admission/cohort amendments were reviewed on 2026-10-02 against the controls in
[SECURITY.md](../SECURITY.md), and the platform-telemetry boundary on
2026-09-09. Updated 2026-12-01 for drift (routes, CSP, CI, trust boundaries);
the security fixes of PRs #40 and #47 have not had a separate threat-model
re-review, which remains open. Re-review when a new trust boundary is added (a
new binding, a new public route, a new third-party origin).

## Assets

| Asset                            | Where                                     | Why it matters                                                        |
| -------------------------------- | ----------------------------------------- | --------------------------------------------------------------------- |
| Account credentials and sessions | D1 `user`, `account`, `session`; cookies  | Access to every organization the user belongs to                      |
| Organization data                | D1 `organization`, `member`, `invitation` | Tenancy boundary; membership decides what a user may see              |
| Presets and logos                | D1 `watermark`, `asset`; R2 `org/*/logos` | Brand assets; logos are uploaded files                                |
| Stored photos and thumbnails     | D1 `photo`; R2 `org/*/photos`, `…/thumbs` | Customer work; often unreleased                                       |
| Share links                      | D1 `share`; signed tokens                 | Deliberate, bounded disclosure of photos to outsiders                 |
| Audit trail                      | D1 `audit_log`                            | Accountability; append-only, enforced by D1 triggers (migration 0026) |
| Secrets                          | Worker secrets, CI secrets                | `BETTER_AUTH_SECRET` signs sessions and share tokens                  |
| Availability of processing       | Browser (workers), Worker CPU, R2 egress  | Rendering is client-side; the Worker is a thin API                    |

## Trust boundaries and entry points

1. **Browser → Worker API** (`/api/*`): authenticated JSON and multipart
   requests, same-origin only.
2. **Anyone → public routes**: `/api/health`, `/api/config`, `/api/share/*`,
   the auth endpoints for sign-up, sign-in and password reset, the static SPA,
   and the Worker-first pre-rendered pages `/`, `/privacy` and `/terms`
   (`run_worker_first` in `wrangler.jsonc`; locale from cookie or
   `Accept-Language`).
3. **Worker → Cloudflare services**: D1, R2, Rate Limiting, Email Sending,
   Turnstile siteverify (outbound HTTPS).
4. **CI → Cloudflare**: guarded deployment from current `main` after canonical
   quality, SAST, every device journey and complete release audits. Credentials
   are scoped to the production environment and withheld from earlier jobs.
5. **Email → user**: verification, reset and invitation links.
6. **Cloud providers ↔ Worker**: Google Drive, Dropbox and OneDrive
   authorization uses same-origin server OAuth callbacks; refresh credentials
   are encrypted with `CLOUD_TOKEN_SECRET` and bound to the account. Callback
   responses use `no-referrer`. Browser file bytes go directly to the provider
   media endpoints allowed by the CSP.
7. **Worker → arbitrary public HTTPS (URL import)**: the import route fetches a
   user-supplied URL; `src/worker/url-policy.ts` limits it to public `https`
   domains and re-checks every redirect (SSRF boundary; see SECURITY.md).
8. **Operating system → share-target service worker**: Android shares POST to
   `/share-target`; `public/share-target-sw.js` stores files only for the
   account the app last admitted, after the server confirms its session.
9. **Scheduler → Worker**: the five-minute cron in `wrangler.jsonc` runs
   without a user session; it runs the health check and the durable upload
   cleanup (`scheduled` in `src/worker/index.ts`). After three failed checks
   in a row it emails the site owner's verified address
   (`src/worker/health-alert.ts`, state in R2; on main, not yet deployed).
10. **Worker invocation → platform telemetry**: Cloudflare can enrich a sanitized
    application log with the original request URL, independently of the
    application's formatter. The local deployment configuration disables
    persistent platform logs and traces; live operator tails remain sensitive.

## Threats and mitigations (STRIDE)

Human verification (PR #20), private membership (PR #21, migration 0018) and
recent credential proof (PR #22, migration 0019) are merged **(on main, not yet
deployed)**. Recent credential proof is a nullable server-owned session field
rather than session creation time, browser dates, challenge success or payment.
Email verification and renewal cannot advance it. Both custom sensitive APIs and
auth-plugin mutation seams require proof from the preceding ten minutes; cloud
token/connection operations share that boundary. Reauthentication retains only a
still-authorized workspace and never replays a mutation. Billing and public
sign-up are not on `main`.

### Spoofing

| Threat                                      | Mitigation                                                                                                                                                                                                                                                                                                                                                     | Evidence                                                                  |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Credential stuffing, password guessing      | 10 credential attempts / minute / address (Rate Limiting binding); 12–128 character passwords; mandatory email verification; Turnstile with exact hostname/action for signup, password/social entry and recovery, required in production and failing closed on provider errors **(on main, not yet deployed; production runs the earlier optional Turnstile)** | `auth-flow.test.ts` (429 with `X-Retry-After`), `admin.test.ts` (captcha) |
| Forged private membership / revocation race | **(on main, not yet deployed)** New account defaults to pending; only server admission activates its cohort. Client cohort fields cannot grant privileges. Pending accounts remain blocked after email verification.                                                                                                                                           | `private-membership.test.ts`, `private-membership.workers.test.ts`        |
| Unbounded private invite chain              | **(on main, not yet deployed)** Two new admissions per private user; pending email/reusable reservations share one atomic budget. Historical accepted spend excluded; new accepted spend survives deletion/rotation. Public roles never confer private invitation rights.                                                                                      | Migration tests; real-auth role negatives; concurrent D1 tests            |
| Session theft                               | HttpOnly, SameSite=Lax, Secure cookies; sessions revoked on password reset and by admins                                                                                                                                                                                                                                                                       | cookie flag test in `auth-flow.test.ts`                                   |
| Forged share tokens                         | HMAC-SHA-256 over `<id>.<expiry>` with a key derived from the application secret, verified in constant time; mismatched expiry refused                                                                                                                                                                                                                         | `share-token.test.ts`, `shares.test.ts`                                   |
| Invitation hijack                           | Invitations are single-use, expire, and require a verified email matching the invitee                                                                                                                                                                                                                                                                          | `auth-lifecycle.test.ts`                                                  |

### Tampering

| Threat                                         | Mitigation                                                                                                                                                                                                                           | Evidence                                               |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| Cross-site request forgery                     | `requireSameOrigin` on every state-changing request plus Hono's CSRF check and Better Auth's own origin checks                                                                                                                       | `auth-flow.test.ts` CSRF negatives                     |
| Malicious uploads (polyglots, oversized files) | Type from file signature only; size checked from `Content-Length` and the body; count and byte quotas; R2 keys are server-generated and organization-scoped                                                                          | `photos.test.ts`, `library.test.ts`, `uploads.test.ts` |
| Preset referencing another organization's logo | `assertAssetOwned` on create and update                                                                                                                                                                                              | `library.test.ts`                                      |
| Share listing photos outside the organization  | Photo ids validated against the organization before the share is created; public routes only serve listed ids                                                                                                                        | `shares.test.ts`                                       |
| Supply-chain tampering                         | Exact pins, `min-release-age=7`, local `npm audit` at high, semgrep, gitleaks, actions pinned to SHAs, semgrep image pinned by digest; PRs run CI automatically and main deploys only after every gate (2026-10-01, `docs/ci-cd.md`) | Local release gate, `ci.yml`, `deploy.yml`             |

### Repudiation

| Threat                      | Mitigation                                                                                                                                                                                                                      | Evidence                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Disputed changes            | Append-only audit trail for sign-ups, organization, membership, invitation, preset, logo, photo, share and admin actions, with actor id and name; addresses stored as a keyed hash; D1 refuses UPDATE and DELETE on `audit_log` | `audit.test.ts`, `audit-log.workers.test.ts`, route tests |
| Admin abuse without a trace | Ban, unban, role and session-revocation calls are recorded with the admin as actor                                                                                                                                              | `admin.test.ts`                                           |

### Information disclosure

| Threat                                                         | Mitigation                                                                                                                                                                                                                                                                                                                     | Evidence                                                                        |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Reading another organization's data                            | Every organization route resolves membership and role through Better Auth on each call; non-members and insufficient roles both get 403                                                                                                                                                                                        | RBAC matrices in every route test file                                          |
| Enumerating organizations or shares                            | 403/404 responses do not distinguish "does not exist" from "not yours"; share failures are one neutral 404                                                                                                                                                                                                                     | `shares.test.ts`                                                                |
| Public objects in R2                                           | Bucket is private; every byte is streamed through the Worker after an authorization or token check; `Cache-Control: private`                                                                                                                                                                                                   | `photos.test.ts`, `library.test.ts`                                             |
| Photos leaving the device unintentionally                      | Editor and bulk rendering happen in Web Workers in the browser; uploads only on explicit "Save to gallery"                                                                                                                                                                                                                     | design; `bulk.browser.test.ts`                                                  |
| Camera metadata (GPS, capture time) in exports or shared files | Every export is re-encoded from pixels by the canvas; strip (the default) copies no metadata. Keep modes are an explicit per-export choice; keep-except-location empties the GPS IFD and zeroes its pointer, keep names GPS in its label, and `{location}` is opt-in by typing the token. Read and written in the browser only | `exif-edit.test`, `metadata.browser.test`, the GPS red drill, and the fuzz test |
| Test-only routes reachable in production                       | `GET /api/dev/mailbox` and `POST /api/dev/promote-site-owner` exist only with the console email provider, which configuration validation refuses in production; otherwise 404                                                                                                                                                  | `admin.test.ts` ("dev promotion route"), `env.test.ts`                          |
| Bulk copy of a workspace audit trail from a stolen session     | Export is owner/admin only, a POST that needs credential proof from the last ten minutes, audited as `audit_log.exported`, and `no-store`; spreadsheet formula cells are neutralised                                                                                                                                           | `routes/audit.test.ts`, `recent-authentication.test.ts`                         |
| Leaked stack traces                                            | API errors are typed envelopes; unexpected errors become `internal_error`; the client shows only known messages                                                                                                                                                                                                                | `index.test.ts`                                                                 |
| Third-party scripts                                            | CSP allows scripts from self, `challenges.cloudflare.com` (Turnstile) and `apis.google.com` (Google Picker), plus `'wasm-unsafe-eval'` for self-hosted PDF.js decoders; no analytics origin is allowed; fonts and icons are bundled                                                                                            | `public/_headers`, Lighthouse best-practices                                    |
| Mixed content on the https origin                              | HSTS (one year, subdomains) and CSP source lists of `'self'` and explicit https origins only; `upgrade-insecure-requests` is not set because it adds nothing here and breaks WebKit against plain-http localhost                                                                                                               | `public/_headers`, `smoke.spec.ts` on every device project                      |

### Denial of service

| Threat                            | Mitigation                                                                                                                                                                                                                                                                                         | Evidence                            |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Auth endpoint floods              | Rate Limiting bindings (10/min credentials, 120/min other auth); Turnstile (mandatory in production on main, optional in the deployed build)                                                                                                                                                       | `auth-flow.test.ts`                 |
| Public share scraping             | Same per-address limiter on `/api/share/*`, 429 with `Retry-After`                                                                                                                                                                                                                                 | `shares.test.ts`                    |
| Storage exhaustion                | 40 MB per photo, 1 MB per thumbnail, 5 MB per logo, 500 files per bulk batch; per-workspace plan quotas for photos, logos, bytes and members (`src/shared/plans.ts`; private/historical workspaces keep the original 10 000 photos, 50 logos and 2 GB) **(plan quotas on main, not yet deployed)** | `photos.test.ts`, `library.test.ts` |
| Expensive rendering on the Worker | None exists: rendering, ZIP building and thumbnails run in the browser                                                                                                                                                                                                                             | design                              |

### Elevation of privilege

| Threat                                  | Mitigation                                                                                                          | Evidence                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Viewer performing writes                | Server-side `requirePermission` on every write; client hides controls but never authorizes                          | viewer negatives in every route test |
| Member reaching platform administration | `requirePlatformAdmin` checks the Better Auth `admin` role; the admin plugin enforces the same on its own endpoints | `admin.test.ts`                      |
| Banned user continuing                  | Better Auth rejects sign-in for banned users and revokes sessions on ban                                            | `admin.test.ts`                      |

## Accepted residual risks

- **Platform request enrichment** can expose bearer values carried in URL paths.
  A 2026-09-09 hosted probe proved that disabling invocation records and
  redacting query strings still leaves paths in persisted custom-log metadata.
  The reviewed Wrangler configuration therefore disables platform logs/traces
  and persistence while retaining application D1 diagnostics and private live
  tailing. See [hosted evidence](verification/m19/platform-observability-privacy.md).
  Applying this configuration to production is a separate release check; it
  does not remove historical provider records or sanitize operator captures.

- **Client-reported image dimensions** are stored for display; the Worker
  never decodes images, so a client could misreport them. Impact: cosmetic.
- **Share links are bearer tokens**: anyone holding the URL can view until it
  expires or is revoked. This is the feature; expiry defaults to seven days in
  the UI and revocation is immediate.
- **`style-src 'unsafe-inline'`** remains for UI primitives (PLAN.md §9).
- **Better Auth memory adapter in Node tests** differs from D1; the workerd
  test project runs the same routes against real D1 and R2 to close that gap.

## Out of scope

Cloudflare's own infrastructure, the user's device, and email transport
security beyond TLS to Cloudflare Email Sending.
