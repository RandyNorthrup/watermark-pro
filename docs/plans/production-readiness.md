# Production readiness backlog

Audited 2026-12-01 against the source and tests, not against headings or
CHANGELOG claims. "Production grade" here means: every feature works and is
proven, the codebase is clean (no warnings, errors, stale gates or open
vulnerabilities), and the experience is intuitive, fluid and polished on every
supported device and language. Items move to the CHANGELOG when done; this file
keeps only what is open.

Owner decisions that bind this list:

- Paid plans and public sign-up stay closed to outside users until the owner
  has hand-tested the app and says to open them (2026-11-30). Billing code must
  ship with an owner-only switch, not just "secrets absent".
- Budgets are never lowered (PLAN.md 2026-10-01).
- Camera RAW input is in scope (owner request 2026-11-30) and must cover the
  major makers: Canon CR2/CR3, Nikon NEF, Sony ARW, Fujifilm RAF, OM/Olympus
  ORF, Panasonic RW2, Pentax PEF, Samsung SRW and DNG.
- No spending until the product is profitable (2026-12-01): every item uses a
  free tier or a licence-compatible open-source component. Paid items are
  listed under "Deferred until revenue" and are not started.

## 1. Release blockers (gates that fail today)

| Item               | State                                                                                                                                                                                                                    | Next step                                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Mobile Lighthouse  | 19/36 pass; Total Blocking Time over 150 ms on app pages, worst on slow CI runners                                                                                                                                       | Cut main-thread work per page (unsliced sync renders, preload helper, tool module init); judge medians with `benchmarkIndex` |
| Red drills         | 7 drills no longer find their anchor line, so the runner aborts: text letter spacing, text curve flattened (its test no longer covers curves), pause, CSV report, video first frame, PDF last page, RTL physical utility | Re-anchor each, point "curve" at a browser test, add drills for `project-transcode.ts`, rerun the full suite                 |
| Full device matrix | 4 iPhone tests needed retries; WebKit renderer crash in `library.spec.ts:49` has no known cause                                                                                                                          | Reproduce and fix; one green run with no retries                                                                             |
| Dependabot PRs     | #46 fails lint: react-refresh 0.5.8 treats `PUBLIC_PAGES` in `src/client/prerender.tsx` as a component                                                                                                                   | Rename the constant; land or close #10, #11, #31, #32, #41, #44                                                              |

## 2. Defects and missing promised behaviour

- Saved account language is never applied at sign-in (`user.locale` is stored, never read).
- Non-English users see English: error and limit messages (`errors` catalogue is empty, about 269 client `throw new Error` strings), "Saves as …", the audio description, dates, sizes and `{date}` stamps (browser locale). The literal-string lint skips `.ts`.
- English Title Case forced onto 94–113 strings each in ru, fr, es, it, pt-BR and nl (commit `0d764ec`).
- Video export progress has no frame count or ETA (`estimateRemainingMs` unused).
- Emoji marks still offer Colour; "Emoji keep their own colours" never shown. Emoji group has 94 of the planned 96.
- `{location}` token has no GPS warning in its hint, though certification claims it.
- `.heic` is classed as an image by name (`bulk/media-kind.ts`) but cannot be decoded outside Safari.
- Bulk invisible mark has no per-photo capacity check; the "Invisible mark found" title is untranslated; the honesty copy is reduced to "Survives PNG only."
- iPhone video dock covers Play at 390×664 (`video-editor-2026-10-01.md`).
- URL import buffers up to 40 MB instead of streaming; rate limit is per IP, not per user.
- EXIF parsing reads the whole file with no size cap.
- Bulk finish summary lacks the "N custom" count.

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

| Feature                                                                                          | State                                                                                               | Notes                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Camera RAW input (CR2, CR3, NEF, ARW, DNG, RAF, ORF, RW2)                                        | Researched only                                                                                     | Lazy WASM decoder in a worker, magic-byte sniffing, all photo entry points, on-device only; candidates libraw-wasm 1.6.0 (ISC), @colorhythm/libraw-wasm 1.1.1 (MIT) — licence, size and maintenance to be verified                   |
| Stripe billing and public plans                                                                  | Coded and partly tested on `codex/lumafoil-integration` (c358434 + uncommitted Starter tier)        | Port feature by feature; renumber migrations from 0024 (0023 is taken on main and in production); drop 0026/0027; dry-run 0029 against a production export; add an owner-only switch; landing page must not show prices while closed |
| Public self-sign-up                                                                              | Coded and gated off on the integration branch                                                       | Port with billing                                                                                                                                                                                                                    |
| Free/Starter media limits                                                                        | Partly coded, 3 failing cases unexplained                                                           | Port after billing                                                                                                                                                                                                                   |
| Account removal and personal cleanup UI                                                          | Coded and tested on the integration branch                                                          | Port                                                                                                                                                                                                                                 |
| Upload byte/size validation, preset capacity, storage write fence, deploy `--prebuilt` hardening | Coded and tested on the integration branch                                                          | Port                                                                                                                                                                                                                                 |
| Support tickets, notifications, paid referrals, PDF signing/OCR                                  | Patch backups only (`Lumafoil-checkpoints/2026-10-04-night`, possibly newer in `2026-11-06-rescue`) | Plan before porting                                                                                                                                                                                                                  |
| Market gaps (competitor research §4.1)                                                           | Not scheduled                                                                                       | Typed numeric placement, icon search, Shuffle, free character entry (cheap); HEIC/TIFF/PSD, animated GIF, custom fonts, IPTC/ICC, encrypted PDFs with page ranges, passkeys/MFA (larger)                                             |
| Video project save/load                                                                          | Documented as missing                                                                               | `docs/video-editor.md`                                                                                                                                                                                                               |

## 6. Documentation drift

- PLAN.md: M12/M17/M18 headings say "planned"; M17/M18 release boxes unticked though tags `v1.9.0`/`v1.10.0` exist; "Last updated 2026-10-04"; no §8 entries after M11; localisation deferrals claimed in §4 but absent.
- `docs/plans/README.md` says the product stays free; superseded by the 2026-10-01 billing decision.
- Competitor matrix and §4.1 stale (starter gallery and video drag are done).
- README, SECURITY.md and threat model lack: URL-import SSRF controls, share-target service worker, preset import, invisible mark is not a security control, watch folder, bulk and metadata sections.
- `docs/bundle/m19.md` stale; M19 ledger tasks have no evidence entries; `v2.0.0` not tagged.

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
8. Input formats: RAW (embedded-preview fast path first, then a full decode in a lazy worker: FlashRaw, MIT/Apache, with LibRaw under CDDL as fallback; half-size by default on phones; raw.pixls.us fixtures in tests), TIFF (utif2, MIT), PSD composite (ag-psd, MIT), HEIC through Safari's native decoder only (libheif carries HEVC patent exposure that needs paid legal review).
9. Durable invisible mark (Adobe TrustMark, MIT) as an opt-in, lazily loaded spike: encoder needs a TypeScript port and the decoder model exceeds the 25 MiB asset cap, so feasibility is unproven. Keep the LSB mark, relabelled as a fragile tamper check.
10. Takedown evidence pack (original, timestamps, verify result, audit extract) without legal templates that would need review.

**Security, privacy and enterprise**

1. Better Auth to the newest eligible patch; TOTP two-factor with backup codes; passkeys; both wired into the recent-credential proof, client plugins lazily loaded.
2. Sessions and devices screen (list, revoke one, revoke others).
3. Self-service account deletion and data export, honouring sole-owner workspaces and R2 cleanup.
4. Privacy notice completed (controller, lawful bases, retention, rights, transfers, complaints route), subprocessor list, DPA template, "we do not sell or share" statement.
5. Audit log: paging, CSV/JSON export, database append-only triggers, stated retention.
6. Breached-password check (k-anonymity), `/.well-known/security.txt`.
7. SBOM (CycloneDX) and build provenance attestations, OpenSSF Scorecard, dependency review, signed commits (each new action added to the repository policy allowlist).
8. External uptime check and alerting on free tiers; scheduled off-platform D1 export plus R2 copies with bucket locks; quarterly D1+R2 restore drill.
9. Workspace policy to require two-factor; locked brand presets (apply, not edit).
10. Separate keys for sessions, share links and token encryption, with rotation.
11. OWASP ASVS 5.0 L2 self-assessment mapped to tests; WCAG 2.2 AA manual pass (VoiceOver, NVDA, TalkBack), accessibility statement and self-written ACR (VPAT 2.5).
12. SLOs, severity levels, incident communication and postmortem templates; threshold alert email from the health cron.
13. OIDC SSO with domain verification only when a team needs it (SAML deferred).

**Skipped on purpose:** "AI-proof" claims, anti-AI pixel cloaking, watermark removal, right-click blocking, our own reverse-image search, font-count races, self-signed Content Credentials, SCIM (needs interactive transactions D1 lacks), ISO 27001, SIEM streaming.

**Deferred until revenue:** third-party penetration test, SOC 2 Type II, C2PA conformance and trust-list certificate (signed Content Credentials), legal review of HEVC/HEIC licensing and takedown templates, paid monitoring or status tiers, Microsoft Partner Center fees if any arise.
