# Service level objectives and severity levels

Written 2026-12-04 for the people who run Lumafoil and the people who
evaluate it. These are internal objectives for a one-person operation on
Cloudflare's free and $5 Workers Paid tiers. They are not a contractual
service level agreement: Lumafoil offers no SLA, no service credits and no
24/7 cover. Each objective says how it is measured today and what is not
measured yet. A target with no measurement is a goal, not a claim.

Production (`lumafoil.com`) still runs the 2026-09-13 build (source
`172128c`; see [STATUS.md](../../STATUS.md)). The health alert email described
below is on `main` and reaches production with the next deploy.

## What serves what

| Path                                                    | Served by                                                                                     | In the Worker request count?                                                                 |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `/api/*`, `/`, `/privacy`, `/terms`                     | The Worker (`run_worker_first` in `wrangler.jsonc`; entry `src/worker/index.ts`)              | Yes                                                                                          |
| Every other path (the SPA shell, scripts, fonts, icons) | Workers Static Assets, without invoking the Worker                                            | No                                                                                           |
| Photo, logo and share-link bytes                        | The Worker, streaming from the private R2 bucket (`src/worker/routes/photos.ts`, `shares.ts`) | Yes                                                                                          |
| Editing, rendering, export, video and PDF work          | The user's browser (Web Workers)                                                              | No: these keep working when the API is down, for files already on the device (`SECURITY.md`) |

## Objectives

All objectives use a rolling 30-day window.

| Objective               | Target                                                                                                                                                | Error budget (30 days)                                                                                             |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Availability            | 99.5% of Worker requests answer without a 5xx status                                                                                                  | 0.5% of requests; as time, about 3 h 36 min of full outage                                                         |
| Database health         | 99.5% of the five-minute health checks pass (8,640 expected per 30 days)                                                                              | 43 failed or missing checks                                                                                        |
| Authentication success  | 99.5% of requests to `/api/auth/*` answer without a 5xx status (wrong passwords, refused codes and rate limits are correct answers, not errors)       | 0.5% of auth requests                                                                                              |
| API latency             | p95 wall time under 500 ms for `/api/*` requests other than uploads, URL import and sign-in, sign-up or password change (scrypt is deliberately slow) | 5% of requests may exceed it (that is what p95 means); the objective is missed when the 30-day p95 is above 500 ms |
| Share-link availability | 99.5% of requests to `/api/share/*` answer without a 5xx status. A 404 for an expired, revoked or unknown link is the designed answer                 | 0.5% of share requests                                                                                             |

Why these numbers: 99.5% is what one person can defend without paging
cover. A full outage overnight in the operator's time zone can use the whole
monthly budget, and the objective says so rather than promising 99.9% that
nothing in this repository could deliver. Budgets are never lowered (owner
decision, `PLAN.md`); a missed objective is recorded, not redefined.

## How each objective is measured today

| Objective               | Source today                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Not measured yet                                                                                                                                                                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Availability            | Cloudflare dashboard, Workers metrics for the production Worker (`watermark-pro`): request and error counts. These are platform metrics, separate from the Workers Logs and Traces that `wrangler.jsonc` disables. Nothing in this repository reads them                                                                                                                                                                                                                 | No synthetic check from outside Cloudflare (production-readiness §7 item 7). No recorded monthly figure. Whether the dashboard's error count separates 5xx from 4xx for this Worker has not been checked and recorded                                                                                                          |
| Database health         | The cron trigger (`*/5 * * * *` in `wrangler.jsonc`) runs `runHealthCheck` in `src/worker/index.ts`: one D1 read, timed, written to the `health_check` table (`src/worker/db/observability-store.ts`). The admin console's Health tab (`/app/admin?section=health`) lists the newest 288 rows (24 hours; `HEALTH_CHECK_PAGE_SIZE`). Rows are kept 7 days (`OBSERVABILITY_RETENTION_DAYS`). Tests: `src/worker/index.test.ts`, `src/worker/observability.workers.test.ts` | When D1 is down the failed check cannot be written to D1, so an outage shows as **missing rows**, not failed rows. The Health tab's "passed of total" counts only rows that exist. 30-day history is not kept (7-day retention). The check proves D1 reads only; it does not touch R2, email, Better Auth or the static assets |
| Authentication success  | Worker metrics as above, if filtered to `/api/auth/*` in the dashboard                                                                                                                                                                                                                                                                                                                                                                                                   | Sign-in successes and failures are not logged anywhere persistent (see the ASVS assessment, V16.3.1, in [docs/assurance/asvs-5.0-l2.md](../assurance/asvs-5.0-l2.md)). Email delivery (verification, reset) is not measured                                                                                                    |
| API latency             | The health check records the D1 read time per run (`durationMs` in `health_check`); this is a database latency signal, not request latency. Cloudflare's Workers metrics show request duration                                                                                                                                                                                                                                                                           | No p95 of request wall time is computed or recorded. Whether the dashboard offers a p95 for this Worker has not been checked and recorded                                                                                                                                                                                      |
| Share-link availability | Worker metrics as above, if filtered to `/api/share/*`                                                                                                                                                                                                                                                                                                                                                                                                                   | No synthetic share-link probe. A decoy share token that alerts on use is planned (production-readiness §6a, tripwires)                                                                                                                                                                                                         |

How to read a month today: open the Cloudflare dashboard for the production
Worker, note requests and errors for the 30 days, and divide; open the admin
Health tab for the last 24 hours. Record the figures in a private operator
note. Nothing does this automatically.

## Alerting

| Signal                                                    | How the operator hears about it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Health check fails 3 times in a row (about 15 minutes)    | **Email to the site owner** (on `main`, not yet deployed). `src/worker/health-alert.ts` keeps its state in R2 (`ops/health-alert-state.json`), not in the D1 it is checking, and remembers the owner's verified address from the last healthy run. One alert per failing streak, never more than one per 6 hours, and one "passing again" email after an alert. Constants: `HEALTH_ALERT_*` in `src/shared/constants.ts`. Tests: `src/worker/health-alert.test.ts` (console email sender), `src/worker/index.test.ts`, `src/worker/observability.workers.test.ts` (real D1 and R2, with an unreachable D1) |
| Worker down, cron not running, Cloudflare account problem | **Nothing.** The alert runs inside the same Worker and account. An external uptime check on a free tier is open (production-readiness §7 item 7)                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| D1 and R2 down together                                   | **Nothing.** With R2 unavailable the alert cannot count failures, and it sends nothing rather than risk repeats                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Email sending down                                        | **Nothing.** The alert email uses the same Cloudflare Email Sending binding as verification and reset email; a failed send is logged and not retried until the next failing streak                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Elevated 5xx or latency with D1 healthy                   | **Nothing automatic.** Seen only on the dashboard or in a live `wrangler tail`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Usage approaching a free-tier limit                       | **Nothing yet.** Cloudflare's free usage notifications are planned (production-readiness §6a, cost visibility)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

The alert has no new secret, binding, service or cost: it uses the existing
R2 bucket, the existing sender and the site owner's own verified account
address. Deleting `ops/health-alert-state.json` only resets the failure count;
it holds no user content.

## Error budget policy

When an objective's 30-day budget is spent:

1. Stop feature work and new releases other than fixes for the cause.
2. Write a postmortem ([postmortem template](postmortem-template.md)) for
   every SEV1 and SEV2, and for any incident that used more than half of a
   budget.
3. Resume feature work when the rolling window is back inside the budget, or
   when the cause is fixed and the owner records that decision with its
   reasoning in `PLAN.md`.

A budget is spent on real user impact only. Planned maintenance counts unless
it was announced to users in advance, and even then it is recorded.

## Severity levels

Severity is decided by impact on people, not by how hard the fix is. When in
doubt, pick the higher level and lower it later.

| Level | Meaning                                                                         | Lumafoil examples                                                                                                                                                                                                                                                                                                                                                                                                              | Operator response goal (best effort, waking hours)                              |
| ----- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| SEV1  | The service is down for everyone, or private data is exposed, lost or corrupted | D1 unreachable (health alert email; signed-in pages and share links fail). One account can read another workspace's photos, presets or audit trail. A share link serves photos that were not listed in it. `BETTER_AUTH_SECRET` or `CLOUD_TOKEN_SECRET` exposed. Photos deleted or overwritten in R2 without the owner's action. A deploy that reopens public sign-up or lets an account reach admission without an invitation | Start immediately when seen; communicate within the first hour of working on it |
| SEV2  | A core function is broken for many people, with no workaround                   | Sign-in fails for password, Google or Microsoft users. Verification or password-reset email is not delivered. Turnstile misconfiguration refuses every sign-in. Saving to the gallery fails (R2 errors). Every share link answers 404. The installed app fails to start after an update                                                                                                                                        | Start the same day                                                              |
| SEV3  | A function is degraded, or broken for some people, and a workaround exists      | One cloud provider (Google Drive, OneDrive or Dropbox) cannot connect or save. URL import fails. API p95 well above 500 ms. Export crashes in one browser engine. Offline edits sync late. One language shows English error text                                                                                                                                                                                               | Plan the fix within the week                                                    |
| SEV4  | Cosmetic, or one person affected with an easy workaround                        | A layout glitch on one screen size. A translation mistake. The admin console shows a wrong total. A single user's preset import refused for a file the app could support                                                                                                                                                                                                                                                       | Backlog (`docs/plans/production-readiness.md`)                                  |

A suspected security issue starts at SEV1 until triage shows otherwise.
Reports arrive as described in [SECURITY.md](../../SECURITY.md#reporting-a-vulnerability).
Handling for every level: [incident response](incident-response.md).

## Known gaps (summary)

- No monitoring from outside Cloudflare; the Worker cannot report its own
  absence.
- No persistent record of request errors, latency percentiles or sign-in
  outcomes in the application; Worker Logs stay disabled for privacy
  (`docs/runbook.md`, Observability and privacy).
- Health history is kept for 7 days, so 30-day figures must be read from the
  dashboard and noted by hand.
- The health check covers D1 reads only.
- The response goals above are a single operator's intentions, not a
  commitment to customers.
