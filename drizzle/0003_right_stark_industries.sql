PRAGMA foreign_keys=OFF;--> statement-breakpoint
PRAGMA defer_foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `__new_users` (
	`id` text PRIMARY KEY NOT NULL,
	`discord_id` text NOT NULL,
	`username` text NOT NULL,
	`display_name` text NOT NULL,
	`avatar_url` text,
	`bio` text,
	`display_name_customized` integer DEFAULT false NOT NULL,
	`hide_spoilers` integer DEFAULT true NOT NULL,
	`role` text DEFAULT 'user' NOT NULL,
	`trust_score` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`last_seen_at` integer NOT NULL,
	CONSTRAINT "users_bio_length_check" CHECK(bio IS NULL OR length(bio) <= 280)
);
--> statement-breakpoint
INSERT INTO `__new_users`("id", "discord_id", "username", "display_name", "avatar_url", "bio", "display_name_customized", "hide_spoilers", "role", "trust_score", "created_at", "last_seen_at") SELECT "id", "discord_id", "username", "display_name", "avatar_url", NULL, 0, 1, "role", "trust_score", "created_at", "last_seen_at" FROM `users`;--> statement-breakpoint
DROP TABLE `users`;--> statement-breakpoint
ALTER TABLE `__new_users` RENAME TO `users`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `users_discord_id_unique` ON `users` (`discord_id`);--> statement-breakpoint
CREATE INDEX `users_username_idx` ON `users` (`username`);--> statement-breakpoint
CREATE INDEX `guest_sessions_claimed_by_user_id_idx` ON `guest_sessions` (`claimed_by_user_id`);--> statement-breakpoint
CREATE INDEX `reflections_author_user_id_idx` ON `reflections` (`author_user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `reflections_author_guest_id_idx` ON `reflections` (`author_guest_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `reports_reporter_user_id_idx` ON `reports` (`reporter_user_id`);--> statement-breakpoint
CREATE INDEX `reports_reporter_guest_id_idx` ON `reports` (`reporter_guest_id`);--> statement-breakpoint
CREATE INDEX `votes_voter_user_id_idx` ON `votes` (`voter_user_id`);--> statement-breakpoint
CREATE INDEX `votes_voter_guest_id_idx` ON `votes` (`voter_guest_id`);