<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/logo-light.svg">
    <img src="public/brand/logo-dark.svg" alt="Lumafoil" width="420">
  </picture>
</p>

<h1 align="center">Lumafoil</h1>

<p align="center">
  <strong>Watermark photos, PDFs, and supported videos in your browser.</strong>
  <br>
  Build reusable marks from text, logos, signatures, shapes, stickers, and QR codes.
</p>

<p align="center">
  <a href="https://lumafoil.com">Open Lumafoil</a>
  ·
  <a href="docs/self-hosting.md">Self-host</a>
  ·
  <a href="STATUS.md">Project status</a>
  ·
  <a href="SECURITY.md">Security</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-9f3156"></a>
  <img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-3c873a">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6">
  <img alt="Cloudflare Workers" src="https://img.shields.io/badge/runtime-Cloudflare%20Workers-f38020">
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/product/editor-dark.webp">
  <img
    src="public/product/editor-light.webp"
    alt="Lumafoil image editor showing a coastal photo, watermark controls, and the Save Image action"
    width="1440"
  >
</picture>

<p align="center"><sub>Sample photography and disposable local data only.</sub></p>

> [!IMPORTANT]
> [lumafoil.com](https://lumafoil.com) is live and invitation-only. Source is
> available for self-hosting under the MIT license. Production lags `main`: it
> was last deployed on 2026-09-13 (D1 at migration 0017), so the October work on
> `main`, including the multitrack video editor, is not live yet. Deploys stop at
> the mobile Lighthouse audit (19 of 36 surfaces pass; Total Blocking Time is
> above 150 ms on app pages). Google Picker wiring, a fresh screenshot/axe set,
> two-deployment offline upgrade proof, hardware-dependent encoding checks and the
> final release tag also remain open. See [STATUS.md](STATUS.md) and
> [production readiness §1](docs/plans/production-readiness.md#1-release-blockers-gates-that-fail-today).

## What Lumafoil does

| Area                    | Implemented behavior                                                                                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Images**              | Edit one image or a batch, including camera RAW (Canon, Nikon, Sony, Fujifilm and more) and iPhone HEIC photos, converted on your device; add layered marks; crop, resize, rotate, and adjust color; export PNG, JPEG, or WebP. |
| **PDFs**                | Preview pages, position marks, and export a watermarked PDF. Encrypted PDFs are refused, and documented size/page limits apply.                                                                                                 |
| **Videos**              | Edit multiple clips on two video and four audio tracks: cut, trim, move, mix audio and animate marks. Export requires supported browser codecs.                                                                                 |
| **Reusable designs**    | Start from included presets or save custom text, logo, signature, shape, sticker, and QR designs in folders.                                                                                                                    |
| **Bulk work**           | Process mixed supported files, keep failures visible, and save outputs separately or together where the format permits.                                                                                                         |
| **Storage and sharing** | Optionally save finished images to a private workspace, organize them in folders, and create expiring or revocable links.                                                                                                       |
| **Cloud connections**   | Preview integrations for Google Drive, Dropbox, and OneDrive can open permitted files and save exports after explicit authorization.                                                                                            |
| **Interface**           | Light and dark themes, responsive layouts, twelve interface languages, and right-to-left Arabic.                                                                                                                                |

Core editing and export run in the browser. Network features are explicit:
sign-in, workspace storage, link imports, cloud transfers, invitations, and
sharing use the server or selected provider. Original device files are not
changed.

## Product views

|                                Searchable font picker                                 |                                  Vector sticker library                                   |
| :-----------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------: |
| ![Lumafoil font picker showing rendered typeface previews](public/product/fonts.webp) | ![Lumafoil sticker library showing colorful vector artwork](public/product/stickers.webp) |

|                             QR watermark                              |                                      Included presets                                       |
| :-------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------: |
| ![A QR watermark placed over a coastal photo](public/product/qr.webp) | ![Included watermark presets such as Draft and Confidential](public/product/templates.webp) |

## Honest scope

- **Offline:** a signed-in user can prepare cached resources, edit saved
  watermarks, and queue supported photo saves for later synchronization. Account
  administration, sharing changes, and cloud transfers still need a connection.
  Full two-deployment upgrade/reconnect certification remains open.
- **Cloud storage:** integrations are marked preview. Core live provider flows
  have evidence, but the final native Google Picker wiring check remains open.
- **Video:** [the multi-clip editor](docs/video-editor.md) supports real cuts,
  trims, picture layers, linked camera audio and independent sound. Projects and
  source files stay in the current local session; reload or identity changes
  clear them. Native decoding/encoding capabilities determine accepted formats
  and export support. Edited audible tracks require an audio encoder; an
  unavailable encoder produces an explicit error. The exact original AAC clock
  correction passed 18 Linux WebKit checks, including library waveform decoding.
  [Native verification evidence](docs/verification/m19/video-editor-2026-10-01.md)
  distinguishes that original-source result from the merged multitrack editor's
  still-required full device and release certification.
- **Accessibility:** responsive controls, keyboard paths, axe checks, and
  light/dark themes exist. Lumafoil does not claim complete WCAG certification
  while the current full UI matrix and contrast review remain open.
- **Release:** `package.json` identifies current source as `2.0.0`; no final 2.0
  release tag has been published. A production deployment does not close the
  remaining gates above.

## Quick start

Requirements:

- Node.js 24 (`.nvmrc`)
- npm 11.10 or newer (`min-release-age` support)
- Git

Install dependencies and create local configuration:

```bash
npm ci
cp .dev.vars.example .dev.vars
npm run db:migrate:local
npm run dev
```

PowerShell equivalent for the copy step:

```powershell
Copy-Item .dev.vars.example .dev.vars
```

Set `BETTER_AUTH_SECRET` in `.dev.vars` before starting. Development runs at
`http://localhost:5273`. Verification, reset, and invitation emails use the
console provider locally and appear in the Worker log.

For production bindings, email, OAuth providers, migrations, backups, and
deployment, follow the [self-hosting guide](docs/self-hosting.md) and
[runbook](docs/runbook.md).

## Architecture

| Layer               | Implementation                                                                        |
| ------------------- | ------------------------------------------------------------------------------------- |
| Client              | React, Vite, TanStack Router and Query, Tailwind CSS, Radix UI                        |
| Worker API          | Hono on Cloudflare Workers                                                            |
| Validation          | Strict TypeScript and shared Zod schemas                                              |
| Authentication      | Better Auth with server-enforced site and workspace roles                             |
| Data                | Cloudflare D1 through Drizzle ORM; private media in R2                                |
| Local/offline state | IndexedDB with account/workspace scoping and an operation outbox                      |
| Verification        | Vitest, workerd integration tests, Playwright with axe, Lighthouse, Semgrep, gitleaks |

```text
src/client/   React application, editors, browser engines, offline state
src/worker/   Hono API, auth, D1/R2 stores, cloud-provider routes
src/shared/   Runtime schemas, permissions, limits, shared types
e2e/          Playwright journeys across desktop, phone, and tablet profiles
scripts/      Build, deployment, security, performance, and visual gates
docs/         Plans, evidence, operations, threat model, and screenshots
```

## Verification

| Command                     | Purpose                                                                                                    |
| --------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `npm run quality`           | Format, lint, types, dead code, cycles, duplication, secret/dependency checks, tests, and production build |
| `npm run test:e2e`          | Four-profile Playwright journeys with axe checks                                                           |
| `npm run security:sast`     | Semgrep security and correctness rulesets                                                                  |
| `npm run sbom -- <file>`    | CycloneDX SBOM of the production dependency tree, checked against the lockfile                             |
| `npm run test:drill`        | Deliberate-failure drills proving named gates turn red                                                     |
| `npm run audit:lighthouse`  | Desktop performance and accessibility budgets; add `-- m19 mobile` for the mobile budgets                  |
| `npm run audit:screenshots` | English/Arabic, light/dark, responsive screenshot and axe inventory                                        |

`npm run quality` is necessary but does not include every release gate. Hosted
PRs targeting `main` automatically run quality, Semgrep and the full device
matrix. Main merges run those gates plus complete UI release audits before
production deployment. Required PR/check protection also applies to the owner.
Local quality needs Python 3 on `PATH` (for `test:assets`), Gitleaks 8.30.1
and actionlint 1.7.12; SAST needs Semgrep 1.174.0. See [CI/CD](docs/ci-cd.md)
for repository controls and deployment boundaries. Never infer a pass from an
unexecuted command. Open work lives in
[production-readiness.md](docs/plans/production-readiness.md); decisions and
milestones in [PLAN.md](PLAN.md).

## Privacy and security

- Image metadata is stripped by default. Explicit export settings can retain
  selected EXIF/XMP data; WebP exports remain stripped.
- Workspace media is private by default. Public gallery access requires an
  explicit share link that can expire or be revoked.
- Offline records and queued work are scoped to the originating account and
  workspace; server authorization is checked before synchronization.
- Inputs are validated at API boundaries, uploads are checked from file bytes,
  and API/static responses use restrictive security headers.

Report vulnerabilities privately through
[GitHub Security Advisories](https://github.com/RandyNorthrup/watermark-pro/security/advisories/new)
or the contact in [SECURITY.md](SECURITY.md). Do not open a public issue for a
security problem.

## Documentation

| Document                                                   | Use it for                                                      |
| ---------------------------------------------------------- | --------------------------------------------------------------- |
| [STATUS.md](STATUS.md)                                     | Resume here: main, production, deploy blocker and open PRs      |
| [Production readiness](docs/plans/production-readiness.md) | Every open item and the agreed enhancements                     |
| [PLAN.md](PLAN.md)                                         | Decisions, open questions, milestones and escape hatches        |
| [CHANGELOG.md](CHANGELOG.md)                               | Changes that actually shipped                                   |
| [Self-hosting](docs/self-hosting.md)                       | Fresh instance setup and production configuration               |
| [Runbook](docs/runbook.md)                                 | Deploy, backup, rollback, and incident operations               |
| [CI/CD](docs/ci-cd.md)                                     | Pull request checks, automatic deploy and repository protection |
| [Threat model](docs/threat-model.md)                       | Assets, trust boundaries, mitigations, and residual risks       |
| [SECURITY.md](SECURITY.md)                                 | Supported versions, controls, and vulnerability reporting       |

## License

Lumafoil application source is licensed under the [MIT License](LICENSE).
Bundled fonts, stickers, and other third-party assets keep their own licenses and
notices under `public/fonts/licenses`, `public/stickers`, and
`public/software-licenses`.
