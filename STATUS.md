# Resume here

Last updated: 2026-12-05. **Update this file whenever work pauses or a PR
merges.** It is the entry point for people and AI agents picking the project
back up. Rules: [AGENTS.md](AGENTS.md). Open work and agreed enhancements:
[docs/plans/production-readiness.md](docs/plans/production-readiness.md).
Decisions and milestones: [PLAN.md](PLAN.md).

## Main and production

- **Production (`lumafoil.com`) was deployed again on 2026-12-05** after
  nearly three months; the first deploy since 2026-09-13. Deploy runs
  47481598833 (main through #95, D1 migrations 0018–0026), 47494028710
  (#99, migration 0027) and 47512036606 (#97) each passed every CI gate
  (quality, Semgrep, end-to-end and axe on desktop, iPhone, iPad and Android)
  and deployed. Run 47526331962 deployed #91 and #98. D1 is at migration 0027. A production export and Time Travel bookmark were taken before each
  schema change and every migration was dry-run against a copy of production
  first; the private record is in `Lumafoil-checkpoints` (runbook "Database
  backup and restore").
- **Release exception (PLAN §4 Q25):** the owner approved deploying past
  failed UI audits so invited testers can start. Repository variable
  `UI_AUDIT_EXCEPTION_UNTIL` = 2026-12-11; the deploy job still requires every
  CI gate and accepts only a measured UI-audit failure (`audits_ran`). Delete
  the variable once the audits pass. Never merge to `main` while a Deploy run
  is in flight: the source guard refuses an outdated commit at the end, which
  wastes the run (it happened once, run 47468802653).
- **Live since 2026-12-05**: two-step sign-in with an authenticator app and
  backup codes (#80), passkeys (#82), personal data export (#83), supply-chain
  SBOM and attestations (#84), account deletion (#86), calibrated mobile
  Lighthouse (#87), operations and assurance documents with the health alert
  email (#88), security hardening (#90: token endpoints disabled, ID-token
  sign-in off, display names sanitised in email, page titles), the paged and
  exportable append-only audit log (#95), the completed privacy notice (#96,
  #98: TechIT named as operator and controller), screenshot-audit reliability
  with a one-time reload when a lazy module fails (#97), the workspace
  strong-sign-in policy bound to how the session signed in plus a 30-day
  absolute session lifetime (#99), mobile main-thread cuts (#91), and everything merged since September (private membership, recent
  credential proof, workspace capacity, Turnstile, the multitrack video
  editor, camera RAW, HEIC, the device list, translated errors).
- Milestones: M11–M18 implemented (latest tags `v1.9.0` and `v1.10.0`); M19
  in progress. `package.json` says 2.0.0; `v2.0.0` is tagged when certified
  and deployed (PLAN §4 Q18), which still needs the UI audits to pass.
- Email (2026-12-05): support@lumafoil.com is a Microsoft 365 shared mailbox
  (sign-in blocked, one delegate); privacy@, security@, abuse@ and
  postmaster@ deliver to it (`docs/verification/m19/domain-migration.md`).

## Release blocker: UI audits

Lighthouse budgets are never lowered. Mobile Total Blocking Time (budget
150 ms) is the remaining failure. After #91 the latest 15-page measurement
(run 47511991134) had invitations, members, audit, gallery-recent-details,
designer-new and bulk within budget and private-editor-empty, the other
gallery and library pages, account (TBT, and LCP near 2500 ms), documents,
editor-watermark and video over (155–260 ms). Mobile video CLS is 0; desktop
video's CLS regression from #91 (0.092 in Deploy 47526331962; budget 0.02) and
the tour invitation overlapping the phone tab bar were fixed in #101, and the
WebKit account-deletion redirect race was fixed in #102 (both merged on
2026-12-05, deploying with this refresh). All four screenshot profiles passed
in Deploy 47526331962, the first full pass since #97. Where the time goes is in
production-readiness §1a; the next cuts (first-use guidance, main chunk
evaluation) continue on `perf/mobile-tbt-2`.

A review of 297 calibrated jobs (docs/lighthouse/calibration-review-2026-12-05)
found the calibration close to flat across runner speed and job-to-job noise
of about ±30%, so a page needs a typical TBT near 110 ms to pass reliably.
**Owner decision pending:** whether to reduce noise with more traces per page
or a median across more than one job (both cost CI minutes); the calibration
itself stays (PLAN §4 Q21).

Screenshot profiles: #97 fixed two causes. A third remains open and rare: just
after a full navigation on a page the offline service worker controls, the
browser cancels a module load or leaves it unanswered; the stall survives a
reload, which points at the request path. #97's bounded reload covers users;
the root cause is still to be found.

## Open pull requests

- #94 (Dependabot) minimatch 11.0.10 fixes a low-severity advisory. It merges
  on or after 2026-12-07, when the release is seven days old (`.npmrc`
  `min-release-age=7`).

Merging: branch rules require a pull request to be up to date with `main`, and
auto-merge is off by policy, so land one PR at a time and update the next
(`gh pr update-branch <n> --rebase`) after each merge.

## Next (production-readiness §7)

Locked brand presets; separate keys for sessions, share links and token
encryption with rotation (item 9, needs production secrets); an external
uptime check, off-platform D1/R2 backups and a quarterly restore drill
(item 7, free tier needed); the remaining ASVS gaps; a manual screen-reader
pass (owner; cannot be automated). Owner questions open: PLAN §4 Q23 (signed
commits), Q24 (dependency review as a required check) and Q27 (the
controller's legal name, address and related inputs; TechIT is named).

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
