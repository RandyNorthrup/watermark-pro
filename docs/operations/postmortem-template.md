# Postmortem template

Copy this file into private operator records for each SEV1 or SEV2 incident
(and any incident that used more than half of an error budget; see
[slos.md](slos.md#error-budget-policy)). Commit only a redacted copy, if any:
no account, workspace or database identifiers, email addresses, raw logs or
secrets.

This review is blameless. It asks how the system, the tools and the process
allowed the problem, not who to blame. People act sensibly on what they know
at the time; if an action looks wrong in hindsight, the question is what
information or guard rail was missing.

---

## [Short title, e.g. "Sign-in refused for 40 minutes after Turnstile key change"]

- **Date of incident:** YYYY-MM-DD
- **Severity:** SEV1 / SEV2 / SEV3 / SEV4 (definitions in [slos.md](slos.md#severity-levels))
- **Status:** draft / final
- **Author:**
- **Production version at the time:** source commit and Worker version ID (private)

### Summary

Two or three sentences: what broke, for whom, for how long, and how it was
fixed.

### Impact

- Who was affected (all users, one workspace, signed-in users only, share
  viewers):
- What they could not do:
- Duration, from first impact to full recovery:
- Data affected (exposed, lost, changed, none; how this was established):
- Error budget used, per objective in [slos.md](slos.md#objectives):

### Timeline

All times in one time zone; say which. Copy from the scribe log.

| Time | Event                                                   |
| ---- | ------------------------------------------------------- |
|      | First impact (as later established)                     |
|      | Detected (how: alert email, user report, dashboard ...) |
|      | Incident declared, severity set                         |
|      | Containment action                                      |
|      | Fix deployed                                            |
|      | Recovery confirmed                                      |
|      | Resolution note sent                                    |

### Detection

- How was it noticed, and how long after it started?
- Would an existing signal have caught it sooner (health alert, Health tab,
  Client errors tab, dashboard)? If no signal existed, say so.

### Root cause and contributing factors

Describe the chain of causes. Keep asking "why did that happen?" until you
reach something a change to code, tests, configuration or process can fix.
List contributing factors separately (for example a missing test, a manual
step without a checklist, a gate that could not run).

### What went well

### What was hard or went badly

### Action items

Each item gets an owner, a place it is tracked, and a test or check that
proves it is done. Prefer items that stop a whole class of problem.

| Action | Type (prevent / detect / mitigate / process) | Tracked in                             | Proof of done      |
| ------ | -------------------------------------------- | -------------------------------------- | ------------------ |
|        |                                              | `docs/plans/production-readiness.md` § | test file or check |

### Customer communication

- Messages sent (dates; templates from
  [incident-response.md](incident-response.md#communication)):
- Follow-up owed to anyone:

### Lessons for the runbook

What should change in [docs/runbook.md](../runbook.md) or
[incident-response.md](incident-response.md)? Make those edits in the same
change that closes the postmortem.
