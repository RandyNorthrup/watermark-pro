# Resume here

Last updated: 2026-12-09. **Update this file whenever work pauses or a PR
merges.** It is the entry point for people and AI agents picking the project
back up. Rules: [AGENTS.md](AGENTS.md). Open work and agreed enhancements:
[docs/plans/production-readiness.md](docs/plans/production-readiness.md).
Decisions and milestones: [PLAN.md](PLAN.md).

## Main and production

- **Production (`lumafoil.com`) is live on `main` (`100db10`, Deploy run
  `48403962167`, 2026-12-09) — 89/89 jobs green with zero failures.**
  - 9/9 CI gates (`Quality gates`, Semgrep, Playwright + axe on desktop,
    iPhone, iPad, Android)
  - 36/36 desktop Lighthouse audits (Perf >= 95, Acc 100, BP 100, CLS <= 0.02,
    LCP <= 2500 ms)
  - 36/36 calibrated mobile Lighthouse audits (Perf >= 90, Acc 100, BP 100,
    TBT <= 150 ms, CLS <= 0.02, LCP <= 2500 ms)
  - 4/4 screenshot profiles (`desktop`, `tablet`, `phone`, `android` in `en`
    and `ar`, light and dark)
  - `Migrate and deploy` succeeded; D1 is at migration `0028_locked_presets.sql`.
  - Live production verification on `https://lumafoil.com`: `/api/health`
    returns `{"status":"ok","environment":"production"}` and
    `POST /api/auth/sign-in/email` with an invalid Turnstile token returns
    `HTTP 403 VERIFICATION_FAILED` (confirming the `workerd` `redirect: 'manual'`
    Turnstile fix from #133 is live).
- **Temporary UI-audit exception closed (2026-12-09):** repository variable
  `UI_AUDIT_EXCEPTION_UNTIL` has been deleted now that Deploy `48403962167`
  passed 89/89 jobs cleanly. Never merge to `main` while a Deploy run is in
  flight: the source guard refuses an outdated commit at the end, which wastes
  the run.
- **Live on `lumafoil.com` (2026-12-05 through 2026-12-09):** two-step sign-in
  with authenticator app and backup codes (#80), passkeys (#82), personal data
  export (#83), supply-chain SBOM and attestations (#84), account deletion
  (#86), calibrated mobile Lighthouse (#87), operations and assurance documents
  with the health alert email (#88), security hardening (#90), paged and
  exportable append-only audit log (#95), completed privacy notice naming
  TechIT as operator and controller (#96, #98), screenshot-audit reliability
  (#97), workspace strong-sign-in policy + 30-day absolute session lifetime
  (#99), locked brand presets (`0028_locked_presets.sql`), scheduled expired
  session purge (`cleanupExpiredSessions`), production Turnstile `workerd`
  Siteverify fix (#133), request-ledger browser test synchronization (#134),
  and mobile main-thread / CLS optimization across editor, designer, members,
  and library (#91, #131, #132, #135).
- **Milestones:** M11–M18 implemented (latest tags `v1.9.0` and `v1.10.0`);
  M19 automated performance/accessibility/security/screenshot gates are all
  green (`48403962167`) and `docs/bundle/m19.md` is refreshed (`/app/*` shell
  139.2 kB / 140.0 kB gzip). `package.json` is `2.0.0`; `v2.0.0` is ready to
  tag and release once this certification docs PR passes a clean no-exception
  Deploy. Remaining manual M19 checklist items (physical-device matrix,
  two-deploy offline update check, red drills, and manual screen-reader pass)
  stay honestly unchecked in `PLAN.md` §6.
- Email (2026-12-05): `support@lumafoil.com` is a Microsoft 365 shared mailbox
  (sign-in blocked, one delegate); `privacy@`, `security@`, `abuse@` and
  `postmaster@` deliver to it (`docs/verification/m19/domain-migration.md`).

## Release blocker status

- **UI audits: CLEARED (2026-12-09).** Deploy `48403962167` (`100db10`) passed
  all 36/36 desktop Lighthouse audits, all 36/36 calibrated mobile Lighthouse
  audits, and all 4/4 screenshot profiles with zero lowered budgets.
  `UI_AUDIT_EXCEPTION_UNTIL` has been removed.
- **Calibration noise note:** A review of 297 calibrated jobs
  (`docs/lighthouse/calibration-review-2026-12-05`) found job-to-job noise of
  about ±30%. **Owner decision still open:** whether to keep single-job runs or
  add multi-job medians (PLAN §4 Q21).

## Open pull requests

- **#116 (`feat/api-v1-and-tokens`):** Pro/Team Public REST API (`/api/v1/*`),
  scoped API tokens (migration `0029_api_tokens.sql`), Workspace "API & Agents"
  UI (`/app/api-access`, all 12 locales), and local stdio MCP server
  (`packages/lumafoil-mcp/`, `@lumafoil/mcp`), strictly behind owner-only
  switch `API_ACCESS_ENABLED=false`. Rebase onto `main` after `v2.0.0` release;
  remember `wrangler secret put API_TOKEN_SECRET --env production`.
- **#94 (Dependabot):** `minimatch` `11.0.9` -> `11.0.10` (resolves Dependabot
  low alert #61). Rebase and merge after `v2.0.0`.
- **#126 (Dependabot):** `patch-updates`. Rebase, verify peer ranges, and merge.
- **#127 (Dependabot):** `@cloudflare/vite-plugin` `1.70.2`. Rebase, verify peer
  ranges, and merge.

Merging: branch rules require a pull request to be up to date with `main`, and
auto-merge is off by policy, so land one PR at a time and update the next
(`gh pr update-branch <n> --rebase`) after each merge.

## Next (production-readiness §7)

- Merge PR #116 (API & MCP behind `API_ACCESS_ENABLED=false`) and Dependabot
  PRs #94, #126, #127.
- Port Stripe billing, public self-sign-up, Free/Starter media limits, and
  preset capacity/upload hardening from `codex/lumafoil-integration`
  (`../watermark-pro-integration`) strictly behind owner-only switches (renumber
  migrations to `0030`+ after #116's `0029_api_tokens.sql`).
- Separate keys for sessions, share links and token encryption with rotation
  (item 9, needs production secrets); external uptime check, off-platform D1/R2
  backups and quarterly restore drill (item 7, free tier needed); drop or
  populate unused `audit_log.ip_hash`/`user_agent` columns; remaining ASVS
  gaps; manual screen-reader pass (owner; cannot be automated). Owner questions
  open: PLAN §4 Q23 (signed commits), Q24 (dependency review as a required
  check) and Q27 (controller's legal name, address and related inputs; TechIT
  is named).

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
