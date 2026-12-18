CREATE TABLE `bookmarks` (
	`user_id` text NOT NULL,
	`dialogue_id` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `dialogue_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`dialogue_id`) REFERENCES `dialogues`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `bookmarks_dialogue_id_idx` ON `bookmarks` (`dialogue_id`);--> statement-breakpoint
CREATE TABLE `dialogue_tags` (
	`dialogue_id` text NOT NULL,
	`tag_slug` text NOT NULL,
	PRIMARY KEY(`dialogue_id`, `tag_slug`),
	FOREIGN KEY (`dialogue_id`) REFERENCES `dialogues`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tag_slug`) REFERENCES `tags`(`slug`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `dialogue_tags_tag_slug_idx` ON `dialogue_tags` (`tag_slug`);--> statement-breakpoint
CREATE TABLE `dialogues` (
	`id` text PRIMARY KEY NOT NULL,
	`game_id` integer NOT NULL,
	`character_name` text,
	`quote_text` text NOT NULL,
	`context_note` text,
	`is_spoiler` integer DEFAULT false NOT NULL,
	`author_user_id` text,
	`author_guest_id` text,
	`author_tier` text NOT NULL,
	`status` text DEFAULT 'published' NOT NULL,
	`weighted_score` real DEFAULT 0 NOT NULL,
	`vote_count` integer DEFAULT 0 NOT NULL,
	`reflection_count` integer DEFAULT 0 NOT NULL,
	`quote_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`author_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`author_guest_id`) REFERENCES `guest_sessions`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "dialogues_quote_text_length_check" CHECK(length(quote_text) <= 1000),
	CONSTRAINT "dialogues_single_author_check" CHECK(((author_user_id IS NOT NULL) + (author_guest_id IS NOT NULL)) = 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `dialogues_game_quote_hash_unique` ON `dialogues` (`game_id`,`quote_hash`);--> statement-breakpoint
CREATE INDEX `dialogues_game_id_created_at_idx` ON `dialogues` (`game_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `dialogues_weighted_score_idx` ON `dialogues` (`weighted_score`);--> statement-breakpoint
CREATE INDEX `dialogues_status_created_at_idx` ON `dialogues` (`status`,`created_at`);--> statement-breakpoint
CREATE TABLE `game_genres` (
	`game_id` integer NOT NULL,
	`genre_id` integer NOT NULL,
	PRIMARY KEY(`game_id`, `genre_id`),
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`genre_id`) REFERENCES `genres`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `game_genres_genre_id_idx` ON `game_genres` (`genre_id`);--> statement-breakpoint
CREATE TABLE `games` (
	`id` integer PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`cover_image_id` text,
	`release_year` integer,
	`first_release_date` integer,
	`igdb_rating` real,
	`quote_count` integer DEFAULT 0 NOT NULL,
	`synced_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `games_slug_unique` ON `games` (`slug`);--> statement-breakpoint
CREATE TABLE `genres` (
	`id` integer PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `genres_slug_unique` ON `genres` (`slug`);--> statement-breakpoint
CREATE TABLE `guest_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`display_name` text NOT NULL,
	`ip_hash` text NOT NULL,
	`ua_hash` text NOT NULL,
	`is_blocked` integer DEFAULT false NOT NULL,
	`claimed_by_user_id` text,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`claimed_by_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `reflections` (
	`id` text PRIMARY KEY NOT NULL,
	`dialogue_id` text NOT NULL,
	`body` text NOT NULL,
	`is_original_poster` integer DEFAULT false NOT NULL,
	`author_user_id` text,
	`author_guest_id` text,
	`author_tier` text NOT NULL,
	`status` text DEFAULT 'published' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`dialogue_id`) REFERENCES `dialogues`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`author_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`author_guest_id`) REFERENCES `guest_sessions`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "reflections_body_length_check" CHECK(length(body) <= 2000),
	CONSTRAINT "reflections_single_author_check" CHECK(((author_user_id IS NOT NULL) + (author_guest_id IS NOT NULL)) = 1)
);
--> statement-breakpoint
CREATE INDEX `reflections_dialogue_id_created_at_idx` ON `reflections` (`dialogue_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `reports` (
	`id` text PRIMARY KEY NOT NULL,
	`dialogue_id` text NOT NULL,
	`reporter_user_id` text,
	`reporter_guest_id` text,
	`reason` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`dialogue_id`) REFERENCES `dialogues`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`reporter_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reporter_guest_id`) REFERENCES `guest_sessions`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "reports_single_reporter_check" CHECK(((reporter_user_id IS NOT NULL) + (reporter_guest_id IS NOT NULL)) = 1)
);
--> statement-breakpoint
CREATE INDEX `reports_dialogue_id_idx` ON `reports` (`dialogue_id`);--> statement-breakpoint
CREATE TABLE `tags` (
	`slug` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`discord_id` text NOT NULL,
	`username` text NOT NULL,
	`display_name` text NOT NULL,
	`avatar_url` text,
	`role` text DEFAULT 'user' NOT NULL,
	`trust_score` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`last_seen_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_discord_id_unique` ON `users` (`discord_id`);--> statement-breakpoint
CREATE TABLE `votes` (
	`id` text PRIMARY KEY NOT NULL,
	`dialogue_id` text NOT NULL,
	`voter_user_id` text,
	`voter_guest_id` text,
	`voter_tier` text NOT NULL,
	`weight` real NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`dialogue_id`) REFERENCES `dialogues`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`voter_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`voter_guest_id`) REFERENCES `guest_sessions`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "votes_single_voter_check" CHECK(((voter_user_id IS NOT NULL) + (voter_guest_id IS NOT NULL)) = 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `votes_dialogue_user_unique` ON `votes` (`dialogue_id`,`voter_user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `votes_dialogue_guest_unique` ON `votes` (`dialogue_id`,`voter_guest_id`);--> statement-breakpoint
CREATE INDEX `votes_dialogue_id_idx` ON `votes` (`dialogue_id`);