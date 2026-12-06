-- Scoped workspace API tokens for Pro/Team `/api/v1/*` and `@lumafoil/mcp` access.
-- Plaintext secrets are never stored: only the lookup `key_id`, display `key_prefix`,
-- and HKDF-SHA-256 `secret_hash` are persisted. Non-expiring tokens are disallowed.
CREATE TABLE `api_token` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`created_by_user_id` text NOT NULL,
	`name` text NOT NULL,
	`key_id` text NOT NULL,
	`key_prefix` text NOT NULL,
	`secret_hash` text NOT NULL,
	`scopes` text NOT NULL,
	`expires_at` integer NOT NULL,
	`last_used_at` integer,
	`revoked_at` integer,
	`revoked_by_user_id` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by_user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`revoked_by_user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "api_token_expiry_after_creation" CHECK("api_token"."expires_at" > "api_token"."created_at")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `api_token_key_id_unique` ON `api_token` (`key_id`);
--> statement-breakpoint
CREATE INDEX `api_token_org_created_idx` ON `api_token` (`organization_id`, `created_at`);
--> statement-breakpoint
CREATE INDEX `api_token_org_creator_idx` ON `api_token` (`organization_id`, `created_by_user_id`);
