## Change

Describe the concrete problem and resulting behavior. Link the
`docs/plans/production-readiness.md` item (or the `PLAN.md` decision) it
addresses and update CHANGELOG.md in the same change.

## Verification

- [ ] `npm run quality`
- [ ] `npm run test:e2e` and `npm run security:sast` for UI/security changes
- [ ] Visual review for UI changes; full UI audits when certifying a milestone
- [ ] PLAN.md reviewed; remaining gates and the next slice recorded honestly
- [ ] `STATUS.md` updated if this PR changes the project state (merge, deploy,
      blocker, open PRs or an owner decision)

List executed checks and their results. Identify any unexecuted or failing gate;
an unchecked box is not a pass.
