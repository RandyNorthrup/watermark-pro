# Data processing agreement: template

> **TEMPLATE. NOT REVIEWED BY A LAWYER. DO NOT SIGN AS IS.**
>
> An AI coding agent drafted this on 2026-12-04 from the processing the code
> actually does ([privacy inventory](privacy-inventory.md)). It has not had
> owner or legal review. Paid legal review is deferred until the product earns
> revenue (`STATUS.md`, binding owner decision of 2026-12-01). Before anyone
> signs it, the owner must:
>
> 1. fill every `[OWNER: …]` field (PLAN.md §4 Q27);
> 2. have it reviewed for the laws that apply to both parties (EU or UK GDPR,
>    other national law);
> 3. attach the right transfer mechanism, for example the European
>    Commission's standard contractual clauses (Module 2 or 3) or the UK
>    addendum. This template does not include them.
>
> Nothing here claims a certification, audit or compliance status that
> Lumafoil does not hold. Lumafoil has no SOC 2 report, ISO 27001
> certificate or third-party penetration test.

---

**Between**

- **the Customer** (controller): `[customer legal name, address]`, the
  organisation that owns one or more shared Lumafoil workspaces; and
- **the Provider** (processor): TechIT, a business in California, United
  States `[OWNER: owner's legal name and postal address, as a DBA is not a
separate legal entity]`, operator of Lumafoil at `https://lumafoil.com`,
  contact `support@lumafoil.com`.

Effective date: `[date]`. This agreement forms part of the Lumafoil terms of
service (`https://lumafoil.com/terms`) for the Customer's workspaces.

## 1. Scope and roles

1.1 This agreement covers personal data that the Customer's members put into
the Customer's **shared workspaces**: saved photos, thumbnails, logos,
watermark presets, folders, sharing links, workspace invitations and the
workspace audit trail ("Customer Personal Data"). For this data the Customer
is the controller and the Provider is a processor.

1.2 For members' own accounts (sign-in, sessions, security checks, personal
workspaces, and the account-level records in the
[privacy notice](https://lumafoil.com/privacy)), the Provider acts as an
independent controller under that notice. This agreement does not cover them.

1.3 Watermarking happens on the member's device. Photos are uploaded only when
a member chooses to save or share them, and originals never are. Files a
member sends straight from the browser to Google Drive, OneDrive or Dropbox go
under that member's own agreement with the provider. The Provider does not
process them.

## 2. Details of processing (Annex I)

| Item                       | Description                                                                                                                                                                                                                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Subject matter             | Hosting and serving the Customer's shared-workspace content and its access controls.                                                                                                                                                                                                                         |
| Duration                   | While the workspace exists. Then deletion as in §8.                                                                                                                                                                                                                                                          |
| Nature and purpose         | Storing, listing, serving and deleting files and records; enforcing role-based access (owner, admin, editor, viewer); creating and revoking sharing links; sending invitation emails; keeping an audit trail of workspace actions.                                                                           |
| Categories of data subject | The Customer's members and invitees; people who appear in photos the members save; recipients of sharing links (no data about them is collected beyond what Cloudflare sees of any request).                                                                                                                 |
| Categories of data         | Member names and email addresses, roles; invitee email addresses; file names, preset names, share titles; image content, which may show identifiable people; timestamps and actions in the audit trail. Image metadata (camera, GPS) is removed by default on the device unless a member chooses to keep it. |
| Special category data      | Not intended. The Customer must not store special category data unless it has a lawful basis and has told the Provider in writing.                                                                                                                                                                           |
| Frequency                  | Continuous, while members use the service.                                                                                                                                                                                                                                                                   |

## 3. Provider obligations

The Provider shall:

3.1 process Customer Personal Data only on the Customer's documented
instructions. These are this agreement, the terms of service, and the actions
the Customer's members take in the product. The Provider tells the Customer if
it believes an instruction breaks data protection law;

3.2 ensure that anyone authorised to process Customer Personal Data is bound
to confidentiality. Today the only person with production access is
`[OWNER: name or role]`;

3.3 apply the technical and organisational measures in Annex II;

3.4 use subprocessors only as set out in §5;

3.5 help the Customer, as far as the service allows, to answer data subject
requests (Annex III);

3.6 help the Customer with security, breach notification, data protection
impact assessments and prior consultation, taking into account the nature of
processing and the information available to the Provider;

3.7 at the Customer's choice, delete or return Customer Personal Data at the
end of the service (§8);

3.8 make available the information needed to show that it meets this
agreement, and allow and contribute to audits. Given the Provider's size, an
audit is normally met first by written answers and the public security
documentation (`SECURITY.md`, `docs/threat-model.md`,
`docs/assurance/asvs-5.0-l2.md`, a self-assessment, not a third-party audit).
`[OWNER: on-site audit terms, notice period, cost]`.

## 4. Personal data breaches

The Provider notifies the Customer without undue delay after becoming aware of
a personal data breach affecting Customer Personal Data, and in any case
within `[OWNER: hours, e.g. 72]` hours. The notice includes what is known of
the nature of the breach, the data and people affected, the likely
consequences, and the measures taken or proposed. Incident handling follows
`docs/operations/incident-response.md`
`[OWNER: confirm that path and process]`.

## 5. Subprocessors

5.1 The Customer gives general authorisation for these subprocessors:

| Subprocessor                          | Service                                                                                                                    | Location of processing                                                |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Cloudflare, Inc. (United States)      | Hosting (Workers), database (D1), file storage (R2), email delivery (Email Sending), bot checks (Turnstile), rate limiting | Global network. `[OWNER: D1 primary location and R2 bucket location]` |
| Microsoft Corporation (United States) | Microsoft 365 mailbox for `support@lumafoil.com`, when support messages contain Customer Personal Data                     | `[OWNER: Microsoft 365 tenant data location]`                         |

5.2 The Provider gives at least `[OWNER: e.g. 30]` days' notice of a new or
replacement subprocessor, by `[OWNER: email to the workspace owners / update
of the privacy notice]`. The Customer may object on reasonable data
protection grounds. If the parties cannot resolve the objection, the Customer
may end the service for the affected workspaces.

5.3 The Provider places data protection obligations on each subprocessor that
are no less protective than these, and remains responsible for its
subprocessors.

## 6. International transfers

Customer Personal Data may be processed outside the EEA and the UK, including
in the United States, through the subprocessors in §5. Transfers rely on the
subprocessors' data processing terms, including the standard contractual
clauses, and on their certification under the EU–U.S. Data Privacy Framework
`[OWNER: confirm the Cloudflare and Microsoft DPAs are in place for the
account]`. Where the Provider itself is outside the EEA or UK, the parties
attach the applicable standard contractual clauses `[OWNER: Provider's
country; module]`.

## 7. Data subject requests

The Provider forwards to the Customer, without undue delay, any request it
receives from a data subject about Customer Personal Data, and does not answer
it except on the Customer's instructions. Annex III lists the self-service
tools.

## 8. Return and deletion

8.1 During the service, the Customer's owners and admins can download content
(gallery and library export) and delete content, folders, sharing links and
the workspace itself.

8.2 When a workspace is deleted, its database records are removed at once, and
its stored files are queued for deletion. A background job erases them,
normally within minutes and in any case within a few days. Deleted database
records stay in Cloudflare D1's point-in-time history for up to 30 days.
Private pre-maintenance exports are kept for `[OWNER: retention period]`.

8.3 The workspace audit trail is kept after deletion and is not anonymised
(PLAN.md §4 Q3, Q22). `[OWNER: decide whether workspace customers may ask for
their audit rows to be deleted or exported at the end of the service, and
for how long they are otherwise kept]`.

## 9. Liability, term and law

`[OWNER/LEGAL: liability cap, term, termination, order of precedence,
governing law and jurisdiction]`.

---

## Annex II: technical and organisational measures

Each measure points to where it is implemented or documented. Measures marked
"on main" are not yet in production (`STATUS.md`).

- **Encryption in transit:** HTTPS only, HSTS for one year with subdomains
  (`public/_headers`, `src/worker/index.ts`).
- **Encryption at rest:** Cloudflare encrypts D1 and R2 at rest (provider
  control). OAuth access and refresh tokens are also encrypted by the
  application with AES-GCM (`src/worker/cloud/crypto.ts`, Better Auth
  `encryptOAuthTokens`). Identity tokens are not stored.
- **Access control:** server-enforced roles per workspace (owner, admin,
  editor, viewer; `src/shared/permissions.ts`,
  `src/worker/middleware/permission.ts`). Personal workspaces are private.
  Sharing links are signed capability tokens (`src/worker/share-token.ts`)
  that expire or can be revoked.
- **Authentication:** email verification is required, and accounts are by
  invitation only. Passwords are checked against Have I Been Pwned (on main).
  Optional TOTP two-step sign-in and passkeys (on main). A recent sign-in is
  required for sensitive changes. Rate limits and Cloudflare Turnstile protect
  sign-up, sign-in and recovery.
- **Session management:** HttpOnly, SameSite=Lax, Secure cookies; 7-day
  sessions; a device list with revocation (on main).
- **Logging:** a workspace audit trail. Diagnostics are sanitised and carry no
  tokens or request bodies (`src/worker/privacy-logging.test.ts`). Platform
  request logs are disabled.
- **Input handling:** Zod validation at every boundary. Uploaded files are
  sniffed by their bytes. URL imports are protected against SSRF
  (`src/worker/url-policy.ts`).
- **Resilience:** D1 Time Travel (30 days), private exports before maintenance,
  and a health check every five minutes with an email alert
  (`docs/runbook.md`, `docs/operations/slos.md`).
- **Secure development:** every change passes the quality gates in CI (lint,
  types, unit, workerd and browser tests, end-to-end and accessibility tests,
  Semgrep SAST, gitleaks, dependency review, SBOM and build provenance;
  `SECURITY.md` "Supply chain"). Actions are pinned by SHA and dependencies by
  exact version.
- **Not in place:** malware scanning of uploads, a third-party penetration
  test, and certifications (see `docs/assurance/asvs-5.0-l2.md`, "Gaps").

## Annex III: self-service tools for data subject requests

| Request             | Tool                                                                                                                               |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Access, portability | Account settings, "Download your data" (account records, JSON). Workspace content: Watermarked Images and Saved Watermarks export. |
| Erasure             | Delete the content or the workspace. Members delete their own accounts in Account settings, "Delete account".                      |
| Rectification       | Rename files, presets and folders in the product. Name and email corrections go through `support@lumafoil.com`.                    |
| Restriction         | Revoke sharing links; remove members or lower their role; remove the content.                                                      |
