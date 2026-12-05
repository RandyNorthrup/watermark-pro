# Production readiness backlog

Audited 2026-12-01 against the source and tests, not against headings or
CHANGELOG claims. "Production grade" here means: every feature works and is
proven, the codebase is clean (no warnings, errors, stale gates or open
vulnerabilities), and the experience is intuitive, fluid and polished on every
supported device and language. Items move to the CHANGELOG when done; this file
keeps only what is open. Current state (main, production, open PRs):
[STATUS.md](../../STATUS.md). Corrected 2026-12-01 after the documentation audit;
updated 2026-12-03 after #32, #46, #49, #54, #57, #61 and the unicorn 80 upgrade merged.

Owner decisions that bind this list:

- Paid plans and public sign-up stay closed to outside users until the owner
  has hand-tested the app and says to open them (2026-11-30). Billing code must
  ship with an owner-only switch, not just "secrets absent".
- Budgets are never lowered (PLAN.md 2026-10-01).
- Camera RAW input must cover the major makers (owner request 2026-11-30):
  Canon CR2/CR3, Nikon NEF, Sony ARW, Fujifilm RAF, OM/Olympus ORF, Panasonic
  RW2, Pentax PEF, Samsung SRW and DNG. Shipped in #54; keep that coverage.
- No spending until the product is profitable (2026-12-01): every item uses a
  free tier or a licence-compatible open-source component. Paid items are
  listed under "Deferred until revenue" and are not started.

## 1. Release blockers (gates that fail today)

| Item               | State                                                                                                                                                                                                                                                                                                                        | Next step                                                                                                                                                    |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Production deploy  | Last deployed 2026-09-13 (source `172128c`); D1 at migration 0017, so 0018–0023 are pending. Every Deploy since then stopped at the mobile Lighthouse audit. A dry run of 0018–0023 against a production export passed on 2026-11-07 (private record)                                                                        | Clear mobile Lighthouse; run the runbook's "Next production deploy" checklist (0023 duplicate-key preflight, fresh export)                                   |
| Mobile Lighthouse  | 23 of 36 pass (Deploy run 47094743458, 2026-12-03). Total Blocking Time is the only failing metric; the 13 failures range from 150 ms (signup-valid-invitation) to 546 ms (private-editor-empty). See §1a                                                                                                                    | Work through §1a; judge medians with `benchmarkIndex`                                                                                                        |
| Red drills         | 94 of 94 red on 2026-12-01 (`docs/red-drill/2026-12-01.md`); #54 adds 4 RAW drills                                                                                                                                                                                                                                           | Add drills for `video/project-transcode.ts`                                                                                                                  |
| Full device matrix | The WebKit flakes (`documents.spec.ts:90`, `library.spec.ts:49`) were the page process crashing when the preview transferred an ImageBitmap to the engine worker (WebKit's Linux port only; 0 of 40 on macOS). Previews send pixel data since 2026-12-03 (0 of 24 crashes). Bulk and full-size export still transfer bitmaps | Watch for crashes in Bulk or export on WebKit; move them to pixel data or Blob input if any appear; then one fully green run of every device with no retries |

## 1a. Mobile Total Blocking Time: where it goes (2026-12-03)

Lighthouse's mobile default simulates a 4x slower CPU, so every main-thread
task longer than 12.5 ms after first paint adds `4 × duration − 50` ms of
blocking: the cost is many medium tasks, not a few huge ones. CPU traces of the
13 failing pages (diagnostic run 47107606292, mapped through a local
sourcemap build of the same commit) attribute the simulated blocking after
first paint, summed over the 13 pages, roughly as follows. The traces are
the worst of five runs per page and the whole window after first paint, so
the figures overstate Lighthouse's median; use them for proportions.

| Share   | Work                                | Notes                                                                                                                                                                                 |
| ------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ≈ 3.6 s | React rendering, effects and timers | Largest on the editor, video and library pages: a 60 ms commit of the editor tools (Radix tabs, size and presence effects; `getAnimationName` forces style recalculation), card lists |
| ≈ 2.7 s | Module evaluation                   | Zod schema construction alone ≈ 1.15 s (≈ 20 ms observed per page); `zod/mini` is no faster to construct than classic. Then the main chunk, the auth client and the API chunks        |
| ≈ 0.7 s | Layout and style recalculation      | 10–25 ms passes after data arrives                                                                                                                                                    |

App-level hotspots found: `formatBytes` built a new `Intl.NumberFormat` per
row (fixed 2026-12-03); the first date formatter costs ≈ 19 ms of ICU loading
on list pages (already cached; unavoidable on first use).

Candidate work, largest first: defer building schemas until first parse
(`z.lazy` around top-level schemas that are not extended, picked or used as
discriminated-union options, or a memoised builder per module); mount only the
visible editor tool panel and designer tab; avoid Radix `Presence` on content
that is never animated; split large list renders across frames.

Runner speed dominates single measurements: paired runs on 2026-12-03 put
the unchanged audit page at 424 ms on a runner with benchmark index 2281 and
147 ms on one with 4180. Compare changes only between runs on runners of
similar speed, ideally dispatched together. Lighthouse's throttling guide
recommends a higher CPU multiplier for hosts above its high-end-desktop bracket
(1500–2000), so calibrating the multiplier to these runners would make the
audit stricter, not easier.

**After #68–#73 (2026-12-03, light pages).** Traces of members, invitations,
login and dashboard on `main` (run 47219949443) show the cost every page now
shares. Per run, simulated at 4x: main-chunk evaluation ≈ 45 ms, Zod
(remaining eager schemas plus Zod's own module setup) ≈ 35 ms, Zod's library
chunks ≈ 12 ms, the first date formatter's ICU load ≈ 15 ms where dates
show, router setup ≈ 5 ms; the rest is layout, style and parsing spread thin.
A light page lands at about the budget on a fast runner (members 149 ms at
benchmark index 3507) and well over it on a slow one (login 233 ms at 2450).
Passing on slow runners needs roughly half the shell's boot work: a smaller
main chunk, the remaining schemas built on first use, and non-visible shell UI
deferred. editor-watermark passed (136 ms) on a fast runner after #69.

**Runner speed decides most of the result (2026-12-03).** Fitting 50 paired
runs of five pages, log TBT against log benchmark index with a term per page:
TBT scales roughly as benchmarkIndex^-3, so a runner 20% slower gives about
70% more blocking, and the 2300–4350 range CI runners span moves the same page
about 7x. Building the mark and offline-store schemas on first parse moved TBT
by about −6% at equal runner speed, within noise. Further code changes of this
size cannot clear the budget on slow runners; how the gate samples runners is
an owner decision (STATUS.md, deploy blocker).

**Calibrated measurement (owner decision 2026-12-04, PLAN Q21).** The
mobile audit now measures each host with Lighthouse's own benchmark before
every trace (median of three) and sets the CPU slowdown to
`4 × measured index ÷ 2970`, where 2970 is the median benchmark index of 252
CI audit jobs in the seven Deploy runs of 2026-12-03/04 (1260 samples, range
2002–4532). Every runner therefore simulates the device a 4x slowdown gives on
the median runner; the budgets are unchanged. Each run's measured index and
multiplier are written to its diagnostics, and the summary states the
calibration.

To re-measure: rebase branch `diag/ci-traces` (it adds
`TRACE_DUMP_DIR` trace capture and limits the audit to chosen pages), dispatch
`audit-ui.yml` on it, build the same commit locally with
`npx vite build --sourcemap --outDir <scratch>` from a folder named
`watermark-pro` (the main chunk is named after the folder), and attribute CPU
samples inside tasks over 12.5 ms after `firstContentfulPaint`.

**Calibrated traces and branch `perf/mobile-tbt` (2026-12-04).** The first
calibrated audit (run 47379635078) failed nine pages on TBT: library 354,
bulk 326, video 319, documents 303, editor-watermark 276,
private-editor-empty 256, designer-new 175, members 172,
gallery-recent-thumbnails 159 ms. CPU traces of those pages (run
47412516419, branch `diag/tbt-traces`; the profiler roughly doubles TBT, so
use proportions) attributed the blocking to:

| Work                       | Pages                               | Notes                                                                                                                                                                   |
| -------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tool graph evaluation      | every tool page                     | one `evaluateModule` task of 35–80 ms for the 45–70 files a tool needs, about half of it native (module bodies compile when rolldown's strict-order wrappers first run) |
| Tool `modulepreload` links | every tool page                     | Vite's preload helper appended 60–70 links in the task that starts the lazy import, about 0.6 ms each                                                                   |
| Tool commit                | documents, designer, editor         | Radix presence checks (a forced style recalculation per tab panel), per-radio size observers (a forced layout and a synchronous re-render) and roving-focus collections |
| Synchronous query renders  | members, gallery, documents, editor | TanStack Query updates render synchronously; gallery's first number formatter costs 20–40 ms of locale data                                                             |
| Shell                      | all                                 | main- and route-chunk evaluation, the auth client loaded for the idle sync check (12–25 ms), first style and layout passes (15–25 ms), the first-use guidance popover   |

The branch links each tool's files eight per task and evaluates the tool in
stages, replaces Radix tabs and radio groups in the tool panels, and shows
the first results of those queries in React's background pass (CHANGELOG).
Audit run 47455800891 (commit 99b772f): library 149, bulk 116, documents
149, members 85, private-editor-empty 130 now pass; still over were
gallery 152, gallery-recent-list 172, gallery-recent-details 174,
gallery-recent-thumbnails 340, invitations 196, video 289 (and CLS 0.091),
designer-new 232 and editor-watermark 185. Several of those jobs ran on the
fastest runners, which looked like a calibration bias; a review of all 297
calibrated mobile jobs to run 47511991134
(docs/lighthouse/calibration-review-2026-12-05) found TBT ∝ index^0.23 ± 0.12
at equal page and code, close to flat (about +9% on a 4400 runner), while job
medians scatter by a factor of 0.70–1.38 regardless of runner speed. A page
therefore passes nine times in ten only at a typical TBT of about 110 ms.

The second round drops the Better Auth client from the idle sync check,
shows the invitations list and gallery usage in a background pass the
first time they arrive, and removes the video page's two layout shifts (the phone gutter
keyed to the studio, 0.015, and the media pool pushed down by the timeline,
0.077). Left after it: gallery's first number formatter (20–40 ms, one task;
avoiding it would change how sizes are worded), the video page's 18–22 ms
layout passes and its encoder probing (mediabunny evaluation and
`isConfigSupported`, 30–60 ms), and the first-use guidance popover (Radix
Popover with floating-ui, up to 80 ms profiled when it opens inside the
window).

Measurement run 47511991134 (commit bc8eab7, 15 mobile pages, median TBT in
ms; runs 47489378229 and 47491740224 of the same round in brackets): video
CLS is 0 in all five traces (0.292, 0.119). Within budget: invitations 57
(92, 76), members 61 (53, 36), audit 112 (88, 109), gallery-recent-details
129 (97, 165), designer-new 131 (65, 111), bulk 150 (196, 170). Still over:
private-editor-empty 155 (151, 145), gallery-recent-list 169 (118, 195),
library 171 (107, 202), account 200 (141, 186; LCP 2727, on the 2500 line in
all three runs), gallery-recent-thumbnails 216 (95, 200), documents 235
(142, 97), gallery 253 (168, 137), editor-watermark 256 (108, 195) and video
260 (180, 206). Only the video phone layout changed between the last two
runs, so the other pages' swings of up to 2x are job noise; the last four
ran on 4100–4300 runners (slowdown 5.5–5.8). The longest tasks in a video
trace are attributed to the main chunk (221 and 130 ms), the first-use
guidance chunk (135 ms) and no script (176 and 131 ms).

## 2. Defects and missing promised behaviour

- Error and limit messages are now worded in the interface language (2026-12-03): all 14 API envelope codes, 43 Better Auth codes the screens can reach (including the breached-password refusal), 15 app auth codes, 68 user-visible client throw sites and the offline status problems have `errors.*` keys in all 12 catalogues (`lib/error-keys.ts`, `lib/user-facing-error.ts`, `describeError`/`describeAuthError`). Still English: video export failures (they cross the video worker as strings), cloud-provider HTTP detail messages (`Could not save … (HTTP 403)`), the per-file bulk failure detail in the CSV report, the stored error text of a blocked offline operation, internal invariant throws, Worker-rendered **email** text, and any new server code until it gains a key (the server's English message is shown). The literal-string lint still skips `.ts`.
- URL import buffers up to 40 MB instead of streaming; rate limit is per IP, not per user.

## 3. Missing tests and evidence

- e2e: preset export/import, https-only URL import refusal, M12 mark-engine journey (curve, emboss, spacing, shape, frame, random), `locale.spec.ts` (switch, reload, RTL, axe).
- Unit/browser: share-target service worker, URL-import audit row holds hostname only, emboss/engrave pixels, shape preset save, non-default bulk metadata policy, OPFS watch folder, untranslated-English and label-length checks, logo background removal in a browser.
- Red drills never added: 4 for M15, 4 for M16, 4 for M12 (kerning, outline and the deferred features).
- Benchmarks: 500-photo throughput and peak memory, 60 s 1080p transcode under 2× real time, iPhone encode.
- Arabic Lighthouse; fresh English and Arabic screenshot set for the current UI.

## 4. Manual certification (owner or a real device)

- Whole-app contrast and keyboard review, 200% zoom (UI-07).
- Physical iPhone: video encode, swipe, dock layout. Android: share target and installed-app file handling.
- Offline update across two real deploys.
- Live Turnstile against current code; Google native Picker final check.
- Backup and restore rehearsal with real media in D1 and R2.
- Provider approvals: Microsoft publisher verification (needs Partner Center), Dropbox production approval.
- Per-language read-through; UX pass recorded in PLAN §8 for M12–M18.

## 5. Features not yet built

| Feature                                                                                          | State                                                                                                                                                 | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stripe billing and public plans                                                                  | Coded and partly tested on `codex/lumafoil-integration` (c358434 + uncommitted Starter tier)                                                          | Port feature by feature; renumber migrations from 0024 (0023 is taken on main; production is at 0017 with 0018–0023 pending); drop 0026/0026; dry-run 0029 against a production export; add an owner-only switch; landing page must not show prices while closed                                                                                                                                                                                   |
| Public self-sign-up                                                                              | Coded and gated off on the integration branch                                                                                                         | Port with billing                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Free/Starter media limits                                                                        | Partly coded, 3 failing cases unexplained                                                                                                             | Port after billing                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Account removal and personal cleanup UI                                                          | Ported 2026-12-04 to `feat/account-deletion` (self-service and administrator removal share one cleanup; billing closure dropped, main has no billing) | Merge; billing closure joins it when billing is ported                                                                                                                                                                                                                                                                                                                                                                                             |
| Upload byte/size validation, preset capacity, storage write fence, deploy `--prebuilt` hardening | Coded and tested on the integration branch                                                                                                            | Port                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Support tickets (with private GitHub sync), notifications, PDF signing/OCR                       | Patch backups only (`Lumafoil-checkpoints/2026-10-04-night`; newer copies in `2026-11-06-rescue/superseded-worktrees`)                                | Kept (PLAN §4 Q16): port after the launch blockers. Paid referrals wait until paid plans are open; AI support automation and donations are dropped                                                                                                                                                                                                                                                                                                 |
| Market gaps (competitor research §4.1)                                                           | Not scheduled                                                                                                                                         | Typed numeric placement, icon search, Shuffle, free character entry (cheap); TIFF/PSD, animated GIF, custom fonts, IPTC/ICC, encrypted PDFs with page ranges, passkeys/MFA (larger)                                                                                                                                                                                                                                                                |
| Video project save/load                                                                          | Documented as missing                                                                                                                                 | `docs/video-editor.md`                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Videos and PDFs in the saved gallery                                                             | Images only today (`PHOTO_CONTENT_TYPES`); the app tells people to download videos/PDFs or save them to a cloud drive                                 | Recommended 2026-12-01: one section for all finished work, renamed from "Watermarked Images" (e.g. "Watermarked Files") with All/Images/Videos/PDFs filters, not a separate videos section. Needs chunked direct-to-R2 uploads (Worker request cap ~100 MB), range-request streaming for playback and share links, device-made poster frames, video counted in plan storage (Free has no video) and backups covering it. After the launch blockers |

## 6. Documentation drift

Most drift was fixed on 2026-12-01 (see the CHANGELOG entry "Documentation
brought up to date"). Still open:

- PLAN.md §8 has no UX-pass or log entries after M11 (also §4 above).
- README has no bulk or metadata sections for the URL-import, share-target and
  watch-folder behaviour (SECURITY.md and the threat model now cover them).
- `docs/bundle/m19.md` is stale (last regenerated 2026-09-10); regenerate with
  `npm run bundle:report`.
- The M19 JSON ledger has no evidence entries for October work; it is bannered
  as historical rather than regenerated.
- `v2.0.0` is not tagged (PLAN §4 Q18).

## 6a. Scale and abuse readiness (hundreds to thousands of users)

Approved by the owner 2026-12-01, together with the saved-video plan (§5) and
the pricing defaults (yearly options, a small Free bulk trial).

Planning basis (2026-12-01, Cloudflare docs): R2's free allowance (10 GB-month,
1M Class A and 10M Class B operations) is per account, shared by every user;
beyond it Standard storage is about $0.015/GB-month, writes $4.50/M, reads
$0.36/M, no egress fees. D1 allows 10 GB per database on Workers Paid. Plan
caps in `src/shared/plans.ts`: Free 500 MiB, Pro 10 GiB, Team 25 GiB per
workspace; private grants 2 GiB. Worst case (every account full): 10,000 Free
accounts are about 5 TB (~$78/month, unfunded); 1,000 Pro about 10.7 TB
(~$160/month against $9,000 revenue). Typical use is a fraction of that.

| Item                                            | State                                                                                                                                                    | Next step                                                                                                                                                                                                                                                                           |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Per-workspace storage, seat and creation limits | Enforced on the server with reservations before R2 writes                                                                                                | Keep; add video to the same caps when the gallery takes video                                                                                                                                                                                                                       |
| Rate limits                                     | Workers rate-limit bindings (auth 10/min, API 120/min, import 10/min), some keyed by IP                                                                  | Key signed-in routes by account, not IP (carrier NAT and offices share addresses)                                                                                                                                                                                                   |
| Unfunded Free storage                           | No retention rule                                                                                                                                        | Warn inactive Free accounts at ~9 months; remove saved files (not the account) at 12 months                                                                                                                                                                                         |
| Public share links as free hosting              | Served through the Worker                                                                                                                                | Edge-cache public share images, per-link request limits, instant disable                                                                                                                                                                                                            |
| Illegal content and copyright                   | Admin ban and session revocation exist                                                                                                                   | "Report abuse" on share pages, takedown runbook, Cloudflare's free CSAM Scanning Tool; DMCA designated agent registration ($6 per 3 years) deferred by the owner (2026-12-01); build the report, takedown and repeat-infringer pieces so registering later is the only step left    |
| Tripwires (honeytokens)                         | None                                                                                                                                                     | Decoy share token, account email and invitation code that no one is ever given; any request for one alerts the admin console and can block the client. Detects link enumeration and copies of the database. Hidden form honeypots only if bots get past Turnstile; no decoy servers |
| Cost visibility                                 | None                                                                                                                                                     | Cloudflare usage notifications (free) for R2 and Workers thresholds                                                                                                                                                                                                                 |
| Backups at scale                                | Manual D1 export and Time Travel                                                                                                                         | Daily D1 export; 30-day object versioning or bucket locks instead of full R2 copies                                                                                                                                                                                                 |
| Audit log growth                                | Unbounded by design: kept for the life of the service (PLAN Q3), append-only in D1 (migration 0026), exportable as CSV/JSON; retention stated 2026-12-04 | Watch D1 size; if it nears the plan limit, archive old rows to R2 (export format exists) only after an owner decision and a privacy-notice change                                                                                                                                   |
| Public sign-up caps                             | 100/day, 10,000 total (integration branch)                                                                                                               | Revisit before opening public sign-up                                                                                                                                                                                                                                               |

## 6b. Upgrades waiting on upstream

- **Vitest 5** (and `@testing-library/jest-dom` 8, which requires it; Dependabot
  #63 closed 2026-12-03): `@cloudflare/vitest-pool-workers` 0.23.0, the newest,
  still requires Vitest ^4.1. Upgrade all three together once the pool supports
  Vitest 5.

## 6c. CI robustness

- On 2026-12-03 the Ubuntu apt mirror (`azure.archive.ubuntu.com`) took 20–24
  minutes to deliver the ~175 packages `npx playwright install --with-deps`
  needs (its index files stayed fast), so Quality and e2e jobs hit the
  30-minute limit before any test ran. #72 caches the browsers and those
  packages (setup went from 24 minutes to 52 seconds on a hit). A cache miss,
  after a runner image or lockfile change, still downloads once.
- If the mirror stays slow, running the jobs in Playwright's container image
  (`mcr.microsoft.com/playwright:<version>-noble`, pinned by digest) would
  remove the apt step, but conflicts with the pinned Chromium sandbox install,
  which expects a runner-owned browser and `sudo`.

## 7. Enhancements (agreed 2026-12-01, free versions only)

Research: market refresh, provenance/robust-mark/RAW survey and enterprise
security review, all 2026-12-01 (summaries in the session record; sources were
vendor pages, standards and papers, not hands-on product tests).

**Features**

1. Custom font upload (TTF/OTF/WOFF2) per workspace, with a licence acknowledgement.
2. Recipe presets: marks plus resize, format, rename pattern and frame in one preset (extends the preset file format).
3. IPTC/XMP rights metadata writer (creator, copyright notice, credit, rights URL, licensor) and the PLUS Data Mining reservation ("do not use for AI training", worded as a stated preference); TDMRep fields in PDF XMP. Warn when an input carries a C2PA manifest that re-encoding will drop.
4. Per-photo geometric warp randomisation in batches (Google, CVPR 2017: identical marks are removable across a collection; position jitter alone did not help).
5. Brand kit (name, handle, logos, colours, fonts) that fills starter templates.
6. One-tap moving video mark (corner hop) built on keyframe motion; social-size crop presets.
7. Watermarked share-link delivery: viewers get a burned per-share copy made in the browser; the clean original stays private.
8. Input formats: TIFF (utif2, MIT), PSD composite (ag-psd, MIT). Camera RAW shipped in #54 (FlashRaw); HEIC shipped 2026-12-03 (native decoder in Safari, libheif WASM elsewhere; owner chose to proceed despite the HEVC patent question).
9. Durable invisible mark (Adobe TrustMark, MIT) as an opt-in, lazily loaded spike: encoder needs a TypeScript port and the decoder model exceeds the 25 MiB asset cap, so feasibility is unproven. Keep the LSB mark, relabelled as a fragile tamper check.
10. Takedown evidence pack (original, timestamps, verify result, audit extract) without legal templates that would need review.

**Security, privacy and enterprise**

1. Better Auth to the newest eligible patch; ~~TOTP two-factor with backup codes~~ (shipped 2026-12-03) and ~~passkeys~~ (shipped 2026-12-04), both wired into the recent-credential proof.
2. ~~Sessions and devices screen (list, revoke one, revoke others).~~ Shipped 2026-12-03.
3. ~~Self-service account deletion, honouring sole-owner workspaces and R2 cleanup~~ (coded 2026-12-04, ported from the integration branch; administrator removal uses the same path) and ~~personal data export~~ (shipped 2026-12-04: one JSON file from Account settings).
4. ~~Privacy notice completed (controller, lawful bases, retention, rights, transfers, complaints route), subprocessor list, DPA template, "we do not sell or share" statement.~~ Written 2026-12-04 from a code audit (`docs/legal/privacy-inventory.md`, `docs/legal/dpa-template.md`). Still open: the controller's legal identity and the other owner inputs in PLAN.md §4 Q27; legal review of the notice and DPA (deferred until revenue); and two gaps the audit found: a scheduled purge of expired sessions that are never presented again, and the unused audit-log `ip_hash`/`user_agent` columns (write them with a stated retention, or drop them).
5. ~~Audit log: paging, CSV/JSON export, database append-only triggers, stated retention.~~ Done 2026-12-04 (migration 0026): cursor paging with action and date filters, streamed CSV/JSON export (owner/admin, recent sign-in, itself audited), D1 triggers refusing UPDATE/DELETE, retention stated in the privacy notice and the runbook.
6. ~~SBOM (CycloneDX) and build provenance attestations, OpenSSF Scorecard, dependency review~~ (built 2026-12-04, branch `ci/supply-chain`; the five new action pins must be on the live Actions allowlist before it merges, and attestations start with the next deploy). Signed commits: documented in the runbook, enforcement waits for the owner (PLAN §4 Q21); making dependency review a required check is PLAN §4 Q22.
7. External uptime check and alerting on free tiers; scheduled off-platform D1 export plus R2 copies with bucket locks; quarterly D1+R2 restore drill.
8. ~~Workspace policy to require two-factor~~ (coded 2026-12-04, PR #99: an owner or admin can require that members' sessions were signed in with a passkey or an authenticator or backup code, PLAN §4 Q28; the same PR adds a 30-day absolute session lifetime, Q26); locked brand presets (apply, not edit).
9. Separate keys for sessions, share links and token encryption, with rotation.
10. ~~OWASP ASVS 5.0 L2 self-assessment mapped to tests~~ (done 2026-12-04: [docs/assurance/asvs-5.0-l2.md](../assurance/asvs-5.0-l2.md), 88 Met / 96 Partly / 14 Not met / 55 Not applicable of 253, now 89 / 97 / 12 / 55 after the absolute session lifetime; its "Most important gaps" list is open work); ~~accessibility statement and self-written ACR (VPAT 2.5)~~ (done 2026-12-04: [statement](../assurance/accessibility-statement.md), [ACR](../assurance/acr-vpat-2.5.md), 45 of 56 A/AA rows Not evaluated). **Still open:** the WCAG 2.2 AA manual pass with VoiceOver, NVDA and TalkBack, together with UI-07 (§4); then update the ACR rows it decides.
11. ~~SLOs, severity levels, incident communication and postmortem templates; threshold alert email from the health cron~~ (done 2026-12-04: [SLOs and severities](../operations/slos.md), [incident response](../operations/incident-response.md), [postmortem template](../operations/postmortem-template.md); alert email in `src/worker/health-alert.ts`, on `main`, not yet deployed). **Still open:** nothing measures the objectives automatically (30-day figures are read from the Cloudflare dashboard by hand), and the alert is silent when the Worker, cron, R2 or email sending is down; item 7's outside uptime check covers that.
12. OIDC SSO with domain verification only when a team needs it (SAML deferred).

**Skipped on purpose:** "AI-proof" claims, anti-AI pixel cloaking, watermark removal, right-click blocking, our own reverse-image search, font-count races, self-signed Content Credentials, SCIM (needs interactive transactions D1 lacks), ISO 27001, SIEM streaming.

**Deferred until revenue:** third-party penetration test, SOC 2 Type II, C2PA conformance and trust-list certificate (signed Content Credentials), legal review of HEVC/HEIC licensing and takedown templates, paid monitoring or status tiers, Microsoft Partner Center fees if any arise.
