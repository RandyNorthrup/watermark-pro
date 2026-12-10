# Personal data inventory

Last checked against the code: 2026-12-09 (`main` at `100db10`, live on
`lumafoil.com` via Deploy `48403962167`).

This is the evidence behind the public privacy notice
(`src/client/components/privacy-page.tsx`, text in
`src/client/locales/*/common.json` under `legal.privacy`) and the
[data processing agreement template](dpa-template.md). Any change to what the
service collects, keeps, or sends somewhere else must update this file, the
notice, and (where it touches workspace content) the DPA template in the same
pull request.

It describes `main`, which is deployed to production (`STATUS.md`).

## Who and what

- **Controller:** TechIT, the owner's California DBA (fictitious business
  name), which operates Lumafoil at lumafoil.com (owner, 2026-12-05). A DBA is
  not a separate legal entity; the owner chose not to name themself or a
  postal address on the public notice for now, and no registration number,
  data protection officer or EU/UK representative is named (PLAN.md §4 Q27).
  Contact:
  `support@lumafoil.com`, a Microsoft 365 shared mailbox
  (`docs/verification/m19/domain-migration.md`).
- **Data subjects:** account holders, people invited by email who have not
  signed up yet, people who appear in photos that members save, and visitors
  (IP address and request metadata at Cloudflare only).

## Server-side data (Cloudflare D1, `src/worker/db/schema.ts`)

| Table                                                           | Personal data                                                                                                                                 | Retention in code                                                                                                                                                                                                                                                                                                                           |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user`                                                          | name, email, email verified, locale, site role, ban state, two-step flag. `image` is always null (`user.create.before` in `auth/options.ts`). | Until the account is deleted (`auth/account-deletion.ts`).                                                                                                                                                                                                                                                                                  |
| `session`                                                       | token, IP address (`cf-connecting-ip`), user agent, active workspace, credential-proof time.                                                  | `SESSION_EXPIRES_IN_SECONDS` (7 days), renewed after `SESSION_UPDATE_AGE_SECONDS` (1 day), capped at 30 days absolute lifetime. Better Auth deletes a row on sign-out or revocation, or when an expired session is presented, and the scheduled cron (`cleanupExpiredSessions` in `src/worker/index.ts`) purges expired rows automatically. |
| `account`                                                       | provider id and account id, password hash (credential accounts), encrypted OAuth access and refresh tokens. The `id_token` is never stored.   | Until unlinked or the user is deleted.                                                                                                                                                                                                                                                                                                      |
| `two_factor`, `passkey`                                         | TOTP secret, backup codes, passkey public key, name, device type, AAGUID.                                                                     | Until removed or the user is deleted.                                                                                                                                                                                                                                                                                                       |
| `verification`                                                  | email-verification and password-reset values.                                                                                                 | `VERIFICATION_TOKEN_TTL_SECONDS` (1 hour). Better Auth's lookup deletes expired rows (`node_modules/better-auth/dist/db/internal-adapter.mjs`, `findVerificationValue`).                                                                                                                                                                    |
| `site_invitation`, `invitation`, `workspace_access_link`        | invitee email, role, inviter, accepted user.                                                                                                  | Expire after 7 days (`SITE_INVITATION_POLICY.expiresInMs`, `INVITATION_TTL_SECONDS`, `WORKSPACE_ACCESS_POLICY`). Rows stay until the inviter or the workspace is deleted (cascade).                                                                                                                                                         |
| `member`, `private_workspace`, `organization`, `workspace_plan` | membership, role, workspace name.                                                                                                             | Until the membership or workspace is removed.                                                                                                                                                                                                                                                                                               |
| `photo`, `asset`, `watermark`, `workspace_folder`, `share`      | file names, preset names, creator id, share titles. Photos may show people.                                                                   | No automatic deletion (PLAN.md §4 Q3). Share links end on revocation or at the expiry chosen at creation: 1, 7 or 30 days (`SHARE_EXPIRY_DAYS`) or never (`NEVER_EXPIRES`, the dialog's "Never"); the row stays.                                                                                                                            |
| `upload_reservation`                                            | user id, file fingerprint, R2 keys.                                                                                                           | Pending uploads expire. Cleanup rows go once the cron (`*/5 * * * *`, `cleanupUploads` in `src/worker/upload-lifecycle.ts`) has deleted their R2 objects.                                                                                                                                                                                   |
| `cloud_connection`, `cloud_attempt`                             | provider account id, account label, encrypted tokens, scopes.                                                                                 | Connection: until disconnect or account deletion (tokens are revoked at Google and Dropbox). Attempt: 10 minutes (`CLOUD_OAUTH.attemptLifetimeMs`), deleted when the next attempt begins.                                                                                                                                                   |
| `recent_activity`, `recent_view_preference`, `guidance_claim`   | resource ids, times, view choice.                                                                                                             | The newest `RECENT_HISTORY_LIMIT` (48) per user and workspace; the rest is deleted on insert. Removed with the user.                                                                                                                                                                                                                        |
| `referral_link`                                                 | token hash.                                                                                                                                   | Until rotated or revoked, or the user is deleted.                                                                                                                                                                                                                                                                                           |
| `audit_log`                                                     | actor user id and name, action, target, metadata (for workspace invitations, the invitee email; for URL imports, the host).                   | No automatic deletion; kept after account deletion and not anonymised (PLAN.md §4 Q3, Q22). The `ip_hash` and `user_agent` columns exist, but no code path writes them today.                                                                                                                                                               |
| `client_error`                                                  | error classification, top stack frame, route. User id and user agent are stored as null (`src/worker/routes/client-errors.ts`).               | `OBSERVABILITY_RETENTION_DAYS` (7), pruned on insert.                                                                                                                                                                                                                                                                                       |
| `health_check`                                                  | none.                                                                                                                                         | 7 days.                                                                                                                                                                                                                                                                                                                                     |

The personal data export (`POST /api/me/export`, `src/worker/db/personal-data-store.ts`)
returns every row above that is keyed to the account, without secrets. Workspace
files are downloaded from the gallery and library.

## Files (Cloudflare R2)

Watermarked photos and their thumbnails, logos, and the operational object
`ops/health-alert-state.json`, which holds no personal data. Originals of
photos are never uploaded. A URL import passes through the Worker but is not
stored (`src/worker/routes/imports.ts`).

## Outside services

| Service                                                               | Role                                             | Receives                                                                                                                                     | Code                                                                             |
| --------------------------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Cloudflare (Workers, D1, R2, Email Sending, Turnstile, Rate Limiting) | Processor (subprocessor for workspace customers) | Every request and everything stored. The rate-limit key is `ip\|path` (`src/worker/auth/rate-limit.ts`). Emails go to the recipient address. | `wrangler.jsonc`, `src/worker/email/cloudflare.ts`, `auth/human-verification.ts` |
| Microsoft 365 (support mailbox)                                       | Processor                                        | Messages sent to `support@lumafoil.com`.                                                                                                     | `docs/verification/m19/domain-migration.md`                                      |
| Have I Been Pwned                                                     | Not a processor: receives no personal data       | The first five characters of the new password's SHA-1, production only.                                                                      | `checkBreachedPasswords` in `src/worker/auth/options.ts`                         |
| Google, Microsoft (sign-in)                                           | Independent controllers the user chooses         | The OAuth flow. Lumafoil stores the provider account id and encrypted tokens.                                                                | `src/worker/auth/social-providers.ts`                                            |
| Google Drive, Microsoft OneDrive, Dropbox (cloud storage)             | Independent controllers the user chooses         | Files the user opens or saves; the browser talks to their media endpoints directly (CSP `connect-src` in `public/_headers`).                 | `src/worker/cloud/*`                                                             |

There are no analytics, advertising or error-tracking services. Cloudflare Web
Analytics injection was turned off on 2026-09-10. Workers Logs and traces are
disabled (`wrangler.jsonc` `observability`).

Transfers: Cloudflare, Microsoft, Google and Dropbox are US companies. The D1
primary location and R2 bucket location are not recorded in the repository
(owner question Q27).

Backups: D1 Time Travel keeps 30 days on Workers Paid (`docs/runbook.md`).
Private D1 exports taken before deploys are kept outside the repository, with no
stated retention period (Q27).

## Browser storage

Cookies, all first-party. Better Auth names them `lumafoil.*`
(`AUTH_COOKIE_PREFIX`) and adds `__Secure-` on HTTPS:

| Cookie                         | Lifetime                                       | Source                                                      |
| ------------------------------ | ---------------------------------------------- | ----------------------------------------------------------- |
| `lumafoil.session_token`       | 7 days, HttpOnly, SameSite=Lax                 | Better Auth `getCookies`                                    |
| `lumafoil.state`               | 10 minutes (`OAUTH_STATE_TTL_SECONDS`)         | Better Auth `state.mjs`                                     |
| `lumafoil.two_factor`          | 10 minutes                                     | two-factor plugin `twoFactorCookieMaxAge` default           |
| `lumafoil.trust_device`        | 30 days, only when "don't ask again" is chosen | two-factor plugin `trustDeviceMaxAge` default               |
| `lumafoil.better-auth-passkey` | 5 minutes                                      | passkey plugin `MAX_AGE_IN_SECONDS`                         |
| `watermark-pro-locale`         | 1 year, readable by scripts                    | `src/client/i18n/detect.ts`, `src/worker/routes/landing.ts` |

Local storage: `watermark-pro.theme`, `lumafoil.sidebar-collapsed`,
`watermark-pro:locale`, `watermark-pro:account-locale-session`, `watermark-pro:query-cache` (session
user, workspace list and role, cleared at sign-out;
`src/client/lib/query-persister.ts`), `lumafoil:active-account`, and
`lumafoil.recent-fonts.<userId>` (not cleared at sign-out). Session storage:
`lumafoil:pending-invitation`. IndexedDB: `watermark-pro-offline` (cached
records and the outbox, per account, cleared at sign-out) and
`watermark-pro-shared` (Share Target files, 10-minute freshness,
`SHARED_FILES_TTL_MS`). Cache Storage: `watermark-pro-offline-v3` (static
shell only; `public/sw.js` never caches the API).

## Gaps found by this audit

- ~~Expired sessions that are never presented again are not purged until the
  account is deleted.~~ Resolved: `cleanupExpiredSessions` runs in the scheduled
  Worker cron (`src/worker/index.ts`).
- The audit log's `ip_hash` and `user_agent` columns are unused. Either write
  them, with the retention stated in the notice, or drop them.
- Support correspondence retention and the backup-export retention are not
  defined (Q27).
