import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import type { AuthorTier, DialogueStatus } from "../lib/types";

const now = () => new Date();

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    discordId: text("discord_id").notNull().unique(),
    username: text("username").notNull(),
    displayName: text("display_name").notNull(),
    avatarUrl: text("avatar_url"),
    bio: text("bio"),
    displayNameCustomized: integer("display_name_customized", { mode: "boolean" })
      .notNull()
      .default(false),
    hideSpoilers: integer("hide_spoilers", { mode: "boolean" }).notNull().default(true),
    role: text("role").$type<"user" | "mod" | "admin">().notNull().default("user"),
    trustScore: integer("trust_score").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(now),
    lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" }).notNull().$defaultFn(now),
  },
  (t) => [
    index("users_username_idx").on(t.username),
    check("users_bio_length_check", sql`bio IS NULL OR length(bio) <= 280`),
  ],
);

export const guestSessions = sqliteTable(
  "guest_sessions",
  {
    id: text("id").primaryKey(),
    displayName: text("display_name").notNull(),
    ipHash: text("ip_hash").notNull(),
    uaHash: text("ua_hash").notNull(),
    isBlocked: integer("is_blocked", { mode: "boolean" }).notNull().default(false),
    claimedByUserId: text("claimed_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(now),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("guest_sessions_claimed_by_user_id_idx").on(t.claimedByUserId)],
);

export const games = sqliteTable("games", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  coverImageId: text("cover_image_id"),
  releaseYear: integer("release_year"),
  // IGDB returns first_release_date as Unix seconds.
  firstReleaseDate: integer("first_release_date"),
  igdbRating: real("igdb_rating"),
  quoteCount: integer("quote_count").notNull().default(0),
  syncedAt: integer("synced_at", { mode: "timestamp_ms" }).notNull().$defaultFn(now),
});

export const genres = sqliteTable("genres", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
});

export const gameGenres = sqliteTable(
  "game_genres",
  {
    gameId: integer("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    genreId: integer("genre_id")
      .notNull()
      .references(() => genres.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.genreId] }),
    index("game_genres_genre_id_idx").on(t.genreId),
  ],
);

export const dialogues = sqliteTable(
  "dialogues",
  {
    id: text("id").primaryKey(),
    gameId: integer("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    characterName: text("character_name"),
    quoteText: text("quote_text").notNull(),
    contextNote: text("context_note"),
    isSpoiler: integer("is_spoiler", { mode: "boolean" }).notNull().default(false),
    authorUserId: text("author_user_id").references(() => users.id),
    authorGuestId: text("author_guest_id").references(() => guestSessions.id),
    authorTier: text("author_tier").$type<AuthorTier>().notNull(),
    status: text("status").$type<DialogueStatus>().notNull().default("published"),
    weightedScore: real("weighted_score").notNull().default(0),
    voteCount: integer("vote_count").notNull().default(0),
    reflectionCount: integer("reflection_count").notNull().default(0),
    quoteHash: text("quote_hash").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(now),
  },
  (t) => [
    uniqueIndex("dialogues_game_quote_hash_unique").on(t.gameId, t.quoteHash),
    check("dialogues_quote_text_length_check", sql`length(quote_text) <= 1000`),
    check(
      "dialogues_single_author_check",
      sql`((author_user_id IS NOT NULL) + (author_guest_id IS NOT NULL)) = 1`,
    ),
    index("dialogues_game_id_created_at_idx").on(t.gameId, t.createdAt),
    index("dialogues_weighted_score_idx").on(t.weightedScore),
    index("dialogues_status_created_at_idx").on(t.status, t.createdAt),
    index("dialogues_author_user_id_idx").on(t.authorUserId, t.createdAt),
    index("dialogues_author_guest_id_idx").on(t.authorGuestId, t.createdAt),
  ],
);

export const reflections = sqliteTable(
  "reflections",
  {
    id: text("id").primaryKey(),
    dialogueId: text("dialogue_id")
      .notNull()
      .references(() => dialogues.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    isOriginalPoster: integer("is_original_poster", { mode: "boolean" }).notNull().default(false),
    authorUserId: text("author_user_id").references(() => users.id),
    authorGuestId: text("author_guest_id").references(() => guestSessions.id),
    authorTier: text("author_tier").$type<AuthorTier>().notNull(),
    status: text("status").$type<DialogueStatus>().notNull().default("published"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(now),
  },
  (t) => [
    index("reflections_dialogue_id_created_at_idx").on(t.dialogueId, t.createdAt),
    index("reflections_author_user_id_idx").on(t.authorUserId, t.createdAt),
    index("reflections_author_guest_id_idx").on(t.authorGuestId, t.createdAt),
    check("reflections_body_length_check", sql`length(body) <= 2000`),
    check(
      "reflections_single_author_check",
      sql`((author_user_id IS NOT NULL) + (author_guest_id IS NOT NULL)) = 1`,
    ),
  ],
);

export const tags = sqliteTable("tags", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
});

export const dialogueTags = sqliteTable(
  "dialogue_tags",
  {
    dialogueId: text("dialogue_id")
      .notNull()
      .references(() => dialogues.id, { onDelete: "cascade" }),
    tagSlug: text("tag_slug")
      .notNull()
      .references(() => tags.slug, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.dialogueId, t.tagSlug] }),
    index("dialogue_tags_tag_slug_idx").on(t.tagSlug),
  ],
);

export const votes = sqliteTable(
  "votes",
  {
    id: text("id").primaryKey(),
    dialogueId: text("dialogue_id")
      .notNull()
      .references(() => dialogues.id, { onDelete: "cascade" }),
    voterUserId: text("voter_user_id").references(() => users.id),
    voterGuestId: text("voter_guest_id").references(() => guestSessions.id),
    voterTier: text("voter_tier").$type<AuthorTier>().notNull(),
    weight: real("weight").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(now),
  },
  (t) => [
    uniqueIndex("votes_dialogue_user_unique").on(t.dialogueId, t.voterUserId),
    uniqueIndex("votes_dialogue_guest_unique").on(t.dialogueId, t.voterGuestId),
    index("votes_dialogue_id_idx").on(t.dialogueId),
    index("votes_voter_user_id_idx").on(t.voterUserId),
    index("votes_voter_guest_id_idx").on(t.voterGuestId),
    check(
      "votes_single_voter_check",
      sql`((voter_user_id IS NOT NULL) + (voter_guest_id IS NOT NULL)) = 1`,
    ),
  ],
);

export const bookmarks = sqliteTable(
  "bookmarks",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    dialogueId: text("dialogue_id")
      .notNull()
      .references(() => dialogues.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(now),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.dialogueId] }),
    index("bookmarks_dialogue_id_idx").on(t.dialogueId),
  ],
);

export const reports = sqliteTable(
  "reports",
  {
    id: text("id").primaryKey(),
    dialogueId: text("dialogue_id")
      .notNull()
      .references(() => dialogues.id, { onDelete: "cascade" }),
    reporterUserId: text("reporter_user_id").references(() => users.id),
    reporterGuestId: text("reporter_guest_id").references(() => guestSessions.id),
    reason: text("reason").notNull(),
    status: text("status")
      .$type<"open" | "resolved" | "dismissed">()
      .notNull()
      .default("open"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(now),
  },
  (t) => [
    index("reports_dialogue_id_idx").on(t.dialogueId),
    index("reports_reporter_user_id_idx").on(t.reporterUserId),
    index("reports_reporter_guest_id_idx").on(t.reporterGuestId),
    check(
      "reports_single_reporter_check",
      sql`((reporter_user_id IS NOT NULL) + (reporter_guest_id IS NOT NULL)) = 1`,
    ),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type GuestSession = typeof guestSessions.$inferSelect;
export type NewGuestSession = typeof guestSessions.$inferInsert;
export type Game = typeof games.$inferSelect;
export type NewGame = typeof games.$inferInsert;
export type Genre = typeof genres.$inferSelect;
export type NewGenre = typeof genres.$inferInsert;
export type GameGenre = typeof gameGenres.$inferSelect;
export type DialogueRow = typeof dialogues.$inferSelect;
export type NewDialogue = typeof dialogues.$inferInsert;
export type ReflectionRow = typeof reflections.$inferSelect;
export type NewReflection = typeof reflections.$inferInsert;
export type Tag = typeof tags.$inferSelect;
export type NewTag = typeof tags.$inferInsert;
export type DialogueTag = typeof dialogueTags.$inferSelect;
export type Vote = typeof votes.$inferSelect;
export type NewVote = typeof votes.$inferInsert;
export type Bookmark = typeof bookmarks.$inferSelect;
export type NewBookmark = typeof bookmarks.$inferInsert;
export type Report = typeof reports.$inferSelect;
export type NewReport = typeof reports.$inferInsert;
