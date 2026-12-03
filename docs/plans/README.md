# Feature plans M11–M19: how to work them

These documents were written for an implementing agent that has not seen this
repository before (originally Claude Code on Randy's Windows workstation; the
workstation is now macOS, so Windows-specific notes below are historical). Read
them in this order: `STATUS.md`, `AGENTS.md`, `CLAUDE.md`, `PLAN.md` §1–§5 and
§7, this file, then the milestone you are on. M11–M18 are implemented and M19
is in progress; open work is in `docs/plans/production-readiness.md`. Every milestone here has
one file, `docs/plans/mNN-*.md`, that is the full specification: behaviour,
data model, algorithms, files, tests, red drills, docs, security notes and
the certification checklist. `PLAN.md` §6 carries the short entry and the
tick-boxes; tick them there.

Goal of the whole series (Randy, 2026-09-06): implement every feature the
market research in `docs/competitor-research.md` found missing, then exceed
the competitors, then and only then do the performance milestone (M19), so
nothing is optimised twice. Pricing was out of scope when this series was
written; the owner later decided on paid plans (PLAN.md, 2026-10-01, see
`docs/plans/public-billing.md`), kept closed to outside users until the owner
has tested by hand. What remains open across every milestone, and the agreed
enhancements, are tracked in `docs/plans/production-readiness.md`.

## Precedence: research beats older plan text

Parts of `PLAN.md` were written before the market research and before
this series. Where an older statement in `PLAN.md` (a "not planned" line,
an "out of scope" note, a budget, an assumption in §2) conflicts with a
finding in `docs/competitor-research.md` or with one of these specs, the
newer finding wins: schedule the feature, do not cite the old line. Any
research done later (the M19 re-check, or a check you run yourself when a
spec looks out of date) supersedes these specs in the same way; record the
supersession in `PLAN.md` §8 or §4 so the trail is visible. The same rule
applies to vendor facts in the specs (package versions, CLI flags, picker
scopes): they were verified on 2026-09-06 and must be re-verified against
the vendor's current documentation on the day you use them.

## Simple by default

Randy's standing requirement: feature-rich, but simple and not hard to
learn. Every milestone is held to this, and the certification checklist of
every milestone includes the "UX pass" below.

- The three-step path never grows: open a photo (or photos) → pick a
  preset → export. Every new capability sits beside that path, never in it.
- Defaults that work untouched: smart placement, auto contrast, strip
  metadata, original size, the first preset. A user who touches nothing
  gets a good result.
- Progressive disclosure: a panel shows its primary controls; everything
  else is under a "More" disclosure (`<details>`-style, remembered per
  panel in `localStorage`) or a secondary tab. On a phone, at most seven
  controls are visible in a panel above the fold.
- One primary action per screen (the filled rose action button, `#A94965`; purple was rejected, see `docs/brand.md`); secondary
  actions are outlined or ghost; destructive actions are confirmed.
- Plain words. Labels are nouns or verbs a photographer would use
  ("Straighten", "Frame", "Keep camera data"); each new control has a
  one-line hint beneath it when its effect is not obvious; no jargon in
  the UI ("EXIF" only inside the hint, never as the label).
- Empty states say what to do next (as the library does today); errors say
  what happened and what to do, never a code.
- No new top-level navigation beyond what a spec names (Video, Documents).
  Small features live inside the tool they belong to (Verify sits in the
  gallery and in the export hint, not in the sidebar).
- Consistency: reuse `ui/*` primitives and the existing panel layouts;
  the same control looks the same in the editor, the designer and bulk.
- UX pass (in every checklist): open every changed screen at 390 px and
  1440 px in the milestone's screenshots and confirm the points above;
  write one sentence per screen in `PLAN.md` §8 under "UX pass"; fix before
  certifying. A control that needed explaining in that sentence gets its
  hint or goes under "More".

## Order and dependencies

| Milestone | Title                                             | Depends on | Spec                             |
| --------- | ------------------------------------------------- | ---------- | -------------------------------- |
| M11       | Photo adjustments and orientation                 | —          | `m11-photo-adjustments.md`       |
| M12       | Mark engine: arc text, effects, shapes, borders   | M11        | `m12-mark-engine.md`             |
| M13       | Metadata: EXIF tokens, keep/strip policy, DPI     | M11        | `m13-metadata.md`                |
| M14       | Bulk power: per-photo override, folders, renaming | M11, M13   | `m14-bulk-power.md`              |
| M15       | Preset files, logo tools, invisible mark          | M12, M13   | `m15-presets-logos-invisible.md` |
| M16       | Import and share surfaces                         | M14        | `m16-import-and-share.md`        |
| M17       | Video and PDF watermarking                        | M12, M13   | `m17-video-and-pdf.md`           |
| M18       | Localisation                                      | all above  | `m18-localisation.md`            |
| M19       | Performance and production hardening              | all above  | `m19-performance.md`             |

Do them in this order. Certify each (its checklist in `PLAN.md`) before
starting the next. Where a spec says "ask Randy", stop and ask in one line;
everything else is yours to decide within the spec.

Vendor accounts: Randy has accounts with Google, Microsoft and Dropbox and
expects the OAuth applications to be registered by you (M16). Use an available
vendor CLI or the configured browser tools for providers that require a web
console. Client identifiers are public identifiers, but credentials and API-key
values stay out of repository source and chat. Store local values in ignored
configuration and deployed credentials in encrypted Worker bindings. A browser
Picker key is restricted by API and referrer and delivered to the browser at
runtime; its visibility there does not justify committing it. Prefer the
provider's supported browser flow, including PKCE and official pickers, without
introducing a browser-held client secret.

## The loop for one milestone

1. Read the spec end to end. List the constants it names; they go in
   `src/shared/constants.ts` (shared), `src/shared/watermark.ts` (spec
   schema limits) or a module-level `const` with a doc comment (module-local).
2. Dependencies first. For each new package: `npm info <pkg> version
peerDependencies license`, confirm the peer range against what is
   installed (`npm ls <peer>`), install with an exact pin (`npm install
<pkg>@<version> --save-exact`), and add the row to `PLAN.md` §3.1. Never
   `--legacy-peer-deps`. `min-release-age=7` in `.npmrc` will refuse a version
   younger than a week; take the previous one and note it.
3. Schema and shared types, with backward compatibility: every new field on
   a stored shape (`watermarkSpecSchema`, `EditorDocument`, bulk settings)
   gets a `.default(...)` or is optional, so presets saved before the field
   existed still parse. Add a unit test in `src/shared/watermark.test.ts`
   that parses an old-shape object.
4. Engine, then library/UI, then bulk, then e2e, in that order, running the
   nearest test file after each step:
   - engine: `node node_modules/vitest/vitest.mjs run --project browser <file>`
   - worker: `--project unit-worker` (Node, memory stores) and
     `--project workers` (real D1/R2 in workerd; `*.workers.test.ts`)
   - pages: `--project unit-client` (jsdom; page tests render the real
     router with the fakes in `src/client/test-support/`)
5. Red drills: add one entry per new behaviour to `scripts/red-drills.mjs`
   (see "Writing a drill" below) and run each alone:
   `node scripts/red-drill.mjs "<part of the name>"`. It must print `red`.
   `SURVIVED` means the test does not catch the defect; fix the test.
   `errored` means the command broke rather than failed; fix the drill.
6. Docs in the same change: README section, `CHANGELOG.md` entry under
   `[Unreleased]`, `PLAN.md` §6 checklist and §8 log rows for every bug a
   test or drill caught, `SECURITY.md` and `docs/threat-model.md` when a
   trust boundary changes, `PLAN.md` §9 for any escape hatch.
7. Certification, in this order, all on the final tree:
   1. `npm run quality` (format, lint, css, types, dead code, cycles, dup,
      secrets, audit, all Vitest projects with coverage, build)
   2. semgrep: `npm run security:sast` (Semgrep 1.174.0). The script uses the
      `semgrep` launcher when it is on `PATH` and otherwise the Python
      package's `pysemgrep` entry point, so no direct engine call is needed.
   3. `node scripts/red-drill.mjs` (every drill; report lands in
      `docs/red-drill/<local date>.md`). The drill's own e2e entries spin up a
      Playwright web server on :5273; that is the drill managing its own
      process. If :5273 is already taken, **do not kill the occupant** — it may
      be Randy's (see `PLAN.md` §9 / the never-stop-processes rule); defer or
      ask instead. (The local origin moved off :5173 to :5273 on 2026-09-07 to
      stop colliding with Randy's other project, which holds :5173.)
   4. _(Historical: applied to M12–M18. M19 is now active, so e2e, Lighthouse
      and screenshots are required again.)_ **e2e, Lighthouse and screenshots are deferred to M19** (Randy,
      2026-09-06/07): they cost more wall-clock than the feature code, e2e
      risks a port collision with Randy's other work, and M19 owns the
      performance budgets and the visual record. Do **not** run
      `npm run test:e2e`, `scripts/lighthouse.mjs` or `scripts/screenshots.mjs`
      per milestone for M12–M18. Instead, in the milestone's `PLAN.md`
      checklist, write those lines as "deferred to M19" and add the screens and
      flows the milestone introduced to a running list in
      `docs/plans/m19-performance.md` under "Deferred audits", so M19 captures
      and budgets them all at once. (M11 already ran the full suite; the
      deferral starts at M12.)
   5. Fill the numbers into the `PLAN.md` checklist; tick the boxes only for
      what actually ran and passed. A gate that did not run is written as
      "not run" or "deferred to M19" with the reason.
   6. UX pass (see "Simple by default"): open every changed screen at 390 px
      and 1440 px with a quick manual check (e2e and screenshots are deferred
      to M19) and write one sentence per screen into §8.
8. Run required gates locally, commit (the pre-commit hook runs gitleaks and
   lint-staged), open a PR to `main`, and squash-merge only after required checks
   pass. Main merges automatically run the full guarded deployment pipeline.
   Tag `vX.Y.Z` and create the GitHub release from the CHANGELOG entry only after
   the milestone certification checklist is green. See `docs/ci-cd.md`; the
   2026-10-01 policy supersedes the older direct-push/manual-only workflow.

## Repository facts you will need

- Engine (`src/client/engine/`): pure TypeScript, no React. `pipeline.ts`
  is the entry: `prepareCanvas` (crop + resize onto a fresh canvas),
  `analyseSource` (256 px luminance map for placement and contrast),
  `composeMark` (one mark), `applyWatermark` (everything, returns
  `ApplyResult { blob, width, height, marks }`). Drawing is in `render.ts`
  through the `Canvas2D` type (`canvas.ts`), which is satisfied by both
  `OffscreenCanvasRenderingContext2D` (worker) and the DOM context
  (main-thread `LocalEngine`, used where `OffscreenCanvas` is missing:
  Safari before 16.4 and Playwright's Windows WebKit). Never use an API that
  only one of the two contexts has; `ctx.filter`, `ctx.letterSpacing` and
  `ctx.fontKerning` are not available in every WebKit, so pixel and glyph
  work is done by hand.
- The worker protocol (`protocol.ts`) and `engine.ts` (`ApplyInput`,
  `toApplyRequest`, `closeInputBitmaps`) are the only way in. New per-photo
  settings travel in `Transform` (`pipeline.ts`), new per-mark settings in
  `WatermarkSpec` (`src/shared/watermark.ts`, Zod, shared with the Worker).
- Editor: `src/client/editor/state.ts` (`EditorDocument { crop, resize,
layers }`, reducer with undo history), `src/client/components/editor/*`
  (`editor.tsx` orchestrates; `use-renderer.ts` renders previews through
  `lib/preview.ts` `PreviewRenderer`; `mark-overlay.tsx` and
  `crop-overlay.tsx` are the pointer surfaces; `export-panel.tsx` downloads,
  shares and saves).
- Designer: `src/client/components/designer/*` edits one `WatermarkSpec`
  (`watermark-designer.tsx` tabs: Text / Symbol / Logo / QR code; `style-panel.tsx`,
  `placement-panel.tsx`, `preview-panel.tsx`). Spec edit helpers in
  `src/client/lib/spec-edit.ts`.
- Bulk: `src/client/bulk/{queue,processor,runtime,worker-pool,zip}.ts` and
  `src/client/components/bulk/{bulk-tool.tsx,use-bulk-queue.ts}`.
  `BulkRuntime.run(file, specs, settings, signal)`; `BulkSettings { output,
fitLongestSide }`.
- Text tokens: `resolveTextTokens` in `src/shared/watermark.ts`,
  applied per photo by `src/client/lib/spec-tokens.ts` (`specForPhoto`).
- Worker API: Hono routes in `src/worker/routes/*.ts`; stores behind
  interfaces in `src/worker/stores.ts` with D1 implementations in
  `src/worker/db/` and memory implementations in
  `src/worker/test-support/memory-stores.ts` (Node tests run real Better Auth
  on the memory adapter). Every route needs positive and negative RBAC
  tests (`requirePermission({ watermark: ['update'] })` etc., see
  `src/worker/auth/permissions.ts`). Request/response shapes are Zod schemas
  in `src/shared/api.ts`. Never `(await response.json()) as T` in tests;
  parse with the schema.
- Database changes: edit `src/worker/db/schema.ts`, `npm run db:generate`,
  commit the migration, `npm run db:migrate:local`. `worker-configuration.d.ts`
  is regenerated by `npm run cf-typegen` after `wrangler.jsonc` changes.
- Routes: files under `src/client/routes/` (TanStack Router file routes);
  `src/client/routeTree.gen.ts` is regenerated by every dev/build/test run
  and is committed. New app pages go in the sidebar/menu lists in
  `src/client/components/app-shell.tsx`; the phone tab bar keeps four items.
- Page tests: `src/client/routes/app/*-page.test.tsx` mock
  `../../lib/auth-client` with `test-support/fake-auth-module`, the library
  API with `installLibraryApi`, the bulk runtime, thumbnails and downloads.
  `renderApp('/app/...')` renders the real router. Add fakes next to the
  existing ones rather than mocking inside a test.
- e2e (`e2e/*.spec.ts`): import `test`/`expect` from `./support`.
  `createWorkspace` signs up, verifies through the dev mailbox and creates an
  organization; `navigateTo(page, 'Bulk')` clicks whichever navigation the
  layout shows; `expectAccessible(page)` runs axe and asserts no horizontal
  scroll; `pngFixture`, `downloadBytes`, `pngSize` build and inspect files.
  Every journey runs on `desktop-chrome`, `iphone`, `ipad`, `android`; keep
  each under the 60 s test budget (WebKit is slow; keep fixtures small).
- Screenshots and Lighthouse scripts sign up their own users and create
  their own data; `scripts/lighthouse.mjs` proxies the preview through
  `scripts/lib/compressing-proxy.mjs` for brotli. Budgets are in `PLAN.md`
  §5.5: desktop ≥ 95 / 100 / ≥ 95 and mobile ≥ 90 / 100 / ≥ 95 with the
  numeric FCP/LCP/TBT/CLS limits listed there (the earlier desktop 90/95/95 and
  mobile 85/95/95 applied until M19 raised them). A page that drops below them
  blocks certification. Run mobile with `npm run audit:lighthouse -- m19 mobile`.

## Writing a drill

An entry in `scripts/red-drills.mjs`:

```js
{
  name: 'Adjustments: brightness ignored',
  file: 'src/client/engine/adjust.ts',
  find: '  const offset = brightness * BRIGHTNESS_RANGE\n',
  replace: '  const offset = 0\n',
  ...browser('src/client/engine/adjust.browser.test.ts'),
},
```

`find` must occur exactly once in `file` (the runner refuses otherwise);
`replace` should be a plausible mistake, not nonsense. Use `unitClient`,
`unitWorker`, `browser`, `workers`, `gate` or `e2e(project, file)` from the
top of the manifest. Escape backslashes with `String.raw` when the fragment
contains `\n` as source text. An e2e drill rebuilds and serves the app, so
it costs a minute; prefer a unit or browser drill when one exists.

## Things that bit us (do not rediscover them)

- The local origin is `http://localhost:5273` — the only origin the
  same-origin guard accepts (it moved off :5173 on 2026-09-07 so it no longer
  collides with Randy's other project on :5173). Playwright starts its own
  preview on :5273 with `--strictPort`; if something already holds it
  (`lsof -i :5273` on macOS, `Get-NetTCPConnection -LocalPort 5273` in
  PowerShell), **do not kill it** — defer or ask (never-stop-processes rule).
- Playwright's Windows WebKit has no `OffscreenCanvas` and no
  `navigator.share`; Linux WebKit in CI has both. (macOS WebKit was not
  re-checked for this note.) Code paths must work in
  both; tests must not assume either.
- The Bash tool used by Claude Code mangles backslashes and `\n` inside
  heredocs. Write files with the Write/Edit tools, not `cat <<EOF`.
- `unicorn` rules are strict: boolean names start with `is`/`has`/`can`,
  no top-level side effects in modules, `String.raw` for escaped
  backslashes, no nested calls deeper than three, no `await` member access.
  Run `npx eslint <file>` early.
- `react-refresh/only-export-components`: component files export
  components (and constants); helpers go in `src/client/lib/`.
- `knip` flags unused exports, files and dependencies. Add a dependency
  only when it is imported; add `ignoreDependencies` in `knip.jsonc` only
  with a §9 row.
- Coverage thresholds are 90/90/90/85 across jsdom + Node; browser and
  workerd projects do not count. Put logic in modules the jsdom or Node
  projects can import (pure functions), keep DOM/canvas glue thin.
- Lighthouse mobile is noisy on a busy machine; `LIGHTHOUSE_RUNS=5` takes
  the median. Do not tune budgets to the noise.
- CI's hosted runner has two cores; Playwright runs two workers there. A
  journey that needs more than ~40 s locally will time out in CI.
- The pre-commit hook runs lint-staged with `--max-arg-length=4000`; very
  large commits are fine, but commit per milestone, not per series.
