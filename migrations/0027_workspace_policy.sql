-- Workspace sign-in policy (PLAN.md §4 Q28): a workspace owner or admin can
-- require members to sign in with a passkey or with two-step sign-in. One
-- server-owned row per workspace; a workspace without a row has the policy
-- off, so no backfill is needed. Follows 0026 (append-only audit log).
CREATE TABLE `workspace_policy` (
	`organization_id` text PRIMARY KEY NOT NULL,
	`requires_strong_sign_in` integer DEFAULT false NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "workspace_policy_strong_sign_in" CHECK("workspace_policy"."requires_strong_sign_in" IN (0, 1))
);
--> statement-breakpoint
-- When a session was established with a passkey or an authenticator or backup
-- code (src/worker/auth/recent-authentication.ts). Existing sessions stay
-- NULL: nothing recorded how they signed in, so they do not count as strong.
ALTER TABLE `session` ADD `strong_sign_in_at` integer;
--> statement-breakpoint
-- Absolute session lifetime (PLAN.md §4 Q26): from this release a
-- session ends 30 days after sign-in however often it is used
-- (SESSION_ABSOLUTE_LIFETIME_SECONDS; 2592000000 ms = 30 days). Renewals are
-- capped by the Worker; this brings sessions created before the release under
-- the same cap, so one that is already older than 30 days ends now instead of
-- at its next renewal.
UPDATE `session` SET `expires_at` = `created_at` + 2592000000
WHERE `expires_at` > `created_at` + 2592000000;
