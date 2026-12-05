# Resume here

Last updated: 2026-12-04. **Update this file whenever work pauses or a PR
merges.** It is the entry point for people and AI agents picking the project
back up. Rules: [AGENTS.md](AGENTS.md). Open work and agreed enhancements:
[docs/plans/production-readiness.md](docs/plans/production-readiness.md).
Decisions and milestones: [PLAN.md](PLAN.md).

## Main and production

- **Release exception (2026-12-04, PLAN Q25):** the owner approved deploying
  past failed UI audits so invited testers can start; repository variable
  `UI_AUDIT_EXCEPTION_UNTIL` = 2026-12-11. CI gates still must pass. Mobile
  TBT (#91) and screenshot reliability continue; delete the variable once
  audits pass.
- `main` holds everything through #82 (passkeys for passwordless sign-in,
  migration 0025), #81 (CI: nearest browser cache restored on
  a miss), #80 (two-step sign-in with an authenticator app and backup codes,
  migration 0024), #79 (error and limit messages in all 12
  languages: `UserFacingError`, `error-keys.ts`), #77 (JPEG metadata read from the head only,
  Bulk's custom-adjustment count, 96 emoji), #76 (HEIC/HEIF photos in every
  browser: Safari's decoder, else libheif WASM in a worker), #78 (signed-in
  devices on the account page, with sign-out), #75 (mark and offline-store
  schemas built on first parse), #74 and #71 (docs), #73 (WebKit preview crash
  fixed: the preview sends the engine pixel data), #72 (CI caches browsers and their Ubuntu
  packages), #70 (shared preset-thumbnail renderer), #69
  (editor and video panels render after the canvas; auth client off the boot
  path), #68 (schemas built on first use), #67 (Prettier 3.10.1, superseding
  Dependabot #62),
  #66 (PDF previews drawn at preview size), the eslint-plugin-unicorn 80 upgrade
  (#65, superseding Dependabot #10), #61 (polish, translation and security batch),
  #54 (camera RAW input), #32 (Actions pins), #57 (iPhone CI shards), #49
  (mobile boot work) and #46 (dependency patches). `npm audit` reports 0
  vulnerabilities; 0 code-scanning and 0 Dependabot alerts are open.
- Milestones: M11–M18 implemented (latest tags `v1.9.0` and `v1.10.0`, both
  with GitHub releases); M19 in progress. `package.json` says 2.0.0, but no
  `v2.0.0` tag exists: it is tagged when certified and deployed (PLAN §4 Q18).
- Production (`lumafoil.com`): last deployed 2026-09-13 from source `172128c`.
  D1 is at migration 0017. Migrations 0018–0025 (0024: two-step sign-in, 0025:
  passkeys) are on `main` and pending in production. A dry run of 0018–0023
  against a production export passed on 2026-11-07. A private pre-merge record
  (export, bookmark, dry run) is kept outside the repository; see the
  runbook's "Next production deploy" checklist.
- So everything since September (private membership, recent credential proof,
  workspace capacity/seats/creation, Turnstile enforcement, multitrack video
  editor, camera RAW, HEIC, the device list, the December polish and security
  work) is on `main` but **not deployed**.

## Deploy blocker

Every push to `main` runs Deploy: CI, then the UI audit, then the deploy, which
stops unless every Lighthouse budget passes. Latest full audit (Deploy run
47094743458, 2026-12-03): desktop 36/36, mobile 23/36. Total Blocking Time over
150 ms is the only failing metric (150–546 ms on 13 app pages); where the time
goes and what to try next is in production-readiness §1a. Budgets are never
lowered.

#66 and #68–#70 cut main-thread work on the failing pages. Single audits used
to swing with CI runner speed (the same page measured 147–424 ms); since
2026-12-04 the mobile CPU slowdown is calibrated to the median CI runner
(PLAN Q21), so results no longer depend on which runner a job gets. The iPhone/iPad e2e flakes were a WebKit (Linux)
page crash, fixed by #73; CI setup is cached since #72.

The screenshot profiles of the same audit also failed intermittently (16 of 36
profile jobs in nine runs up to 2026-12-04). PR #97
(`fix/screenshot-audit-reliability`, open) fixes the two causes found:
the empty editor was captured while the editor was still loading (its loading
view was itself an axe failure), and Chromium never reports the end of a
worker script request whose worker was terminated first, so the settle guard
waited forever. A third failure remains open (4 of 36 profile jobs in nine
branch dispatches): within about 50 ms of a hard navigation, on a page the
offline service worker controls, the browser cancels a module load (or leaves
one unanswered), so a lazy import fails and the page shows the root error
("Failed to fetch dynamically imported module"). The cause is not proven: the
page requests no navigation of its own first, and the stall survives a reload,
which points at the request path (offline service worker, shared connections).
The same PR makes a failed module recover with one bounded reload from the
`/app` error screen and records the page's own navigations, Chromium's reason
for each failed load and each page error's class and module. Details in
CHANGELOG.md.

#91 (merged, live with Deploy 47526331962) works through the calibrated
failures. It moved desktop video's media and inspector panels to after the
viewer's first commit, which shifted the viewer in the desktop grid (CLS
0.092 in that Deploy's audit); `fix/video-desktop-cls` places the panels in
named grid areas and adds an e2e layout-shift check. Its last measurement
(run 47511991134, 15 mobile pages) had video CLS at 0 and invitations, members, audit, gallery-recent-details,
designer-new and bulk within 150 ms; private-editor-empty, the other gallery
and library pages, account, documents, editor-watermark and video are still
over (155–260 ms). A review of all calibrated jobs found the calibration
close to flat across runner speed and job-to-job noise of about ±30%, so a
page needs a typical TBT near 110 ms to pass reliably
(docs/lighthouse/calibration-review-2026-12-05, a proposal for the owner).
Further cuts follow in a separate PR.

From 2026-12-03 01:42 to the #32 merge, Deploy did not start at all
(`startup_failure`): a setup-node pin was missing from the Actions allowlist.
`test:ci` now checks every pin against `.github/repository-policy.json`.

## Open pull requests

- #84 `ci/supply-chain`: CycloneDX SBOM in CI, build provenance and SBOM
  attestations in Deploy, OpenSSF Scorecard, dependency review. Its five
  action pins are already on the live Actions allowlist (2026-12-04). Owner
  questions: signed commits (PLAN §4 Q23) and whether dependency review becomes
  a required check (Q24).
- #86 account deletion (honouring sole-owner workspaces, R2 cleanup).
- `docs/privacy-complete`: the completed privacy notice (production-readiness
  §7 security 4) in 12 languages, `docs/legal/privacy-inventory.md` and an
  unreviewed DPA template. Owner question: the controller's legal identity and
  related inputs (PLAN §4 Q27).
- #99 `feat/workspace-auth-policy`: workspace policy requiring two-step
  sign-in or a passkey, and a 30-day absolute session lifetime (migration
  0027, PLAN §4 Q26 and Q28).

Self-service account deletion (with the same cleanup for `/admin/remove-user`,
which closes a gap where administrator removal left the personal workspace and
its R2 files behind) is in PR #86.

The workspace sign-in policy (require two-step sign-in or a passkey) and a
30-day absolute session lifetime are in PR #99
(migration 0027, PLAN §4 Q26 and Q28). Next on the security list
(production-readiness §7): locked brand presets, separate keys (item 9).

Merging: branch rules require a pull request to be up to date with `main`
before it merges, and auto-merge is off by policy, so land one PR at a time
and update the next (`gh pr update-branch <n> --rebase`) after each merge.

## Unmerged work outside `main`

- Stripe billing, public self-sign-up, the Starter tier and upload hardening:
  branch `codex/lumafoil-integration` (worktree
  `../watermark-pro-integration`). Port feature by feature (production-readiness §5).
- Patch backups of older worktrees (billing, Stripe, PDF signing, support,
  notifications and others) live in the private `Lumafoil-checkpoints`
  directory, not in this repository.

## Binding owner decisions

- Paid plans (decided 2026-10-01) and public sign-up stay closed to outside
  users until the owner hand-tests the app and says to open them
  (2026-11-30). Billing must ship behind an owner-only switch.
- No spending until the product is profitable (2026-12-01): free tiers and
  licence-compatible open source only. Pen test, SOC 2, a C2PA certificate and
  paid legal review are deferred until revenue.
- Budgets are never lowered.
- The feature freeze is lifted: the owner agreed the enhancement list in
  production-readiness §7 on 2026-12-01.
- Camera RAW input (Canon, Nikon, Sony, Fujifilm and others) is required; it
  shipped in #54 (FlashRaw, on the device).
- Answered 2026-12-01 (PLAN §4 Q15–Q18): the $5/month Workers Paid plan stays;
  plans are Free / Starter $4 / Pro $9 / Team $24; support tickets and
  notifications are kept, paid referrals wait for open paid plans, AI support
  automation and donations are dropped; `v2.0.0` is tagged when certified and
  deployed.

## Local setup

- Node 24 (`.nvmrc`; `engines` requires >=24.15.0 with `engine-strict`),
  npm 11.10+, Python 3 on `PATH` (`test:assets`), gitleaks 8.30.1, actionlint
  1.7.12, Semgrep 1.174.0.
- `npm ci`, `cp .dev.vars.example .dev.vars` (set `BETTER_AUTH_SECRET`),
  `npm run db:migrate:local`, `npm run dev`. Dev and preview both serve
  `http://localhost:5273`.
- Gates: `npm run quality`, `npm run test:e2e`, `npm run security:sast`,
  `npm run audit:lighthouse` (desktop) and
  `npm run audit:lighthouse -- m19 mobile` (the release blocker).
