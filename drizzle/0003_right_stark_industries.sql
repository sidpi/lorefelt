ALTER TABLE `users` ADD COLUMN `bio` text CHECK(`bio` IS NULL OR length(`bio`) <= 280);--> statement-breakpoint
ALTER TABLE `users` ADD COLUMN `display_name_customized` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD COLUMN `hide_spoilers` integer DEFAULT true NOT NULL;--> statement-breakpoint
CREATE INDEX `users_username_idx` ON `users` (`username`);--> statement-breakpoint
CREATE INDEX `guest_sessions_claimed_by_user_id_idx` ON `guest_sessions` (`claimed_by_user_id`);--> statement-breakpoint
CREATE INDEX `reflections_author_user_id_idx` ON `reflections` (`author_user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `reflections_author_guest_id_idx` ON `reflections` (`author_guest_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `reports_reporter_user_id_idx` ON `reports` (`reporter_user_id`);--> statement-breakpoint
CREATE INDEX `reports_reporter_guest_id_idx` ON `reports` (`reporter_guest_id`);--> statement-breakpoint
CREATE INDEX `votes_voter_user_id_idx` ON `votes` (`voter_user_id`);--> statement-breakpoint
CREATE INDEX `votes_voter_guest_id_idx` ON `votes` (`voter_guest_id`);
