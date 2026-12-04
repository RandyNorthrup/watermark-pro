# Incident response

Written 2026-12-04. How Lumafoil handles an incident when one person runs
the service. Severity levels and objectives are in [slos.md](slos.md); the
procedures themselves (rollback, secret rotation, restore, bans, share
revocation) are in the [runbook](../runbook.md) and are linked, not repeated.
Write the postmortem with the [postmortem template](postmortem-template.md).

Keep identifiers, raw logs, live-tail output, customer email addresses and
anything secret in private operator records, never in this repository or in
a public issue (runbook, introduction).

## Roles

One person (the site owner) holds every role by default. Naming the roles
still matters: it tells the operator which hat they are wearing, and it is the
hand-off list if a second person helps.

| Role          | Responsibility                                                                                      |
| ------------- | --------------------------------------------------------------------------------------------------- |
| Incident lead | Declares the incident and its severity, decides on rollback or forward fix, declares it over        |
| Fixer         | Investigates and changes production (Cloudflare dashboard, Wrangler, a merge to `main`)             |
| Communicator  | Writes the status note and customer emails from the templates below; answers `support@lumafoil.com` |
| Scribe        | Keeps a timestamped private log of what was seen and done; this becomes the postmortem timeline     |

With one person, the scribe log is the one role not to drop: write one line
before each action ("10:42 rolling back to version X") so the postmortem and
any later disclosure can be accurate.

If a trusted helper joins, the owner stays incident lead and hands over
communicator first. Helpers get the least access the task needs; production
credentials are never shared in chat or email (runbook, Secrets and provider
configuration).

## Detection sources

| Source                                                                                           | What it catches                                        | Notes                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Health alert email to the site owner (`src/worker/health-alert.ts`; on `main`, not yet deployed) | D1 unreadable for about 15 minutes                     | One email per streak, at most one per 6 hours, then a "passing again" email. Silent when the Worker, the cron, R2 or email sending is down ([slos.md](slos.md#alerting)) |
| Admin console, Health tab (`/app/admin?section=health`)                                          | Failed D1 reads and their duration, last 24 hours      | Missing rows mean the check could not write; treat a gap in the five-minute series as a failure                                                                          |
| Admin console, Client errors tab (`/app/admin?section=client-errors`)                            | Browser errors by fixed classification and route shape | No messages or stack text by design (`SECURITY.md`)                                                                                                                      |
| Email to `support@lumafoil.com` and GitHub private vulnerability reports                         | Anything users or researchers notice                   | The reporting promise (acknowledgement within three business days) is in [SECURITY.md](../../SECURITY.md#reporting-a-vulnerability)                                      |
| GitHub: failed Deploy or CI runs, Dependabot and code-scanning alerts                            | Bad releases, vulnerable dependencies                  | `docs/ci-cd.md`                                                                                                                                                          |
| Cloudflare dashboard: Workers metrics, D1 and R2 metrics                                         | Error and request rates, platform usage                | Read by hand; no notification is configured yet                                                                                                                          |
| `npx wrangler tail --env production`                                                             | Live requests and sanitized diagnostics                | Only during an authorized investigation; the output contains URLs and stays private (runbook, Observability and privacy)                                                 |
| Cloudflare's public status page                                                                  | Platform-wide incidents                                | Check it before debugging Lumafoil code                                                                                                                                  |

Not available yet: an uptime check from outside Cloudflare, usage threshold
notifications, and persistent logs of sign-in failures or refused requests
(see the gaps in [slos.md](slos.md#known-gaps-summary) and the ASVS
assessment, V16.3, in [asvs-5.0-l2.md](../assurance/asvs-5.0-l2.md)).

## Triage checklist

Work down the list; write each answer in the scribe log.

1. **Is it real?** Reproduce from a signed-out browser and from a signed-in
   test account. Check Cloudflare's status page.
2. **What is affected?** API only (`/api/*`), the static app, sign-in, saving,
   share links, email, a cloud provider? Remember that editing and export run
   in the browser and may still work.
3. **Who is affected?** Everyone, one workspace, one account, one browser.
4. **Is private data exposed, lost or changed?** If yes or unsure, it is a
   SEV1 security incident: go to "Security incidents" below before fixing
   anything else.
5. **Set the severity** from [slos.md](slos.md#severity-levels). Write it
   down with the time.
6. **What changed?** Last deploy (`npx wrangler deployments list --env
production`), last merge to `main`, last migration, secret or provider
   setting change, Cloudflare platform change.
7. **Contain.** Pick the smallest action that stops the harm:
   - Bad release: [Worker rollback](../runbook.md#worker-rollback), after
     checking schema compatibility (the runbook explains why some migrations
     cannot be rolled back across), or a forward fix.
   - Exposed gallery link: revoke it ([incident actions](../runbook.md#incident-actions)).
   - Abusive account: ban it ([incident actions](../runbook.md#incident-actions));
     bans revoke sessions and pending invitations.
   - Exposed secret: plan the rotation with
     [Rotating the authentication secret](../runbook.md#rotating-the-authentication-secret)
     and [Secrets and provider configuration](../runbook.md#secrets-and-provider-configuration);
     rotating `BETTER_AUTH_SECRET` signs everyone out and breaks every share
     link and invitation, which is the intended effect after a leak.
   - Data corruption or deletion: pause writers and scheduled cleanup, take a
     recovery bookmark, then follow
     [Database backup and restore](../runbook.md#database-backup-and-restore).
     D1 restore does not restore R2.
8. **Communicate** (templates below) once the severity is SEV1 or SEV2 and you
   know enough to say what is affected.
9. **Verify the fix** the same way you reproduced the problem, then watch the
   Health tab and dashboard for at least 30 minutes.
10. **Close**: send the resolution note, then schedule the postmortem
    (required for SEV1 and SEV2).

## Security incidents

A security incident is any event where someone may have read, changed or
deleted data they should not have, or obtained a credential.

- Preserve evidence before changing state: export D1 and record a Time
  Travel bookmark (runbook, Database backup and restore), and save the
  relevant private records. Do not delete audit rows.
- Contain first (ban, revoke, rotate), then investigate.
- The audit trail (`audit_log`, admin console Audit tab) records account,
  workspace, invitation, library, gallery, sharing and admin changes with the
  actor. It does not record sign-in attempts or refused requests (ASVS
  V16.3.1 and V16.3.2 in [asvs-5.0-l2.md](../assurance/asvs-5.0-l2.md)), so
  the absence of an audit row is not proof that nothing happened.
- Whether a law requires notifying users or a regulator, and by when, depends
  on where the affected people live. This repository contains no legal advice
  and no legal review has been done (paid legal review is deferred until
  revenue, `STATUS.md`). Write down the facts and the timeline as you go so a
  decision can be made quickly.
- Tell affected users what happened to their data plainly and promptly,
  using the customer email template below.

## Communication

Lumafoil has no status page and no in-app announcement banner. The channels
are direct email from `support@lumafoil.com` to affected users, and replies to
people who wrote in. Accounts are invitation-only, so the affected people are
known.

Rules for every message:

- Say what is affected and what still works, in plain words.
- Say what users should do, if anything (for example "your edits are safe on
  your device; save to the gallery again later").
- Give a time for the next update only if you will be able to send one; "we
  will email again when this is fixed" is always keepable.
- Do not promise a fix time, a cause before it is known, compensation, or
  that data was not affected before you have checked.
- Do not include identifiers, internal hostnames, raw errors or anything from
  a live tail.

### Status note (for replies and a short email)

> **Lumafoil: [signing in / saving to the gallery / share links / everything
> that needs the server] is not working right now.**
> Started: [time, time zone]. Editing photos, videos and PDFs already open on
> your device still works, and nothing you have exported is affected.
> [Optional: what to do meanwhile.] We are working on it and will email again
> when it is fixed.

Update:

> **Update on the Lumafoil problem, [time].** [What changed: cause found /
> fix in progress / partly working again.] [What still does not work.] We
> will email again when it is fixed.

Resolved:

> **Resolved: [the function] is working again** as of [time]. It was not
> working from [start] to [end]. [One sentence on the cause, if known.]
> [Anything users need to do, for example "sign in again".] Thank you for
> your patience; reply to this email if anything still looks wrong.

### Customer email when personal data may be affected

Send only after checking the facts you state. Replace every bracket; delete
any sentence that is not true.

> Subject: Lumafoil: an issue that may have affected your account
>
> Hello [name],
>
> On [date] we found [a plain description: for example "a fault that let a
> signed-in account view photos in another workspace" / "that a share link
> could be opened after it was revoked"].
>
> What happened: [facts, with dates and times].
>
> What it means for you: [which of your data was involved, as far as we
> know; or "we have found no sign that your data was viewed, but we cannot
> rule it out because ..."].
>
> What we have done: [fixed the fault on date; revoked links; signed all
> accounts out].
>
> What you can do: [sign in again / check your share links on the Gallery
> page / change your password if you used it elsewhere].
>
> We will email you again if we learn anything that changes this. You can
> reply to this email with any question.
>
> [Operator name], Lumafoil

## After the incident

- Write the postmortem within five working days for SEV1 and SEV2
  ([template](postmortem-template.md)); keep identifiers in the private copy
  and commit only a redacted summary if one is useful.
- Turn each action item into an entry in
  `docs/plans/production-readiness.md` or a fix with a test, and record it in
  `CHANGELOG.md` when it ships.
- If the incident spent an error budget, follow the
  [error budget policy](slos.md#error-budget-policy).
