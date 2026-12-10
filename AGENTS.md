# Agent instructions — Lumafoil

These rules apply to every AI coding agent and every human contributor. They
are project-local; never modify global agent memory, IDE settings, or
machine-wide instructions from this repository.

## Read first

1. `STATUS.md` — where the project stands right now: main and production,
   the deploy blocker, open PRs, where unmerged work lives, binding owner
   decisions and local setup. Update it whenever work pauses or a PR merges.
2. `docs/plans/production-readiness.md` — the single backlog of open work and
   the enhancements the owner agreed on 2026-12-01.
3. `PLAN.md` — decisions, open questions (§4), milestones, certification
   checklists, tracked escape hatches. A milestone is not done until its
   checklist is green.
4. `CHANGELOG.md` — what actually shipped. Update it in the same change as the
   code.
5. `SECURITY.md` — controls the project commits to.

## Workflow

- M11–M18 were worked in the order given in `PLAN.md` §6 and are implemented;
  M19 is the open milestone. Take work from
  `docs/plans/production-readiness.md`. The owner lifted the feature freeze on
  2026-12-01 by agreeing its §7 enhancement list. Never tick a certification
  box or call a milestone certified without the evidence its checklist names.
- Before adding a dependency: check its peer ranges against what is installed
  (`npm info <pkg> peerDependencies`), pin the exact version, and record the
  decision in `PLAN.md` §3.1 with the source of the verification.
- Run `npm run quality` before declaring anything done. Run `npm run test:e2e`
  and `npm run security:sast` for UI and security-relevant changes, and
  `npm run audit:lighthouse` (desktop), `npm run audit:lighthouse -- m19 mobile`
  (the current release blocker) plus `npm run audit:screenshots` when
  certifying UI work.
- Never pass `--legacy-peer-deps`, never use `--no-verify`, never lower a
  coverage threshold or disable a rule to get green. Fix the code.
- If a gate cannot run on your machine, say so explicitly. A gate reported as
  passing when it was never executed is the single failure this project is
  designed to prevent.

## Environment and binding decisions

- Run local gates under Node 24 (`.nvmrc`; `package.json` `engines` requires
  > =24.15.0 and `.npmrc` sets `engine-strict`). `npm run quality` also needs
  > Python 3 on `PATH` (`test:assets`), gitleaks 8.30.1 and actionlint 1.7.12;
  > `npm run security:sast` needs Semgrep 1.174.0.
- `vite dev` and `vite preview` serve `http://localhost:5273`, the only origin
  the same-origin guard accepts locally.
- Binding owner decisions (details in `STATUS.md` and `PLAN.md` §1/§4): paid
  plans and public sign-up stay closed to outside users until the owner has
  hand-tested the app and says to open them, behind an owner-only switch
  (2026-11-30); no spending until the product is profitable, so free tiers and
  licence-compatible open source only (2026-12-01); budgets are never lowered.

## UI invariants

- Scrolled workspace content must stop painting and receiving pointer input above
  the retained application header, on desktop and touch layouts. Clip the content
  region below the header; translucent chrome does not satisfy this requirement.
- Canvas editing toolboxes stay on the right in Images, Documents and Video.
  Preserve this placement during layout and navigation changes.
- Desktop (`>= 1024px`) shows the full persistent glass sidebar expanded by
  default with an explicit collapse/expand toggle; mobile and tablet (`< 1024px`)
  keep navigation collapsed behind the themed slide-out drawer (plus bottom tab
  bar on phones) to conserve canvas space.
- Every workspace surface, sidebar, menu, and editor panel inherits Lumafoil's
  theme tokens (`--surface`, `--ink`, `--line`, `--color-brand-*`, glass chrome);
  do not override palette variables per feature.

## Failed CI and implementation reassessment

- After three failed CI runs on a PR, stop the incremental patch/push loop.
  Review the complete change, its interfaces, latest failures, upstream behavior
  and whether the tests prove the requested behavior. Changing a commit does not
  reset the failure count.
- Before another CI attempt, record the proven root cause, unnecessary complexity
  to remove, one coherent corrective change and its regression proof in the
  verification receipt. For a CI-only failure, document the matching reproduction
  and why the next attempt tests that cause. Do not repeat a known external gate
  failure while its dependency or external state is unchanged.
- Prefer existing interfaces and one authority for each state. Add an abstraction
  only when it removes real duplication or protects a named invariant. Test the
  actual integration and meaningful negative cases instead of duplicating the
  implementation in a simulated model.
- Parallel agents may investigate independent boundaries. Freeze feature expansion
  when shared contracts diverge; agree the contract and verify combined source
  before adding another layer or reporting readiness.

## Code standards (enforced by the gates)

- **Constants:** no unexplained magic numbers, strings, booleans, or timeouts.
  Tunables live in `src/shared/constants.ts`, in a feature's own
  `src/shared/<feature>/constants.ts` when only that feature uses them (so they
  stay out of the application shell: `video`, `cloud`, `camera`), or in typed
  config objects. Idiomatic literals (`0`, `1`, `-1`, `2`, `100`, empty collections, index `0`) are fine.
- **Dead code:** none. No commented-out code, unused exports, unused files,
  unused dependencies, or stale configuration. knip, tsc, and ESLint enforce
  this; do not add ignore entries to satisfy them without a written reason.
- **Honesty:** no silent fallbacks, placeholder implementations, or mock data
  outside `*.test.ts`, `e2e/`, and named fixtures. A function that cannot do
  its job throws or returns a typed error; it never returns an empty success.
- **Escape hatches:** no `any`, no `!`, no `@ts-ignore`, no blanket
  `eslint-disable`. A `@ts-expect-error` or targeted rule suppression needs an
  inline reason and a row in `PLAN.md` §9.
- **TypeScript:** `erasableSyntaxOnly` is on — no enums, namespaces, or
  parameter properties. Use `as const` objects and literal unions.
- **Imports:** type-only imports use `import type`; externals first, then one
  block of project-local imports, alphabetised (ESLint auto-fixes).
- **Shared code:** `src/shared` compiles under both DOM and Workers libraries
  and must not reference `window`, `document`, or Workers bindings.
- **Naming:** kebab-case file names except TanStack route files
  (`__root.tsx`, `$id.tsx`), which follow the router convention.
- **Formatting:** Prettier owns formatting. Never fight it with lint rules.

## Testing rules

- New behaviour ships with tests that fail without the change.
- Assert behaviour, not downstream symptoms. Give assertions a case that must
  come back negative so a broken check is distinguishable from a passing one.
- API routes get positive and negative tests per role: owner, admin, editor,
  viewer, non-member, anonymous. The Node harness in `src/worker/test-support`
  runs real Better Auth on the memory adapter; use it rather than mocking auth.
- Coverage thresholds (lines 90, statements 90, functions 90, branches 85) are
  load-bearing. If a branch is unreachable, delete it rather than lowering the
  bar.
- Worker code is unit-tested in Node (`*.test.ts`) for coverage and
  integration-tested in workerd (`*.workers.test.ts`) for binding wiring.
- UI changes: run Playwright with axe; zero violations is the bar.

## Security rules

- Validate every input at the boundary with a Zod schema from `src/shared`.
- Never trust client-supplied MIME types, sizes, or IDs; check on the server.
- Never log secrets, tokens, or full request bodies.
- Every response carries the security headers; API responses use the locked
  policy in `src/worker/index.ts`, static responses use `public/_headers`.
  Keep the two in sync when adding origins.
- Secrets go in `.dev.vars` locally and `wrangler secret put` in production.
  `.dev.vars.example` must list every variable the Worker reads.
- Pin everything: npm versions exact, GitHub Actions by commit SHA, container
  images by digest.

## Documentation rules

- `README.md` contains only commands that have been run successfully and
  features that exist. No aspirational claims.
- `CHANGELOG.md` records what happened, including fixes to mistakes made
  earlier in the same milestone.
- `PLAN.md` is updated whenever a decision, assumption, or open question
  changes. Convert relative dates to absolute ones.
- Comments explain why, not what. Keep JSDoc on exported symbols.

## Communication

- Status updates: short and direct. Documentation, comments, commit messages,
  and `PLAN.md` rationale: complete and thorough. Brevity applies to chat only.
- Commit messages follow Conventional Commits and explain the why when it is
  not obvious from the diff.
