# SECURITY.md receipts, 2026-10 to 2026-11 (historical)

Historical — moved verbatim out of `SECURITY.md` on 2026-12-01 so the policy
describes controls rather than CI runs. Nothing below is current: the
dependency status as of 2026-12-01 is in [SECURITY.md](../../SECURITY.md)
(`npm audit` 0 after PR #47), and the video restack and human-verification
work it mentions merged as `ff40994` and PR #20. The wording is unchanged;
Prettier reflowed the list fragment, and its two receipt links were made
relative to this file.

## Dependency audit section (as of 2026-11-06)

Main `7c2ee21` failed the full `npm audit --audit-level=high` gate with 35
findings, including Better Auth GHSA-965c-763c-88jm (critical) and
GHSA-r4xp-prcw-77qf (high). Both require the Magic Link or OAuth Proxy plugin,
which this app does not enable. Zod GHSA-mrhx-c7xc-m3w5 was reachable: Zod
validates every API input. The remediation in `PLAN.md` §3.1 upgrades the
affected packages; the full gate passes with 17 moderate findings, all in
development tooling. The full gate, including development dependencies, stays
the release requirement. The paragraphs below are historical.

## Historical dependency blocker and video-restack note (2026-10-02 to 2026-10-04)

The required full dependency audit rejected GHSA-vfj7-8cjw-p6xm
([GitHub advisory](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm)), a stack-exhaustion
availability vulnerability affecting `braces` through 3.0.3. The installed path is
Stylelint 17.15.0 → micromatch 4.0.8 → braces 3.0.3 at that checkpoint. At verification, the latest
braces registry release was still 3.0.3, no patched version was listed, and latest
Stylelint 17.16.0 still depended on micromatch 4.0.8. These are development-tool
findings; a separate production-only audit returned zero findings. That narrower
result does not satisfy or replace the full release gate. No advisory waiver,
forced downgrade or dependency substitution was applied at that checkpoint. See the
[release-blocker receipt](../verification/m19/release-blockers-2026-10-02.md).

The current main-based source retains the exact official Stylelint archive
`12c034f5db042b474126b36231bd4ffe0ccc6e8d`, its reviewed lock graph and existing
CSS controls. That remediation removes the affected chain; the current auth
base's full quality/audit passed. This video restack's fresh normal installation
reports zero audit findings, and scoped static/vendor checks pass. Native,
complete quality, security/device and release certification remain required.
Historical failures do not replace those gates.
See the [remediation receipt](../verification/m19/stylelint-main-audit-remediation-2026-10-03.md).

## Human verification CI receipt (2026-10-01)

use the strict credential limiter. Runtime source `b908155` passed full hosted
quality, SAST and the 136-journey four-device Playwright/axe matrix; local
challenge cases and viewed English/Arabic light/dark auth captures passed.
Live-provider verification and complete M19 release certification remain open.
