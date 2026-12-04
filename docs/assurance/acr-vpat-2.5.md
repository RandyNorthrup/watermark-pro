# Lumafoil Accessibility Conformance Report

International Edition, following the structure of the ITI VPAT® Version 2.5
INT template.

**This is a self-assessment.** The Lumafoil project wrote this report about
its own product from its own automated tests and code review. No independent
accessibility auditor has evaluated Lumafoil, and no manual testing with
assistive technology (screen readers, switch access, voice control) has been
done. Where a criterion needs that manual testing to decide, this report says
**Not evaluated** instead of guessing. Lumafoil does not claim conformance to
WCAG 2.2 AA today. The plain-language summary is in the
[accessibility statement](accessibility-statement.md).

## Product information

| Field                   | Value                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Name of product/version | Lumafoil web app, source on `main` at `a429b98` (`package.json` version 2.0.0, not yet tagged). Production at `lumafoil.com` runs an older build (2026-09-13, `172128c`; see `STATUS.md`)                                                                                                                                                                                                                                            |
| Report date             | 2026-12-04                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Product description     | Invitation-only web app for watermarking photos, videos and PDFs in the browser, with reusable presets, bulk processing, a saved gallery with share links, cloud-drive import and an installable offline mode. Interface in 12 languages, including Arabic (right to left)                                                                                                                                                           |
| Contact information     | [support@lumafoil.com](mailto:support@lumafoil.com)                                                                                                                                                                                                                                                                                                                                                                                  |
| Notes                   | See "Notes on this report" below                                                                                                                                                                                                                                                                                                                                                                                                     |
| Evaluation methods used | Automated: axe-core 4.13.0 (default rules, zero violations required) on every page each Playwright journey visits, on four device projects; horizontal-overflow (reflow) assertion; Lighthouse accessibility score 100 required; light/dark and English/Arabic screenshot audit with axe on each capture. Manual: code review by the project for the criteria marked Supports or Partially supports. No assistive-technology testing |

### Applicable standards and guidelines

| Standard/Guideline                                                        | Included in report                                                         |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| [Web Content Accessibility Guidelines 2.2](https://www.w3.org/TR/WCAG22/) | Level A: Yes. Level AA: Yes. Level AAA: No                                 |
| Revised Section 508 standards (36 CFR 1194)                               | Partially: web content maps to WCAG (see below); other chapters summarised |
| EN 301 549 V3.2.1 (2021-03)                                               | Partially: clause 9 maps to WCAG (see below); other clauses summarised     |

### Terms

- **Supports**: the functionality of the product has at least one method
  that meets the criterion without known defects, or meets it with
  equivalent facilitation.
- **Partially supports**: some functionality of the product does not meet
  the criterion.
- **Does not support**: the majority of product functionality does not meet
  the criterion.
- **Not applicable**: the criterion is not relevant to the product.
- **Not evaluated**: the product has not been evaluated against the
  criterion. (The VPAT template reserves this term for Level AAA; this
  report also uses it for A and AA criteria that cannot be decided without
  manual or assistive-technology testing that has not been done.)

### Notes on this report

- Scope is the Lumafoil web interface (public pages, sign-in, the signed-in
  app, the admin console, public share pages and the installable web app).
  The photos, videos and PDFs people edit are their own content; Lumafoil does
  not add text alternatives or captions to them.
- "Automated checks pass" in a remark means: on every page the end-to-end
  journeys visit (`e2e/*.spec.ts` calling `expectAccessible` in
  `e2e/support.ts`), on the `desktop-chrome`, `iphone`, `ipad` and `android`
  projects (`playwright.config.ts`), axe reported no violation of the named
  rules. axe cannot find every failure of a criterion.
- Only the **Web** row of the INT template is reported for each criterion.
  Electronic documents: Lumafoil's documentation is not delivered with the
  product as electronic documents (Not evaluated). Software: the installed app
  is the same web content (covered by Web). Authoring tool: Lumafoil produces
  watermarked images, videos and PDFs; whether its output supports
  accessibility (for example text in PDFs) has not been evaluated.

## WCAG 2.2 Report

### Table 1: Success Criteria, Level A

| Criteria                                                   | Conformance level  | Remarks and explanations                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------------------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1.1 Non-text Content                                     | Not evaluated      | Automated checks pass (`image-alt`, `svg-img-alt`, `role-img-alt`, `input-image-alt`, `button-name`). Whether text alternatives are meaningful, including for the editing canvases and previews, has not been reviewed                                                                                                                                                 |
| 1.2.1 Audio-only and Video-only (Prerecorded)              | Not applicable     | Lumafoil publishes no prerecorded audio or video of its own. The video studio plays only the user's own files                                                                                                                                                                                                                                                          |
| 1.2.2 Captions (Prerecorded)                               | Not applicable     | As 1.2.1                                                                                                                                                                                                                                                                                                                                                               |
| 1.2.3 Audio Description or Media Alternative (Prerecorded) | Not applicable     | As 1.2.1                                                                                                                                                                                                                                                                                                                                                               |
| 1.3.1 Info and Relationships                               | Not evaluated      | Automated checks pass (`label`, `list`, `listitem`, `th-has-data-cells`, `aria-required-children`, `heading-order`). Admin tables have captions and column headers (`src/client/routes/app/admin.tsx`). Not verified with a screen reader                                                                                                                              |
| 1.3.2 Meaningful Sequence                                  | Not evaluated      | Arabic right-to-left layouts are captured by the screenshot audit (`scripts/screenshots.mjs`); reading order not verified with a screen reader                                                                                                                                                                                                                         |
| 1.3.3 Sensory Characteristics                              | Not evaluated      | Not reviewed                                                                                                                                                                                                                                                                                                                                                           |
| 1.4.1 Use of Color                                         | Not evaluated      | Automated check passes (`link-in-text-block`). Status badges carry text as well as colour (for example the admin Health tab). Not reviewed across the app                                                                                                                                                                                                              |
| 1.4.2 Audio Control                                        | Supports           | No audio plays automatically: there is no `autoplay` in the client source; media in the video studio plays only when the user starts it                                                                                                                                                                                                                                |
| 2.1.1 Keyboard                                             | Not evaluated      | Arrow keys move the watermark and the crop box (`src/client/components/editor/mark-overlay.tsx`, `crop-overlay.tsx`); scrollable tables are focusable (axe `scrollable-region-focusable` passes). Whether every canvas, timeline and bulk operation works by keyboard has not been reviewed (UI-07 in production-readiness §4)                                         |
| 2.1.2 No Keyboard Trap                                     | Not evaluated      | Dialogs and menus use Radix primitives with Escape to close; `src/client/components/language-menu.test.tsx` restores focus on Escape. Not reviewed across the app                                                                                                                                                                                                      |
| 2.1.4 Character Key Shortcuts                              | Supports           | The only keyboard shortcuts are undo and redo with Ctrl or Cmd (`src/client/components/editor/editor.tsx`, `media-tools.tsx`, `designer/watermark-designer.tsx`); there are no single-character shortcuts                                                                                                                                                              |
| 2.2.1 Timing Adjustable                                    | Not evaluated      | Time limits exist and have not been reviewed against this criterion: sensitive actions need a sign-in within the last 10 minutes (the user is asked to sign in again; `src/worker/auth/recent-authentication.ts`), and the Google/Microsoft sign-in state lasts 10 minutes. Invitations last 7 days and sessions 7 days from last use, both over the 20-hour exception |
| 2.2.2 Pause, Stop, Hide                                    | Not evaluated      | Interface animation is reduced under `prefers-reduced-motion` (`src/client/styles/app.css`). Not reviewed for moving or auto-updating content                                                                                                                                                                                                                          |
| 2.3.1 Three Flashes or Below Threshold                     | Not evaluated      | Not measured                                                                                                                                                                                                                                                                                                                                                           |
| 2.4.1 Bypass Blocks                                        | Not evaluated      | Automated checks pass (`bypass`, `landmark-one-main`). The signed-in app shell has a "Skip to content" link to `#main` (`src/client/components/app-shell.tsx`); public pages not reviewed; not tested with keyboard or screen reader                                                                                                                                   |
| 2.4.2 Page Titled                                          | Partially supports | Every page of the signed-in app and the auth pages has the same document title, "Lumafoil" (`index.html`); titles do not describe the current page. Automated check (`document-title`) passes because a title exists                                                                                                                                                   |
| 2.4.3 Focus Order                                          | Not evaluated      | Not reviewed                                                                                                                                                                                                                                                                                                                                                           |
| 2.4.4 Link Purpose (In Context)                            | Not evaluated      | Automated check passes (`link-name`). Not reviewed                                                                                                                                                                                                                                                                                                                     |
| 2.5.1 Pointer Gestures                                     | Not evaluated      | Canvas pinch-zoom has a single-pointer alternative, the Zoom slider (`e2e/canvas-interactions.spec.ts`). Other gestures not reviewed                                                                                                                                                                                                                                   |
| 2.5.2 Pointer Cancellation                                 | Not evaluated      | Not reviewed                                                                                                                                                                                                                                                                                                                                                           |
| 2.5.3 Label in Name                                        | Not evaluated      | axe's `label-content-name-mismatch` rule is experimental and not run. Not reviewed                                                                                                                                                                                                                                                                                     |
| 2.5.4 Motion Actuation                                     | Not applicable     | No function is operated by device motion (no device-motion or orientation APIs in `src/client`)                                                                                                                                                                                                                                                                        |
| 3.1.1 Language of Page                                     | Supports           | The page `lang` and `dir` follow the chosen interface language (`src/client/i18n/index.ts`); `src/client/components/language-menu.test.tsx` checks the page language changes; axe `html-has-lang` and `html-lang-valid` pass on every tested page                                                                                                                      |
| 3.2.1 On Focus                                             | Not evaluated      | Not reviewed                                                                                                                                                                                                                                                                                                                                                           |
| 3.2.2 On Input                                             | Not evaluated      | Not reviewed                                                                                                                                                                                                                                                                                                                                                           |
| 3.2.6 Consistent Help                                      | Not evaluated      | Not reviewed. The support address appears on the privacy and terms pages (`src/client/locales/en/common.json`); whether a help mechanism appears in the same place on every page has not been checked                                                                                                                                                                  |
| 3.3.1 Error Identification                                 | Not evaluated      | Errors are shown as text in the interface language (`src/client/lib/user-facing-error.ts`; English-only exceptions listed in production-readiness §2). Announcement to screen readers not verified                                                                                                                                                                     |
| 3.3.2 Labels or Instructions                               | Not evaluated      | Automated checks pass (`label`, `select-name`). Not reviewed                                                                                                                                                                                                                                                                                                           |
| 3.3.7 Redundant Entry                                      | Not evaluated      | Not reviewed                                                                                                                                                                                                                                                                                                                                                           |
| 4.1.1 Parsing (obsolete and removed in WCAG 2.2)           | Supports           | WCAG 2.2 marks 4.1.1 obsolete; for HTML it is always satisfied                                                                                                                                                                                                                                                                                                         |
| 4.1.2 Name, Role, Value                                    | Not evaluated      | Automated checks pass (`aria-*` rules, `button-name`, `link-name`, `label`); tests query controls by role and name. Custom canvas and timeline controls not verified with assistive technology                                                                                                                                                                         |

### Table 2: Success Criteria, Level AA

| Criteria                                        | Conformance level | Remarks and explanations                                                                                                                                                                                                                                           |
| ----------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1.2.4 Captions (Live)                           | Not applicable    | No live audio or video                                                                                                                                                                                                                                             |
| 1.2.5 Audio Description (Prerecorded)           | Not applicable    | As 1.2.1                                                                                                                                                                                                                                                           |
| 1.3.4 Orientation                               | Not evaluated     | The web app manifest declares no orientation (`public/manifest.webmanifest`); axe's `css-orientation-lock` rule is experimental and not run; all device projects test portrait only                                                                                |
| 1.3.5 Identify Input Purpose                    | Not evaluated     | Sign-in, sign-up and password fields set `autocomplete` (`src/client/routes/login.tsx`, `signup.tsx`, `reset-password.tsx`); axe `autocomplete-valid` passes. Not every field collecting user information has been reviewed                                        |
| 1.4.3 Contrast (Minimum)                        | Not evaluated     | axe `color-contrast` passes in light and dark themes (screenshot audit), but cannot judge text on images, gradients or translucent surfaces. The measured whole-app contrast review (UI-07, `PLAN.md`; production-readiness §4) is open                            |
| 1.4.4 Resize Text                               | Not evaluated     | The 200% zoom review is open (production-readiness §4)                                                                                                                                                                                                             |
| 1.4.5 Images of Text                            | Not evaluated     | Interface text is text (self-hosted fonts). Watermarks the user creates are images of text by purpose. Not reviewed                                                                                                                                                |
| 1.4.10 Reflow                                   | Not evaluated     | Every tested page is asserted not to scroll sideways at phone widths (iPhone 14 and Pixel 7, `expectAccessible` in `e2e/support.ts`). The 320 CSS pixel width (400% zoom) has not been tested. Editing canvases and the video timeline are two-dimensional content |
| 1.4.11 Non-text Contrast                        | Not evaluated     | Not measured; part of UI-07                                                                                                                                                                                                                                        |
| 1.4.12 Text Spacing                             | Not evaluated     | axe `avoid-inline-spacing` passes. Not tested with the spacing overrides                                                                                                                                                                                           |
| 1.4.13 Content on Hover or Focus                | Not evaluated     | Not reviewed                                                                                                                                                                                                                                                       |
| 2.4.5 Multiple Ways                             | Not evaluated     | Not reviewed                                                                                                                                                                                                                                                       |
| 2.4.6 Headings and Labels                       | Not evaluated     | Journeys assert the level-1 heading of pages they visit (for example `signUpAndVerify` in `e2e/support.ts`); axe `empty-heading` and `label` pass. Descriptiveness not reviewed                                                                                    |
| 2.4.7 Focus Visible                             | Not evaluated     | Controls use visible focus rings (`focus-visible` styles in `src/client`); focus colour contrast is part of UI-07 and not measured                                                                                                                                 |
| 2.4.11 Focus Not Obscured (Minimum)             | Not evaluated     | The app keeps a fixed header and clips scrolled content below it (UI invariant in `AGENTS.md`); whether a focused control can be hidden by the header, dock or dialogs has not been tested                                                                         |
| 2.5.7 Dragging Movements                        | Not evaluated     | Moving the watermark and the crop box also works with arrow keys; whether a single-pointer (non-drag) alternative exists for every drag (placement, resize, timeline clips) has not been reviewed                                                                  |
| 2.5.8 Target Size (Minimum)                     | Not evaluated     | axe's `target-size` rule is disabled by default in axe-core 4.13.0 and the project does not enable it                                                                                                                                                              |
| 3.1.2 Language of Parts                         | Not evaluated     | Not reviewed (for example language names in the language menu)                                                                                                                                                                                                     |
| 3.2.3 Consistent Navigation                     | Not evaluated     | One shared app shell renders navigation on every signed-in page (`src/client/components/app-shell.tsx`); not reviewed                                                                                                                                              |
| 3.2.4 Consistent Identification                 | Not evaluated     | Not reviewed                                                                                                                                                                                                                                                       |
| 3.3.3 Error Suggestion                          | Not evaluated     | Not reviewed                                                                                                                                                                                                                                                       |
| 3.3.4 Error Prevention (Legal, Financial, Data) | Not evaluated     | Lumafoil has no legal or financial transactions on `main` (billing is not merged). Deletion flows have not been reviewed against this criterion                                                                                                                    |
| 3.3.8 Accessible Authentication (Minimum)       | Not evaluated     | Password fields allow paste and password managers (`autocomplete` set; no paste blocking in `src/client`), and passkeys offer sign-in without a password. Cloudflare Turnstile and authenticator-app codes have not been reviewed against this criterion           |
| 4.1.3 Status Messages                           | Not evaluated     | Progress and result messages use `role="status"` or `aria-live` in many components (for example `src/client/components/sessions-card.tsx`, `bulk/bulk-tool.tsx`); announcement not verified with a screen reader                                                   |

### Table 3: Success Criteria, Level AAA

Not evaluated. Lumafoil does not target Level AAA.

### Summary of Tables 1 and 2

| Conformance level  | Level A | Level AA | Total  |
| ------------------ | ------- | -------- | ------ |
| Supports           | 4       | 0        | 4      |
| Partially supports | 1       | 0        | 1      |
| Does not support   | 0       | 0        | 0      |
| Not applicable     | 4       | 2        | 6      |
| Not evaluated      | 23      | 22       | 45     |
| **Total**          | **32**  | **24**   | **56** |

## Revised Section 508 Report

| Chapter                                                  | Position                                                                                                                                              |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chapter 3: Functional Performance Criteria (302.1–302.9) | Not evaluated. These depend on the assistive-technology testing that has not been done                                                                |
| Chapter 4: Hardware                                      | Not applicable. Lumafoil is web software                                                                                                              |
| Chapter 5: Software (501.1 web exception, 502–504)       | Web content is covered by the WCAG tables above (501.1). 502 (interoperability with assistive technology) and 504 (authoring tools) are Not evaluated |
| Chapter 6: Support Documentation and Services (602, 603) | Not evaluated. Help documentation and the support channel (`support@lumafoil.com`) have not been reviewed for accessible formats                      |

## EN 301 549 Report

| Clause                                                            | Position                                                                                                                                               |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Clause 4: Functional Performance Statements                       | Not evaluated, as Section 508 Chapter 3                                                                                                                |
| Clause 5: Generic Requirements                                    | Not evaluated                                                                                                                                          |
| Clauses 6–8: ICT with two-way voice, video capabilities, hardware | Not applicable. Lumafoil has no voice or video communication and no hardware                                                                           |
| Clause 9: Web                                                     | Clauses 9.1–9.4 follow the WCAG 2.2 A/AA tables above. EN 301 549 V3.2.1 is based on WCAG 2.1; every WCAG 2.1 A/AA criterion has a row in those tables |
| Clause 10: Non-web documents                                      | Not evaluated (see "Notes on this report")                                                                                                             |
| Clause 11: Software                                               | Not evaluated beyond the web content in clause 9, including 11.8 authoring tools                                                                       |
| Clause 12: Documentation and support services                     | Not evaluated, as Section 508 Chapter 6                                                                                                                |
| Clause 13: ICT providing relay or emergency service access        | Not applicable                                                                                                                                         |

## What would change this report

The next steps are the manual screen-reader pass with VoiceOver, NVDA and
TalkBack and the UI-07 keyboard, contrast and 200% zoom review
(production-readiness §4 and §7 item 10), then per-page document titles
(2.4.2) and enabling axe's `target-size` rule (2.5.8). Update this report and
the [accessibility statement](accessibility-statement.md) when any of them
lands.
