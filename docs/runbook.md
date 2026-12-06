# Operations runbook

This runbook covers release and recovery for `https://lumafoil.com`. How to run
an incident (roles, triage, communication) is in
[incident response](operations/incident-response.md); objectives, alerting and
severity levels are in [SLOs](operations/slos.md); write postmortems with the
[template](operations/postmortem-template.md). Select the
production environment explicitly. Keep account/database/user identifiers,
exports, bookmarks, credentials, cookies and raw provider responses in private
operator records, outside version control. The ignored `temp/` directory is for
temporary local evidence, not durable backups.

## Identify the deployment

Read the current production configuration in `wrangler.jsonc`, then verify the
Cloudflare identity and target bindings:

```powershell
npx wrangler whoami
npx wrangler d1 info DB --env production
npx wrangler d1 execute DB --remote --env production --command "SELECT id, name, applied_at FROM d1_migrations ORDER BY id"
```

Use the explicit `SELECT` for a read-only preflight. The installed Wrangler
`d1 migrations list` implementation initializes its bookkeeping table with
`CREATE TABLE IF NOT EXISTS`; it is therefore excluded from observation-only
checks. Applying migrations remains a deliberate release step below.

`DB` and `BUCKET` bind D1 and private R2 storage. Objects use workspace-scoped
keys. `AUTH_RATE_LIMITER`, `API_RATE_LIMITER` and `IMPORT_RATE_LIMITER` enforce
configured request limits. Production email uses the Cloudflare sending binding;
`support@lumafoil.com` is the public support contact. The canonical origin is
`https://lumafoil.com`; migration does not require legacy-domain redirects.
Target lookups may print identifiers: keep their output private.

## Release preparation

Reconcile `PLAN.md` and run the required quality, E2E/axe, SAST, screenshot,
Lighthouse and hosted checks. Focused results are not full release certification.
Automated browser gates use isolated storage and generated test secrets, separate
from manual QA and production. E2E, screenshots and Lighthouse share the one
synthetic global Owner in `scripts/lib/test-site-owner.ts`, with independent
sessions. The helper uses the console-only `/api/dev/promote-site-owner`
endpoint and verifies a fresh owner-role session before preparing its workspace.

Before schema or identity changes:

1. Capture a private D1 export and current Time Travel bookmark. Verify a
   recoverable copy of required R2 objects separately.
2. Record aggregate preservation counts and verify the intended site owner
   privately. Pause writers and cleanup when restoring or splitting existing
   data; restoring a database does not merge concurrent changes.
3. Review pending migrations and Worker compatibility. Complete explicit
   operator steps before opening access.
4. Stage complete matching settings and secrets. `env.ts` rejects incomplete
   provider/Turnstile pairs; half-configured running versions can return errors.

### Next production deploy (state on 2026-12-01)

Production runs source `172128c` (deployed 2026-09-13) with D1 at migration 0017. The next deploy applies these migrations from `main`, in order:

| Migration                              | Change                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------ |
| `0018_private-membership.sql`          | Server-owned membership cohort and the two-new-admission budget (PR #21) |
| `0019_recent-authentication.sql`       | Nullable session credential proof (PR #22)                               |
| `0020_workspace_plans.sql`             | Workspace plan records and storage capacity (PR #24)                     |
| `0021_workspace_member_capacity.sql`   | Atomic workspace seat limits (PR #25)                                    |
| `0022_workspace_creation_capacity.sql` | Account-owned workspace creation capacity (PR #26)                       |
| `0023_account_provider_key.sql`        | Drops the Better Auth 1.7.0–1.7.2 `account.issuer` key (PR #40)          |

1. Run the preflight above and confirm the remote list ends at 0017.
2. Before 0023, confirm no duplicate account keys (from `PLAN.md` §3.1):
   `SELECT provider_id, account_id, count(*) FROM account GROUP BY 1, 2 HAVING count(*) > 1;`
   Any row returned blocks the deploy until it is resolved.
3. Take a fresh private D1 export and Time Travel bookmark (see the list
   above). A dry run of 0018–0023 against a production export passed on
   2026-11-07; that export, bookmark and dry-run record are kept in a private
   operator record outside this repository. Repeat the dry run if production
   data changed materially since then.
4. Review the 0018 cutover below: pending invitations beyond two per inviter
   are revoked.
5. Deploy through the normal path (merge to `main`). Deploy currently stops at
   the mobile Lighthouse audit; see [STATUS.md](../STATUS.md).

### Private admission and the initial owner

Site invitations create separate private accounts, never membership in the
inviter's workspace. Collaboration is a separate explicit operation. Exactly
one anchored global Owner exists; workspace ownership does not grant that role.

The M19 membership cutover (`0018_private-membership.sql`; on `main`, pending in
production, where D1 is at 0017) preserves
historical private accounts, content and explicit workspace grants. Historical
accepted invitations do not spend the new grant. Up to two oldest live pending
promises per inviter survive; excess pending promises are revoked. Review those
pending rows before an eventual gated deployment and tell affected members to
reissue only after a reserved slot is freed. Reusable links share the two-new-
admission budget; accepted spend is permanent even after recipient deletion or
rotation. The own-account budget distinguishes used, reserved and available.

New rows default to pending. The initial-owner bootstrap explicitly selects
private membership, while keeping its email unverified until the normal mailbox
flow. Run that tool only after all current migrations; the historical owner
selection path remains a distinct reviewed procedure. A signup whose invitation
is revoked during creation stays pending and receives no workspace access even
if email verification later succeeds. Do not activate such rows with blanket SQL:
the intended invitation/identity must be reviewed, and a removed unadmitted row
can retry normal admission. Public registration stays closed until quotas and
billing policy are certified. Do not treat challenge success, payment or a
workspace role as private membership or site-administration authority.

The credential migration (`0019_recent-authentication.sql`; on `main`, pending in
production)
adds a nullable session proof. Existing sessions remain usable for ordinary
authorized reads/saves/editing but must sign in again before invitations,
sharing/access changes, deletions, administration, cloud credential operations
or billing. A verified-email session or a renewed session is not fresh credential
proof. Operators must not backfill timestamps or repair refusals by changing
session dates. Complete the normal challenged sign-in; roles and membership
remain server checked afterward. Same-account sign-in retains a selection only
after current membership is checked. The dialog returns to a bounded internal
page and never automatically retries the refused mutation. It is not enforced
in production until the next deploy.

### Stripe account boundary — 2026-10-02 (updated 2026-12-01)

Billing code is not on `main`; it lives on the unmerged
`codex/lumafoil-integration` branch, and paid plans stay closed until the owner
says to open them (2026-11-30). The 2026-10-02 note that Stripe Dashboard
sign-in was still pending is superseded: provider-side account and catalogue
state is recorded in the owner's private checkpoint, not in this repository.
The rules below still apply when billing is ported.

Lumafoil must use a new separate Stripe business account under the owner's login.
The first renewed CLI authorization selected an unrelated account and performed
readback only; no catalog, payments or remote secrets were provisioned there.
A CLI project/profile name is a local credential label, not an account-creation
operation. Verify the actual Lumafoil account ID and test/live mode before every
provisioning batch; fail closed on mismatch. The official Stripe Codex plugin
does not by itself establish an authenticated Lumafoil connection.

Service keys remain outside the public repository and are never pasted into chat,
CLI arguments, screenshots or logs. The local CLI credentials file is readable
only by its owner. Expiring interactive CLI keys are not production Worker
credentials. Use a dedicated restricted server key and endpoint signing secret
through Worker secrets after account and sandbox verification. Catalog IDs are
public identifiers; they must still be pinned server-side and bound to the intended
account. No successful redirect or client-selected plan establishes paid access.

For a new database, follow [self-hosting](self-hosting.md). The first-owner tool
creates an unverified account with global role `owner`, without generating a
password or creating an Admin account; mailbox verification and normal recovery
finish setup. Inspect the syntax without changing data:

```powershell
node scripts/bootstrap-owner.mjs --help
node scripts/split-empty-workspace.mjs --help
```

Historical migration 0010 accepts an empty database or exactly one account in its
former `admin` representation. Migration `0012_site_roles.sql` upgrades the
existing anchor to `owner` and the other existing accounts to `user`. Do not
rewrite the historical migration or treat today's owner selector as its old
admin-selection workaround.

For a reviewed pre-owner-guard migration procedure, `--existing-user-id` selects
an explicitly named, verified account as `owner` and assigns every other global
role `user`, leaving no admins. Identities, workspace roles, and content remain
unchanged. The current tool is not a migration planner; see the compatibility
boundary in [self-hosting](self-hosting.md#existing-deployments-and-the-anchored-site-owner).
After anchoring, ownership transfer requires a separately reviewed operator
migration. Normal APIs cannot demote/delete the owner, change the anchor,
impersonate users, or replace another user's email or password.

Migration 0008 is a no-op marker. For an old deployment containing only one
confirmed-empty shared workspace, `split-empty-workspace.mjs` takes exact private
target identifiers and the expected membership count. It refuses changed,
populated or active deployments and applies a temporary transactional migration.
Never weaken its guard to move populated content. See
[private accounts](private-accounts.md) for preconditions and ownership checks.

For that legacy transition, apply the remote schema migrations separately,
perform and verify the guarded private-workspace split, and only then run the
deployment command. Do not let its automatic migration-and-publish sequence
expose the new application before the required data split is complete.

### Deploy

Current state (2026-12-04): every Deploy run from 2026-09 to 2026-12-04 stopped
at the mobile Lighthouse audit, so no migration or publication ran. The owner
then granted a dated exception (PLAN Q25); see [STATUS.md](../STATUS.md).

UI audit exception: while the repository variable `UI_AUDIT_EXCEPTION_UNTIL`
holds a `YYYY-MM-DD` date that has not passed (UTC), the deploy job accepts a
_failed_ UI audit and records a warning on the run. CI gates must still pass,
and skipped or cancelled audits, or a failure before any audit ran
(`audits_ran` from `audit-ui.yml`), still block. Set or end it with
`gh variable set UI_AUDIT_EXCEPTION_UNTIL --body <date>` or
`gh variable delete UI_AUDIT_EXCEPTION_UNTIL`; only the owner grants it.

PRs targeting `main` run automatic CI. A protected main merge starts the same
canonical quality, Semgrep and four-device checks, then the complete Lighthouse
and screenshot audit matrix before production deployment. Any failure blocks
migrations and publication. The owner may explicitly dispatch `deploy.yml` from
main for a retry; both source guards require the current main commit.
`docs/ci-cd.md` records repository controls and verification boundaries.
An explicitly authorized workstation release uses:

```powershell
npm run deploy
```

`scripts/deploy.mjs` builds for production, applies remote migrations with
noninteractive confirmation, refuses pending migrations, then deploys the
resolved build configuration. These steps are not a transaction across Worker
code, D1, R2, DNS and secrets. If a later step fails, inspect which earlier steps
completed before retrying.

Hosted deployment requires `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` in the GitHub `production` environment secrets.
Repository copies are removed only after successful scope relocation.
Scope credentials to the account, zone and Worker/D1/R2/email/DNS actions actually
needed. Never publish their values or raw configuration output.

The Deploy job also attests what it deployed (build provenance for the Worker
bundle, the static-asset manifest and the SBOM, and an SBOM attestation) and
keeps those files as the run's `release-<commit>` artifact for 14 days. To check
a release, follow "Verify a deployed release" in
[SECURITY.md](../SECURITY.md#supply-chain). A failed attestation step fails the
job after the deploy has already happened: the release is live, but treat it as
unattested and rerun Deploy from the same `main` commit.

After deployment, verify health/config, invite-only admission, returning
Google/Microsoft login, verification/reset delivery, cross-account gallery and
preset denial, administrator totals, cloud read/write/native sharing, offline
edits/reconnect, and expired/revoked gallery links. Check the canonical origin,
legal pages, provider callbacks/branding and absence of legacy redirects or
injected analytics. A health response alone does not prove these flows.

### Signed commits

Not required yet (owner decision pending, PLAN.md §4 Q23). Squash merges made in
the GitHub web interface are already signed by GitHub; commits pushed from
workstations and by AI agents are not. To sign your own commits with the SSH key
you already push with (Git 2.34 or later):

```sh
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/id_ed25519.pub
git config --global commit.gpgsign true
git config --global tag.gpgsign true
```

Then add the same public key on GitHub under Settings → SSH and GPG keys → New
SSH key, with key type **Signing key** (an authentication key alone does not
verify signatures). `git log --show-signature -1` checks a commit locally once
`gpg.ssh.allowedSignersFile` lists your key; GitHub shows "Verified" on pushed
commits.

Enforcing it: add a `required_signatures` rule to the `main` ruleset
(`22389750`) and the same entry to its `rules` in
`.github/repository-policy.json`, then run `npm run github:verify`. Only do this
once every committer signs, including AI agents working in local worktrees
(Dependabot's and web-interface commits are signed by GitHub): the rule refuses
unsigned commits on `main`, and GitHub may refuse to merge a pull request that
contains unsigned commits. The repository squash-merges, so the commit that
lands on `main` is created and signed by GitHub; try one pull request with an
unsigned commit right after enabling the rule to see which case applies.

## Secrets and provider configuration

Local secrets belong in ignored `.dev.vars`; `.dev.vars.example` lists names
without values. Production credentials use Worker secrets. Use interactive
input, never literal credentials in command lines or printed generated values:

```powershell
npx wrangler secret put BETTER_AUTH_SECRET --env production
npx wrangler secret put GOOGLE_AUTH_CLIENT_SECRET --env production
npx wrangler secret put MICROSOFT_AUTH_CLIENT_SECRET --env production
npx wrangler secret put TURNSTILE_SECRET_KEY --env production
npx wrangler secret list --env production
```

These are syntax examples, not instructions to rotate every secret each release.
Pair Google account credentials with `GOOGLE_AUTH_CLIENT_ID`; Microsoft with
`MICROSOFT_AUTH_CLIENT_ID` and the configured tenant; Turnstile with
`TURNSTILE_SITE_KEY`. Stage matching changes through a tested version workflow
or planned maintenance window. The deploy script does not make them atomic.

Account callbacks are:

- `https://lumafoil.com/api/auth/callback/google`
- `https://lumafoil.com/api/auth/callback/microsoft`

Account login requests identity scopes only. Cloud storage uses separate client
settings (`GOOGLE_OAUTH_CLIENT_ID`, Picker configuration, `MICROSOFT_CLIENT_ID`,
`DROPBOX_APP_KEY`) and explicit authorization. Do not substitute a cloud client
for an account client or grant file permissions to make login work. Password
users link providers from their authenticated Account page. Microsoft identities
without verified email must complete Lumafoil mailbox verification. Track
credential expiry/renewal in a private operator calendar.

### Key separation and rotation

Each cryptographic domain has its own Worker secret and supports rotation
without breaking the other domains:

- **Authentication (`BETTER_AUTH_SECRET` + `BETTER_AUTH_SECRETS`):** Signs
  session and OAuth state cookies and encrypts Better Auth's stored 2FA TOTP
  secrets, backup codes and sign-in OAuth tokens. To rotate without destroying
  existing 2FA secrets or linked OAuth tokens, set
  `BETTER_AUTH_SECRETS="2:<new-secret>,1:<current-secret>"` (keeping
  `BETTER_AUTH_SECRET` as the legacy fallback for pre-envelope rows). The first
  entry signs new cookies (signing active users out cleanly); remaining entries
  and `BETTER_AUTH_SECRET` remain decryption-only for existing encrypted rows.
- **Share links (`SHARE_TOKEN_SECRET` + `SHARE_TOKEN_PREVIOUS_SECRET`):** Signs
  and verifies public share tokens via HKDF-SHA-256. While unset, the Worker
  falls back to `BETTER_AUTH_SECRET`. To migrate or rotate with zero downtime:
  1. Set `SHARE_TOKEN_PREVIOUS_SECRET` to the outgoing key (`BETTER_AUTH_SECRET`
     during initial separation, or the prior `SHARE_TOKEN_SECRET`).
  2. Set `SHARE_TOKEN_SECRET` to a fresh 32+ byte random secret. Existing links
     keep verifying; newly listed/created links carry signatures from the new
     key.
  3. After the overlap window (or immediately on key compromise), run
     `npx wrangler secret delete SHARE_TOKEN_PREVIOUS_SECRET --env production`.
- **Referral links (`REFERRAL_TOKEN_SECRET` + `REFERRAL_TOKEN_PREVIOUS_SECRET`):**
  Same zero-downtime migration and rotation flow as share links. Existing
  owners' links resolve against their stored `tokenHash` across the active and
  previous keys; once the previous key is deleted, links signed under a retired
  key display as inactive (`url: null`) until the owner clicks Rotate.
- **Cloud-storage credentials (`CLOUD_TOKEN_SECRET` + `CLOUD_TOKEN_PREVIOUS_SECRET`):**
  Encrypts Google Drive, OneDrive and Dropbox OAuth credentials with
  AES-256-GCM (HKDF-SHA-256 + account/provider/purpose AAD). To rotate without
  forcing reconnects:
  1. Set `CLOUD_TOKEN_PREVIOUS_SECRET` to the outgoing `CLOUD_TOKEN_SECRET`.
  2. Set `CLOUD_TOKEN_SECRET` to a fresh 32+ byte random secret. Every token
     refresh automatically re-encrypts both access and refresh tokens under the
     new primary key; existing credentials decrypt cleanly via the previous key.
  3. After connected grants have refreshed (or immediately on compromise, which
     forces affected users to reconnect), delete `CLOUD_TOKEN_PREVIOUS_SECRET`.

Never log secret values. Prove any rotation procedure against isolated state
before modifying production.

## Observability and privacy

```powershell
npx wrangler tail --env production --format pretty
npx wrangler tail --env production --status error
```

Application request logs use route patterns and correlation IDs rather than raw
query strings or parameter values. Unexpected-error diagnostics retain safe
classifications and omit raw stacks, database parameters, OAuth state/tokens,
request bodies and arbitrary provider/account objects. Better Call's raw error
fallback is routed through the sanitized Worker handler. The development mailbox
contains verification links and is forbidden in production.

Browser reports carry finite error classifications, bounded same-origin
compiled-JavaScript coordinates and known route shapes with content identifiers
redacted. Arbitrary exception/rejection messages and stack text are not sent.
The API normalizes direct callers again, and raw user-agent strings are not
stored. These application controls remain necessary even with platform
observability disabled.

Persistent Cloudflare Worker logs and traces are disabled in both Wrangler
environments. A hosted probe showed that even sanitized custom console records
retain request paths in platform enrichment when invocation logs are disabled;
query-string redaction cannot remove bearer credentials embedded in paths.
Query redaction remains configured as a defense, but it is not permission to
enable persistent request-context logs. See the
[hosted privacy evidence](verification/m19/platform-observability-privacy.md).

Live `wrangler tail` remains available with platform persistence disabled. Its
envelope still contains URLs, including path and query values, so use it only
for an authorized investigation and keep captured output in private operator
storage. Do not publish raw tails, provider events, identifiers or screenshots.
Application D1 diagnostics, scheduled health checks and audit records remain
independent of platform-log persistence. Three failed health checks in a row
email the site owner's verified address (`src/worker/health-alert.ts`; on
`main`, not yet deployed). The alert keeps its state in the R2 object
`ops/health-alert-state.json`: it is operational state, not user content, so
ignore it in R2 inventories and reconciliations; deleting it only resets the
failure count. What the alert cannot see (Worker, cron, R2 or email down) is
listed in [SLOs](operations/slos.md#alerting). The site administrator can inspect
totals, moderation, audits, health and errors; workspace audit routes require
that workspace's owner/admin role. Recent-work history is user-specific.

After deploying this configuration, confirm **Workers Logs Disabled** and
**Workers Traces Disabled** on the exact production Worker, verify the generated
deployment configuration and check administrator diagnostics. This local change
does not erase previously stored provider events; review their retention and
access separately. Re-enabling persistence requires a reviewed design and new
hosted proof that bearer paths cannot reach stored metadata. The temporary
probe's passing checks are not production deployment evidence.

## Database backup and restore

Use the binding and an explicitly private output location:

```powershell
npx wrangler d1 export DB --remote --env production --output <private-backup.sql>
npx wrangler d1 time-travel info DB --env production
```

Replace angle-bracket parameters before running commands. Keep exports and
bookmarks in access-controlled storage outside the repository. Time Travel
currently retains seven days on Free and thirty on Paid; verify the plan and
available bookmark. Restoring overwrites D1 and cancels in-flight queries.
Capture a current recovery bookmark first.
[Cloudflare Time Travel documentation](https://developers.cloudflare.com/d1/reference/time-travel/).

For SQL-export recovery, use [the private replay preparation guide](recovery-sql.md)
before executing the export. The verified legacy export failed direct D1 replay
because data preceded a referenced table. The preparation helper verifies the
recorded hash and produces tables, data, then indexes/triggers in a new private
directory outside Git. It executes no backup rows and contacts no database.
Keep a replay target unserved until all phases and independent integrity,
account-preservation and access checks pass. See
[the isolated D1 rehearsal](verification/m19/d1-restore-rehearsal.md) for the
actual missing-table failure, successful replay and guarded workspace split.

```powershell
npx wrangler d1 time-travel restore DB --env production --bookmark <private-bookmark>
```

D1 recovery does not restore R2 objects. An older snapshot can reference deleted
objects or roll back upload receipts and admission state. Pause writers and
scheduled cleanup, restore coordinated state, reconcile D1 references with R2,
and verify private access before resuming. This repository does not provide an
automatic coordinated D1-plus-R2 disaster restore.

## Audit log retention

Stated 2026-12-04 (PLAN.md §4 Q3). Audit rows are kept for the life of the
service. Nothing deletes them on a schedule, and they stay when a workspace or
account is deleted (`audit_log` has no foreign keys). The privacy notice says
the same; a shorter period needs an owner decision and a privacy-notice change
before it applies.

Migration `0026_audit_log_append_only` adds two triggers,
`audit_log_no_update` and `audit_log_no_delete`, so any `UPDATE` or `DELETE`
on `audit_log` fails with `audit_log is append-only`, whoever issues it.
Inserts are unaffected. Check that both exist after a deploy or restore:

```powershell
npx wrangler d1 execute DB --remote --env production --command "SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'audit_log' ORDER BY name"
```

Restores keep the guarantee. The SQL-export preparation helper writes triggers
in its last phase, after the data, so a replay inserts the audit rows first and
then re-creates the triggers. A Time Travel restore to a point before 0026 was
applied also rolls back `d1_migrations`, so `npm run db:migrate:remote` applies
0026 again; run it before reopening writes.

Workspace owners and admins export their own workspace's history from the
audit page (CSV or JSON, after a recent sign-in; each export is itself
audited). For an operator-side copy, use a read-only `SELECT` through
`wrangler d1 execute` or the private D1 export above.

### Purging audit rows when the law requires it

Removing or redacting audit rows is never a routine operation. Do it only for
a documented legal obligation (for example an erasure request that overrides
the accountability purpose, or a court order), and only in a controlled
maintenance step:

1. Record the legal basis, the exact scope (the `WHERE` clause) and who
   approved it in the private operator record, not in this repository.
2. Take a private D1 export and a Time Travel bookmark (see above).
3. Write one private SQL file that drops the trigger, makes the reviewed
   change and re-creates the trigger with the exact SQL from migration 0026,
   then appends a row that records the purge without repeating the removed
   data:

   ```sql
   DROP TRIGGER audit_log_no_delete;
   DELETE FROM audit_log WHERE <reviewed condition>;
   CREATE TRIGGER audit_log_no_delete BEFORE DELETE ON audit_log
   BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;
   INSERT INTO audit_log (id, action, target_type, metadata, created_at)
   VALUES (lower(hex(randomblob(16))), 'operator.audit_purged', 'audit_log',
     json_object('reference', '<private record reference>', 'rows', changes()),
     CAST(unixepoch('subsec') * 1000 AS INTEGER));
   ```

   For a redaction (for example clearing `actor_name`), use
   `audit_log_no_update` and `UPDATE` in the same shape.

4. Run it with
   `npx wrangler d1 execute DB --remote --env production --file <private-purge.sql>`,
   then run the trigger check above. Both triggers must be listed; if either
   is missing, re-create it from migration 0026 before doing anything else.
5. Keep the file with the private record. Never commit it.

`changes()` in the `INSERT` reports the `DELETE`'s row count because no other
`INSERT`, `UPDATE` or `DELETE` runs in between; keep that order. Locally, discard the whole database instead of
deleting rows: remove `.wrangler/state` and run `npm run db:migrate:local`.

## Storage and failed uploads

Gallery/logo APIs verify session, supplied account binding, workspace membership
and role. Offline replay requires the expected account binding. Stream caps
precede parsing; individual file sizes and signatures are also checked. D1
atomically reserves count and the shared photo/logo byte budget, including
thumbnails, before R2 writes.

Metadata, audit and committed receipt form one D1 batch. A lost database reply
cannot delete a committed file. Deletion first removes accessible metadata and
persists cleanup. Failed R2 deletion keeps its quota charge and retries on later
uploads and scheduled maintenance. Do not delete receipts/reservations to clear
a quota warning.

Inspect private `upload_reservation` status counts and scoped usage when
troubleshooting. Restore D1/R2 availability so recovery can retry. Committed and
deleted receipts prevent duplicate or resurrected offline uploads. Migration
0009 charges old thumbnails the former 1 MiB maximum because their actual size
was not recorded; new uploads record exact sizes. Database guards prevent
referenced-logo deletion and workspace deletion with content/pending cleanup.

Installed Wrangler `r2 object` supports `get`, `put` and `delete`; it has no
`r2 object list`. Use the dashboard or authenticated R2 API for scoped inventory.
Normal deletion must use the app to coordinate metadata, audit and cleanup.
Manual object operations require a private inventory and a matching database
reconciliation plan.

## Worker rollback

```powershell
npx wrangler deployments list --env production
npx wrangler rollback <compatible-version-id> --env production
```

Choose a known compatible version from available history. Worker rollback
changes code and associated configuration, not D1/R2 data.
[Cloudflare rollback documentation](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/).

The migrations are not all behaviorally additive. Singleton-admin constraints,
private admission, operator workspace splitting and upload reservations change
required invariants. Older code may omit controls or disagree with the schema.
Do not cross those boundaries without a reviewed compatible release and an
explicit data/secret recovery plan. Prefer a tested forward fix when rollback
would reopen admission or bypass storage recovery.

## Incident actions

| Situation                 | Action                                                                                                                                                |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Exposed gallery link      | Revoke it in the authorized workspace. New requests fail; prior downloads cannot be recalled.                                                         |
| Exposed native cloud link | Revoke/change permissions with that provider; gallery-link revocation does not revoke provider links.                                                 |
| Abusive account           | The site administrator bans it; server sessions and pending targeted/reusable invitations are revoked. Existing invitees remain independent accounts. |
| Credential exposure       | Identify the affected credential privately and plan its full rotation/recovery impact without publishing secret material.                             |
| Bad release               | Check code, schema, configuration and secret compatibility before choosing rollback or a forward fix.                                                 |
| Corruption/deletion       | Pause writers/cleanup, capture recovery points, restore coordinated D1/R2 state and verify isolation.                                                 |
| Reserved storage          | Inspect durable cleanup/status counts and service failures; restore connectivity rather than deleting receipts.                                       |
| Missing email             | Check provider settings, verified sender/domain and delivery errors without logging verification links.                                               |
| Revoked offline session   | Server access fails at the next identity check/reconnect; revocation cannot remotely erase disconnected copies.                                       |

Rate-limit values live in `src/shared/constants.ts` and Wrangler bindings; change
them together. Invitation/referral limits live in `src/shared/api-accounts.ts`.
Re-run boundary and concurrency tests when changing those policies.
