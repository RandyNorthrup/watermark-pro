# Accessibility statement

Written 2026-12-04 for the Lumafoil web app (`https://lumafoil.com` and the
installed web app). It describes what the project tests today and what it has
not tested. It is the project's own statement; no independent accessibility
audit has been done.

## Target

Lumafoil aims to conform to the **Web Content Accessibility Guidelines (WCAG)
2.2, Level AA**. Lumafoil does **not** claim conformance today: the automated
checks below pass, but the manual reviews that conformance needs have not been
done. The criterion-by-criterion position is in the self-written
[Accessibility Conformance Report](acr-vpat-2.5.md).

## How accessibility is tested today

| Check                       | What it does                                                                                                                                                                                                                                                                                                                                 | Where                                                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| axe in every end-to-end run | `expectAccessible` runs axe-core 4.13.0 (`@axe-core/playwright`, default rule set) and requires **zero violations**, then requires that the page does not scroll sideways (WCAG 1.4.10). 28 Playwright spec files call it on the pages their journeys visit                                                                                  | `e2e/support.ts`, `e2e/*.spec.ts`                                              |
| Four device projects        | Every e2e journey, with those axe checks, runs as `desktop-chrome` (Chromium), `iphone` (iPhone 14, WebKit), `ipad` (iPad Mini, WebKit) and `android` (Pixel 7, Chromium). Pull requests run all four in CI                                                                                                                                  | `playwright.config.ts`, `docs/ci-cd.md`                                        |
| Screenshot audit            | `npm run audit:screenshots` captures every public and signed-in screen in light and dark themes, in English and Arabic (right-to-left), on desktop, phone, tablet and Android profiles, and runs axe and the reflow check on each capture                                                                                                    | `scripts/screenshots.mjs`, `scripts/lib/audit-surfaces.mjs`                    |
| Lighthouse accessibility    | The release audit requires an accessibility score of 100 on every audited page, desktop and mobile, using the lowest of five runs. Every Deploy run stops if a budget fails                                                                                                                                                                  | `scripts/lighthouse.mjs`, `scripts/lighthouse-budget.test.mjs`, `PLAN.md` §5.5 |
| Component tests             | Page and component tests query by role and accessible name (Testing Library), so a control that loses its name or role fails a test; some components test keyboard behaviour (for example `src/client/components/language-menu.test.tsx` restores focus on Escape and checks the page `lang` changes)                                        | `src/client/**/*.test.tsx`                                                     |
| Built-in support            | Page language and direction follow the chosen interface language (`src/client/i18n/index.ts`, 12 languages including Arabic); reduced-motion and forced-colors styles (`src/client/styles/app.css`); arrow-key alternatives to dragging the watermark and the crop box (`src/client/components/editor/mark-overlay.tsx`, `crop-overlay.tsx`) | as listed                                                                      |

Automated tools find only part of the problems WCAG covers. Passing them shows
the absence of the failures those rules detect, not conformance.

## Known gaps

- **No manual screen-reader pass.** Lumafoil has **not** been tested with
  VoiceOver (macOS or iOS), NVDA (Windows) or TalkBack (Android). Whether
  the editor, video studio, bulk tool and dialogs are usable with a screen
  reader is unknown. This pass is open (production-readiness §7 item 10).
- **No manual keyboard, contrast or zoom review of the whole app.** Planned as
  UI-07 (production-readiness §4: whole-app contrast and keyboard review, 200%
  zoom). axe's colour-contrast rule runs in both themes but cannot judge text
  over images, gradients or translucent "glass" surfaces.
- **Target size (WCAG 2.5.8) is not checked.** axe's `target-size` rule is
  off by default in axe-core 4.13.0 and the project does not enable it.
- **Page titles.** Every page of the signed-in app has the same document
  title, "Lumafoil" (`index.html`); titles do not name the current page
  (WCAG 2.4.2).
- **Canvas editing.** Placing and resizing marks on the image, video and PDF
  canvases is designed for pointer and touch; arrow keys move the mark and
  crop box, but whether every canvas operation has a keyboard and
  single-pointer alternative (WCAG 2.1.1, 2.5.7) has not been reviewed.
- **Error and limit messages** are translated in all 12 languages except
  those listed in production-readiness §2 (for example video export failures
  and email text), which stay in English.
- **Your own content.** Lumafoil does not add captions, transcripts or text
  alternatives to the photos, videos and PDFs you edit; their accessibility
  is up to you.

## Feedback and contact

If something in Lumafoil is hard or impossible to use with your setup, email
[support@lumafoil.com](mailto:support@lumafoil.com) (the public support
contact in [SECURITY.md](../../SECURITY.md) and the runbook). Please say which
page, what you were trying to do, and which browser and assistive technology
you use. Lumafoil is run by one person; replies are best effort, with no
guaranteed response time.

## Review

Review this statement whenever the gaps above change, and at least before any
release that is certified (`PLAN.md`). The manual screen-reader pass and the
UI-07 review are the next steps toward a conformance claim.
