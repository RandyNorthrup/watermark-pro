# Resume here

Last updated: 2026-12-01. **Update this file whenever work pauses or a PR
merges.** It is the entry point for people and AI agents picking the project
back up. Rules: [AGENTS.md](AGENTS.md). Open work and agreed enhancements:
[docs/plans/production-readiness.md](docs/plans/production-readiness.md).
Decisions and milestones: [PLAN.md](PLAN.md).

## Main and production

- `main`: `47253c2` (PR #48), on top of PR #47, which closed every scan
  finding. `npm audit` reports 0 vulnerabilities; 0 code-scanning and 0
  Dependabot alerts are open.
- Milestones: M11–M18 implemented (latest tags `v1.9.0` and `v1.10.0`, both
  with GitHub releases); M19 in progress. `package.json` says 2.0.0, but no
  `v2.0.0` tag exists: it is tagged when certified and deployed (PLAN §4 Q18).
- Production (`lumafoil.com`): last deployed 2026-09-13 from source `172128c`.
  D1 is at migration 0017. Migrations 0018–0023 are on `main` and pending in
  production; a dry run against a production export passed on 2026-11-07. A
  private pre-merge record (export, bookmark, dry run) is kept outside the
  repository; see the runbook's "Next production deploy" checklist.
- So the October work (private membership, recent credential proof, workspace
  capacity/seats/creation, Turnstile enforcement, multitrack video editor,
  security fixes #40/#47) is on `main` but **not deployed**.

## Deploy blocker

Every push to `main` runs Deploy, which stops at the UI audit until every
Lighthouse budget passes. Last full audit: desktop 36/36, mobile 19/36 (Total
Blocking Time above 150 ms on app pages; CI runner speed varies a lot).
Budgets are never lowered. PR #49 is the current attempt.

## Open pull requests

| PR                              | What                                                                                                                                                        |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #49 `perf/mobile-boot`          | Boot and LCP work for mobile; 8 drifted red drills re-anchored, then a full red-drill run went 94 of 94 red (`docs/red-drill/2026-12-01.md` on that branch) |
| #50 `fix/account-locale`        | Applies the saved account language at sign-in                                                                                                               |
| #51 `docs/production-readiness` | Production readiness backlog and this documentation refresh                                                                                                 |
| #10, #11, #31, #32, #46         | Dependabot updates (#41 and #44 are closed)                                                                                                                 |

## Unmerged work outside `main`

- Stripe billing, public self-sign-up, the Starter tier, account removal and
  upload hardening: branch `codex/lumafoil-integration` (worktree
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
- Camera RAW input (Canon, Nikon, Sony, Fujifilm and others) is in scope; not built.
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
