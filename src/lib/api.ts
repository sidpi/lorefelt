import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1Database } from "@cloudflare/workers-types";
import { and, eq, sql, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { drizzle } from "drizzle-orm/d1";
import { NextResponse } from "next/server";
import { z } from "zod";
import * as schema from "@/db/schema";
import {
  bookmarks,
  dialogueTags,
  dialogues,
  gameGenres,
  games as gamesTable,
  genres as genresTable,
  guestSessions,
  reflections,
  tags as tagsTable,
  votes,
} from "@/db/schema";
import type { IgdbGame } from "@/lib/igdb";
import { quoteHash } from "@/lib/quote-hash";
import { TRENDING_HALF_LIFE_HOURS, trending } from "@/lib/ranking";
import {
  MAX_QUOTE_LENGTH,
  MAX_REFLECTION_LENGTH,
  MAX_TAGS,
  TIER_VOTE_WEIGHT,
  TIER_WEIGHT,
  type ApiError,
  type ApiErrorCode,
  type AuthorTier,
  type Dialogue,
  type DialogueAuthor,
  type DialogueDetail,
  type FeedSort,
  type GameDetail,
  type GameSummary,
  type Genre,
  type ProfileStats,
  type Reflection,
  type Tag,
} from "@/lib/types";

export interface AppEnv {
  DB: D1Database;
  AUTH_SECRET?: string;
  AUTH_DISCORD_ID?: string;
  AUTH_DISCORD_SECRET?: string;
  GUEST_SESSION_SECRET?: string;
  TURNSTILE_SECRET_KEY?: string;
  TWITCH_CLIENT_ID?: string;
  TWITCH_CLIENT_SECRET?: string;
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
}

export const PAGE_SIZE = 20;
const TRENDING_WINDOW = 500;
const GUEST_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const DEV_GUEST_SECRET = "lorefelt-development-guest-session-secret";

export const GUEST_COOKIE_NAME = "lorefelt_guest";

const DEFAULT_ERROR_MESSAGES: Record<ApiErrorCode, string> = {
  rate_limited: "Too many requests. Please wait a moment before trying again.",
  validation_failed: "That request could not be validated.",
  unauthorized: "Sign in with Discord or enter as a guest to continue.",
  duplicate: "That line is already in the archive for this game.",
  turnstile_failed: "Human verification failed. Please try again.",
  not_found: "The requested item could not be found.",
  server_error: "Something went wrong while contacting the server.",
};

export function jsonResponse<T>(body: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(body, init);
}

export function apiError(
  code: ApiErrorCode,
  status: number,
  message?: string,
  retryAfterSeconds?: number,
): NextResponse {
  const body: ApiError = {
    error: message ?? DEFAULT_ERROR_MESSAGES[code],
    code,
  };
  if (retryAfterSeconds !== undefined) {
    body.retryAfterSeconds = retryAfterSeconds;
  }
  const headers = new Headers();
  if (retryAfterSeconds !== undefined) {
    headers.set("Retry-After", String(retryAfterSeconds));
  }
  return NextResponse.json(body, { status, headers });
}

export function serverError(error: unknown): NextResponse {
  console.error("api_error", error);
  return apiError("server_error", 500);
}

export async function getAppEnv(): Promise<AppEnv> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return env as unknown as AppEnv;
  } catch {
    return process.env as unknown as AppEnv;
  }
}

export function envValue(env: AppEnv, key: keyof AppEnv): string | undefined {
  const value = env[key];
  if (typeof value === "string" && value.length > 0) return value;
  const fromProcess = process.env[String(key)];
  return fromProcess && fromProcess.length > 0 ? fromProcess : undefined;
}

export function createDb(client: D1Database) {
  return drizzle(client as never, { schema });
}

export type AppDb = ReturnType<typeof createDb>;

const dbCache = new WeakMap<object, AppDb>();

export async function getDb(): Promise<AppDb> {
  const env = await getAppEnv();
  if (!env.DB) {
    throw new Error('D1 binding "DB" is not configured');
  }
  const binding = env.DB as unknown as object;
  const cached = dbCache.get(binding);
  if (cached) return cached;
  const db = createDb(env.DB);
  dbCache.set(binding, db);
  return db;
}

export async function readJsonBody(request: Request): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* Validation                                                                  */
/* -------------------------------------------------------------------------- */

export const guestHandlePattern = /^[a-z0-9_-]{3,24}$/;
export const reservedGuestHandles = new Set([
  "admin",
  "mod",
  "moderator",
  "staff",
  "discord",
  "lorefelt",
]);

export function validateGuestHandle(raw: string): { ok: true; value: string } | { ok: false } {
  const value = raw.trim();
  if (!value || value.startsWith("@")) return { ok: false };
  if (!guestHandlePattern.test(value)) return { ok: false };
  if (reservedGuestHandles.has(value)) return { ok: false };
  return { ok: true, value };
}

export const guestSessionSchema = z
  .object({
    displayName: z.string(),
    turnstileToken: z.string().min(1),
    honeypot: z.string().optional(),
  })
  .strict();

export const createDialogueSchema = z
  .object({
    gameId: z.number().int().positive(),
    characterName: z.string().trim().max(120).optional(),
    quoteText: z.string().trim().min(1).max(MAX_QUOTE_LENGTH),
    contextNote: z.string().trim().max(200).optional(),
    isSpoiler: z.boolean(),
    reflection: z.string().trim().max(MAX_REFLECTION_LENGTH).optional(),
    tagSlugs: z.array(z.string()).max(MAX_TAGS).default([]),
  })
  .strict();

export const reflectionSchema = z
  .object({
    body: z.string().trim().min(1).max(MAX_REFLECTION_LENGTH),
  })
  .strict();

export function normalizeTagSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^#+/, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

export function slugifyGameName(raw: string): string {
  return raw
    .normalize("NFKD")
    .trim()
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export function buildFtsQuery(raw: string): string {
  const tokens = raw.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return tokens
    .slice(0, 6)
    .map((token) => `"${token}"*`)
    .join(" AND ");
}

/* -------------------------------------------------------------------------- */
/* Crypto and guest sessions                                                   */
/* -------------------------------------------------------------------------- */

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", textEncoder.encode(input));
  return hex(digest);
}

export async function hashIp(ip: string, secret: string): Promise<string> {
  return sha256Hex(`${ip}|${secret}`);
}

let warnedGuestSecret = false;

export function resolveGuestSecret(envSecret?: string): string {
  const secret = envSecret || process.env.GUEST_SESSION_SECRET;
  if (secret) return secret;
  if (!warnedGuestSecret) {
    warnedGuestSecret = true;
    console.warn("GUEST_SESSION_SECRET is not set; using a development-only secret.");
  }
  return DEV_GUEST_SECRET;
}

export interface GuestTokenPayload {
  v: 1;
  id: string;
  name: string;
  exp: number;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const padding = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  const binary = atob(padded + padding);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function signGuestToken(payload: GuestTokenPayload, secret: string): Promise<string> {
  const body = base64UrlEncode(textEncoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(secret), textEncoder.encode(body));
  return `v1.${body}.${base64UrlEncode(new Uint8Array(signature))}`;
}

export async function verifyGuestToken(
  token: string,
  secret: string,
  now: number = Date.now(),
): Promise<GuestTokenPayload | null> {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return null;
  try {
    const valid = await crypto.subtle.verify(
      "HMAC",
      await hmacKey(secret),
      base64UrlDecode(parts[2]),
      textEncoder.encode(parts[1]),
    );
    if (!valid) return null;
    const payload = JSON.parse(textDecoder.decode(base64UrlDecode(parts[1]))) as GuestTokenPayload;
    if (payload.v !== 1 || typeof payload.id !== "string" || typeof payload.name !== "string") {
      return null;
    }
    if (typeof payload.exp !== "number" || payload.exp <= now) return null;
    return payload;
  } catch {
    return null;
  }
}

export function readCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [rawName, ...rawValue] = part.trim().split("=");
    if (rawName === name) return rawValue.join("=");
  }
  return null;
}

export async function createGuestSession(
  request: Request,
  displayName: string,
): Promise<{ sessionId: string; token: string; expiresAt: Date }> {
  const db = await getDb();
  const env = await getAppEnv();
  const secret = resolveGuestSecret(envValue(env, "GUEST_SESSION_SECRET"));
  const ip = clientIp(request);
  const ua = request.headers.get("user-agent") ?? "unknown";
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + GUEST_SESSION_TTL_MS);

  await db.insert(guestSessions).values({
    id: sessionId,
    displayName,
    ipHash: await hashIp(ip, secret),
    uaHash: await sha256Hex(ua),
    isBlocked: false,
    expiresAt,
    createdAt: new Date(),
  });

  const token = await signGuestToken(
    { v: 1, id: sessionId, name: displayName, exp: expiresAt.getTime() },
    secret,
  );
  return { sessionId, token, expiresAt };
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return (
    request.headers.get("cf-connecting-ip") ??
    forwarded?.split(",")[0]?.trim() ??
    "unknown"
  );
}

let warnedTurnstile = false;

export async function verifyTurnstile(
  secret: string | undefined,
  token: string,
  ip: string,
): Promise<boolean> {
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      if (!warnedTurnstile) {
        warnedTurnstile = true;
        console.warn("TURNSTILE_SECRET_KEY is not set; guest verification is disabled.");
      }
      return false;
    }
    if (!warnedTurnstile) {
      warnedTurnstile = true;
      console.warn("TURNSTILE_SECRET_KEY is not set; allowing guest sessions in development.");
    }
    return true;
  }

  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip && ip !== "unknown") body.set("remoteip", ip);
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
    });
    if (!response.ok) return false;
    const result = (await response.json()) as { success?: boolean };
    return result.success === true;
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/* Feed cursors                                                                */
/* -------------------------------------------------------------------------- */

export interface FeedCursor {
  sort: FeedSort;
  score: number;
  createdAt: number;
  id: string;
}

const FEED_SORTS: readonly FeedSort[] = ["top", "trending", "recent", "discord"];

export function isFeedSort(value: string | null | undefined): value is FeedSort {
  return typeof value === "string" && (FEED_SORTS as readonly string[]).includes(value);
}

export function encodeCursor(cursor: FeedCursor): string {
  return base64UrlEncode(textEncoder.encode(JSON.stringify(cursor)));
}

export function decodeCursor(raw: string): FeedCursor | null {
  try {
    const value = JSON.parse(textDecoder.decode(base64UrlDecode(raw))) as Partial<FeedCursor>;
    if (
      !isFeedSort(value.sort) ||
      typeof value.score !== "number" ||
      typeof value.createdAt !== "number" ||
      typeof value.id !== "string"
    ) {
      return null;
    }
    return { sort: value.sort, score: value.score, createdAt: value.createdAt, id: value.id };
  } catch {
    return null;
  }
}

export interface ParsedFeedQuery {
  game?: string;
  genre?: string;
  tag?: string;
  sort: FeedSort;
  spoilers: "hide" | "show";
  cursor: FeedCursor | null;
}

const FILTER_PATTERN = /^[a-z0-9-]{1,100}$/;

function cleanFilter(value: string | null): string | undefined | false {
  if (value === null) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return FILTER_PATTERN.test(trimmed) ? trimmed : false;
}

export function parseFeedParams(
  params: URLSearchParams,
): { ok: true; value: ParsedFeedQuery } | { ok: false; message: string } {
  const sortRaw = params.get("sort");
  if (sortRaw !== null && !isFeedSort(sortRaw)) {
    return { ok: false, message: "Unknown feed sort." };
  }
  const sort: FeedSort = isFeedSort(sortRaw) ? sortRaw : "top";
  const spoilers = params.get("spoilers") === "show" ? "show" : "hide";

  const game = cleanFilter(params.get("game"));
  const genre = cleanFilter(params.get("genre"));
  const tag = cleanFilter(params.get("tag"));
  if (game === false || genre === false || tag === false) {
    return { ok: false, message: "Feed filters may only contain letters, numbers and dashes." };
  }

  let cursor: FeedCursor | null = null;
  const cursorRaw = params.get("cursor");
  if (cursorRaw) {
    cursor = decodeCursor(cursorRaw);
    if (!cursor || cursor.sort !== sort) {
      return { ok: false, message: "Invalid feed cursor." };
    }
  }

  return { ok: true, value: { game, genre, tag, sort, spoilers, cursor } };
}

/* -------------------------------------------------------------------------- */
/* DTO mapping and queries                                                     */
/* -------------------------------------------------------------------------- */

export interface ActorRef {
  tier: AuthorTier;
  id: string;
  handle: string;
  avatarUrl: string | null;
}

interface FeedRow {
  id: string;
  character_name: string | null;
  quote_text: string;
  context_note: string | null;
  is_spoiler: number | boolean;
  author_tier: AuthorTier;
  vote_count: number;
  weighted_score: number;
  reflection_count: number;
  created_at: number;
  game_id: number;
  game_slug: string;
  game_name: string;
  game_cover_image_id: string | null;
  game_release_year: number | null;
  game_quote_count: number;
  author_handle: string | null;
  author_avatar_url: string | null;
  tags_json: string | null;
  op_reflection_json: string | null;
  has_voted: number | boolean;
  is_bookmarked: number | boolean;
}

interface GameRow {
  id: number;
  slug: string;
  name: string;
  cover_image_id: string | null;
  release_year: number | null;
  quote_count: number;
}

function toIso(value: number): string {
  return new Date(value).toISOString();
}

function mapTags(raw: string | null): Tag[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is { slug: string; name: string } =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof (item as { slug?: unknown }).slug === "string" &&
          typeof (item as { name?: unknown }).name === "string",
      )
      .map((item) => ({ slug: item.slug, name: item.name }));
  } catch {
    return [];
  }
}

function mapGame(row: {
  game_id: number;
  game_slug: string;
  game_name: string;
  game_cover_image_id: string | null;
  game_release_year: number | null;
  game_quote_count: number;
}): GameSummary {
  return {
    id: row.game_id,
    slug: row.game_slug,
    name: row.game_name,
    coverImageId: row.game_cover_image_id,
    releaseYear: row.game_release_year,
    quoteCount: row.game_quote_count,
  };
}

function mapGameRow(row: GameRow): GameSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    coverImageId: row.cover_image_id,
    releaseYear: row.release_year,
    quoteCount: row.quote_count,
  };
}

function mapAuthor(row: FeedRow): DialogueAuthor {
  return {
    handle: row.author_handle ?? "unknown",
    tier: row.author_tier,
    avatarUrl: row.author_tier === "discord" ? row.author_avatar_url : null,
  };
}

function feedSelect(actor: ActorRef | null): SQL {
  const userId = actor?.tier === "discord" ? actor.id : null;
  const guestId = actor?.tier === "guest" ? actor.id : null;
  const hasVoted =
    userId !== null
      ? sql`EXISTS(SELECT 1 FROM votes v WHERE v.dialogue_id = d.id AND v.voter_user_id = ${userId})`
      : guestId !== null
        ? sql`EXISTS(SELECT 1 FROM votes v WHERE v.dialogue_id = d.id AND v.voter_guest_id = ${guestId})`
        : sql`0`;
  const isBookmarked =
    userId !== null
      ? sql`EXISTS(SELECT 1 FROM bookmarks b WHERE b.dialogue_id = d.id AND b.user_id = ${userId})`
      : sql`0`;

  return sql`SELECT
    d.id AS id,
    d.character_name AS character_name,
    d.quote_text AS quote_text,
    d.context_note AS context_note,
    d.is_spoiler AS is_spoiler,
    d.author_tier AS author_tier,
    d.vote_count AS vote_count,
    d.weighted_score AS weighted_score,
    d.reflection_count AS reflection_count,
    d.created_at AS created_at,
    g.id AS game_id,
    g.slug AS game_slug,
    g.name AS game_name,
    g.cover_image_id AS game_cover_image_id,
    g.release_year AS game_release_year,
    g.quote_count AS game_quote_count,
    COALESCE(u.display_name, gs.display_name) AS author_handle,
    u.avatar_url AS author_avatar_url,
    (SELECT json_group_array(json_object('slug', t.slug, 'name', t.name))
       FROM (SELECT t2.slug AS slug, t2.name AS name
             FROM dialogue_tags dt2
             JOIN tags t2 ON t2.slug = dt2.tag_slug
             WHERE dt2.dialogue_id = d.id
             ORDER BY t2.name ASC
             LIMIT 3) t) AS tags_json,
    (SELECT json_object('id', r.id, 'body', r.body, 'createdAt', r.created_at)
       FROM reflections r
       WHERE r.dialogue_id = d.id AND r.is_original_poster = 1 AND r.status = 'published'
       ORDER BY r.created_at ASC
       LIMIT 1) AS op_reflection_json,
    ${hasVoted} AS has_voted,
    ${isBookmarked} AS is_bookmarked
  FROM dialogues d
  JOIN games g ON g.id = d.game_id
  LEFT JOIN users u ON u.id = d.author_user_id
  LEFT JOIN guest_sessions gs ON gs.id = d.author_guest_id`;
}

function mapFeedRow(row: FeedRow): Dialogue {
  const author = mapAuthor(row);
  let opReflection: Reflection | null = null;
  if (row.op_reflection_json) {
    try {
      const parsed = JSON.parse(row.op_reflection_json) as {
        id: string;
        body: string;
        createdAt: number;
      };
      opReflection = {
        id: parsed.id,
        dialogueId: row.id,
        body: parsed.body,
        isOriginalPoster: true,
        author,
        createdAt: toIso(parsed.createdAt),
      };
    } catch {
      opReflection = null;
    }
  }

  return {
    id: row.id,
    game: mapGame(row),
    characterName: row.character_name,
    quoteText: row.quote_text,
    contextNote: row.context_note,
    isSpoiler: Boolean(row.is_spoiler),
    author,
    tags: mapTags(row.tags_json).slice(0, 3),
    voteCount: row.vote_count,
    weightedScore: row.weighted_score,
    reflectionCount: row.reflection_count,
    hasVoted: Boolean(row.has_voted),
    isBookmarked: Boolean(row.is_bookmarked),
    createdAt: toIso(row.created_at),
    opReflection,
  };
}

function trendingKey(score: number, createdAt: number): number {
  return (
    Math.log2(Math.max(score, 1e-9)) +
    createdAt / (TRENDING_HALF_LIFE_HOURS * 3_600_000)
  );
}

function isAfterTrendingCursor(
  dialogue: Dialogue,
  cursor: FeedCursor,
): boolean {
  const createdAt = Date.parse(dialogue.createdAt);
  const key = trendingKey(dialogue.weightedScore, createdAt);
  const cursorKey = trendingKey(cursor.score, cursor.createdAt);
  if (key < cursorKey - 1e-9) return true;
  if (Math.abs(key - cursorKey) <= 1e-9) {
    if (createdAt < cursor.createdAt) return true;
    if (createdAt === cursor.createdAt) return dialogue.id < cursor.id;
  }
  return false;
}

export async function listDialogues(
  db: AppDb,
  query: ParsedFeedQuery,
  actor: ActorRef | null,
): Promise<{ items: Dialogue[]; nextCursor: string | null }> {
  const conditions: SQL[] = [sql`d.status = 'published'`];
  if (query.spoilers === "hide") conditions.push(sql`d.is_spoiler = 0`);
  if (query.game) conditions.push(sql`g.slug = ${query.game}`);
  if (query.tag) {
    conditions.push(
      sql`EXISTS(SELECT 1 FROM dialogue_tags dt WHERE dt.dialogue_id = d.id AND dt.tag_slug = ${query.tag})`,
    );
  }
  if (query.genre) {
    conditions.push(
      sql`EXISTS(SELECT 1 FROM game_genres gg JOIN genres ge ON ge.id = gg.genre_id WHERE gg.game_id = d.game_id AND ge.slug = ${query.genre})`,
    );
  }
  if (query.sort === "discord") conditions.push(sql`d.author_tier = 'discord'`);

  const cursor = query.cursor;
  if (cursor && query.sort !== "trending") {
    if (query.sort === "recent") {
      conditions.push(
        sql`(d.created_at < ${cursor.createdAt} OR (d.created_at = ${cursor.createdAt} AND d.id < ${cursor.id}))`,
      );
    } else {
      conditions.push(
        sql`(d.weighted_score < ${cursor.score}
          OR (d.weighted_score = ${cursor.score} AND d.created_at < ${cursor.createdAt})
          OR (d.weighted_score = ${cursor.score} AND d.created_at = ${cursor.createdAt} AND d.id < ${cursor.id}))`,
      );
    }
  }

  const where = sql.join(conditions, sql` AND `);
  const order =
    query.sort === "recent"
      ? sql`d.created_at DESC, d.id DESC`
      : query.sort === "trending"
        ? sql`d.weighted_score DESC`
        : sql`d.weighted_score DESC, d.created_at DESC, d.id DESC`;
  const limit = query.sort === "trending" ? TRENDING_WINDOW : PAGE_SIZE + 1;

  const rows = await db.all<FeedRow>(
    sql`${feedSelect(actor)} WHERE ${where} ORDER BY ${order} LIMIT ${limit}`,
  );

  if (query.sort === "trending") {
    const now = new Date();
    const sorted = rows
      .map(mapFeedRow)
      .sort(
        (left, right) =>
          trending(right.weightedScore, right.createdAt, now) -
            trending(left.weightedScore, left.createdAt, now) ||
          Date.parse(right.createdAt) - Date.parse(left.createdAt) ||
          (right.id > left.id ? 1 : right.id < left.id ? -1 : 0),
      )
      .filter((item) => (cursor ? isAfterTrendingCursor(item, cursor) : true));

    const page = sorted.slice(0, PAGE_SIZE);
    const last = page[page.length - 1];
    return {
      items: page,
      nextCursor:
        sorted.length > PAGE_SIZE && last
          ? encodeCursor({
              sort: "trending",
              score: last.weightedScore,
              createdAt: Date.parse(last.createdAt),
              id: last.id,
            })
          : null,
    };
  }

  const items = rows.map(mapFeedRow);
  const page = items.slice(0, PAGE_SIZE);
  const last = page[page.length - 1];
  return {
    items: page,
    nextCursor:
      items.length > PAGE_SIZE && last
        ? encodeCursor({
            sort: query.sort,
            score: last.weightedScore,
            createdAt: Date.parse(last.createdAt),
            id: last.id,
          })
        : null,
  };
}

export async function getDialogue(
  db: AppDb,
  id: string,
  actor: ActorRef | null,
): Promise<Dialogue | null> {
  const row = await db.get<FeedRow>(
    sql`${feedSelect(actor)} WHERE d.id = ${id} AND d.status = 'published' LIMIT 1`,
  );
  return row ? mapFeedRow(row) : null;
}

export async function getDialogueDetail(
  db: AppDb,
  id: string,
  actor: ActorRef | null,
): Promise<DialogueDetail | null> {
  const row = await db.get<FeedRow>(
    sql`${feedSelect(actor)} WHERE d.id = ${id} AND d.status = 'published' LIMIT 1`,
  );
  if (!row) return null;

  const [tagRows, reflectionRows, genreRows] = await Promise.all([
    db.all<Tag>(
      sql`SELECT t.slug AS slug, t.name AS name
          FROM dialogue_tags dt
          JOIN tags t ON t.slug = dt.tag_slug
          WHERE dt.dialogue_id = ${id}
          ORDER BY t.name ASC`,
    ),
    db.all<{
      id: string;
      body: string;
      is_original_poster: number | boolean;
      author_tier: AuthorTier;
      created_at: number;
      handle: string | null;
      avatar_url: string | null;
    }>(
      sql`SELECT r.id AS id,
                 r.body AS body,
                 r.is_original_poster AS is_original_poster,
                 r.author_tier AS author_tier,
                 r.created_at AS created_at,
                 COALESCE(u.display_name, gs.display_name) AS handle,
                 u.avatar_url AS avatar_url
          FROM reflections r
          LEFT JOIN users u ON u.id = r.author_user_id
          LEFT JOIN guest_sessions gs ON gs.id = r.author_guest_id
          WHERE r.dialogue_id = ${id} AND r.status = 'published'
          ORDER BY r.created_at ASC`,
    ),
    db.all<Genre>(
      sql`SELECT ge.id AS id, ge.slug AS slug, ge.name AS name
          FROM game_genres gg
          JOIN genres ge ON ge.id = gg.genre_id
          WHERE gg.game_id = ${row.game_id}
          ORDER BY ge.name ASC`,
    ),
  ]);

  const reflectionsList: Reflection[] = reflectionRows.map((reflection) => ({
    id: reflection.id,
    dialogueId: id,
    body: reflection.body,
    isOriginalPoster: Boolean(reflection.is_original_poster),
    author: {
      handle: reflection.handle ?? "unknown",
      tier: reflection.author_tier,
      avatarUrl: reflection.author_tier === "discord" ? reflection.avatar_url : null,
    },
    createdAt: toIso(reflection.created_at),
  }));

  return {
    ...mapFeedRow(row),
    tags: tagRows,
    reflections: reflectionsList,
    gameGenres: genreRows,
  };
}

export interface NewDialogueInput {
  gameId: number;
  characterName?: string;
  quoteText: string;
  contextNote?: string;
  isSpoiler: boolean;
  reflection?: string;
  tagSlugs: string[];
}

export type CreateDialogueResult =
  | { status: "created"; dialogue: Dialogue }
  | { status: "duplicate" }
  | { status: "not_found" };

function dedupe(values: string[]): string[] {
  return Array.from(new Set(values));
}

export async function createDialogue(
  db: AppDb,
  input: NewDialogueInput,
  actor: ActorRef,
): Promise<CreateDialogueResult> {
  const game = await db.get<GameRow>(
    sql`SELECT id, slug, name, cover_image_id, release_year, quote_count
        FROM games WHERE id = ${input.gameId} LIMIT 1`,
  );
  if (!game) return { status: "not_found" };

  const hash = await quoteHash(input.quoteText);
  const duplicate = await db.get<{ id: string }>(
    sql`SELECT id FROM dialogues WHERE game_id = ${input.gameId} AND quote_hash = ${hash} LIMIT 1`,
  );
  if (duplicate) return { status: "duplicate" };

  const id = crypto.randomUUID();
  const now = new Date();
  const reflectionBody = input.reflection?.trim() || undefined;
  const reflectionId = reflectionBody ? crypto.randomUUID() : null;
  const authorFields =
    actor.tier === "discord"
      ? { authorUserId: actor.id, authorGuestId: null }
      : { authorUserId: null, authorGuestId: actor.id };
  const tagSlugs = dedupe(
    input.tagSlugs.map(normalizeTagSlug).filter((slug) => slug.length > 0),
  ).slice(0, MAX_TAGS);

  const statements: BatchItem<"sqlite">[] = [
    db.insert(dialogues).values({
      id,
      gameId: input.gameId,
      characterName: input.characterName?.trim() || null,
      quoteText: input.quoteText,
      contextNote: input.contextNote?.trim() || null,
      isSpoiler: input.isSpoiler,
      ...authorFields,
      authorTier: actor.tier,
      status: "published",
      weightedScore: TIER_WEIGHT[actor.tier],
      voteCount: 0,
      reflectionCount: reflectionBody ? 1 : 0,
      quoteHash: hash,
      createdAt: now,
    }),
    db
      .update(gamesTable)
      .set({ quoteCount: sql`${gamesTable.quoteCount} + 1` })
      .where(eq(gamesTable.id, input.gameId)),
    ...tagSlugs.map((slug) =>
      db
        .insert(tagsTable)
        .values({ slug, name: slug.replace(/-/g, " ") })
        .onConflictDoNothing(),
    ),
    ...tagSlugs.map((slug) =>
      db
        .insert(dialogueTags)
        .values({ dialogueId: id, tagSlug: slug })
        .onConflictDoNothing(),
    ),
  ];

  if (reflectionId && reflectionBody) {
    statements.push(
      db.insert(reflections).values({
        id: reflectionId,
        dialogueId: id,
        body: reflectionBody,
        isOriginalPoster: true,
        ...authorFields,
        authorTier: actor.tier,
        status: "published",
        createdAt: now,
      }),
    );
  }

  await db.batch(statements as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);

  const dialogue = await getDialogue(db, id, actor);
  if (!dialogue) return { status: "not_found" };
  return { status: "created", dialogue };
}

export type VoteResult =
  | { status: "ok"; voteCount: number; weightedScore: number; hasVoted: boolean }
  | { status: "not_found" };

export async function toggleVote(
  db: AppDb,
  dialogueId: string,
  actor: ActorRef,
): Promise<VoteResult> {
  const dialogue = await db.get<{ id: string }>(
    sql`SELECT id FROM dialogues WHERE id = ${dialogueId} AND status = 'published' LIMIT 1`,
  );
  if (!dialogue) return { status: "not_found" };

  const weight = TIER_VOTE_WEIGHT[actor.tier];
  const existing =
    actor.tier === "discord"
      ? await db.get<{ id: string; weight: number }>(
          sql`SELECT id, weight FROM votes WHERE dialogue_id = ${dialogueId} AND voter_user_id = ${actor.id} LIMIT 1`,
        )
      : await db.get<{ id: string; weight: number }>(
          sql`SELECT id, weight FROM votes WHERE dialogue_id = ${dialogueId} AND voter_guest_id = ${actor.id} LIMIT 1`,
        );

  const statements: BatchItem<"sqlite">[] = [];
  if (existing) {
    statements.push(
      db.delete(votes).where(eq(votes.id, existing.id)),
      db
        .update(dialogues)
        .set({
          voteCount: sql`MAX(${dialogues.voteCount} - 1, 0)`,
          weightedScore: sql`MAX(${dialogues.weightedScore} - ${existing.weight}, 0)`,
        })
        .where(eq(dialogues.id, dialogueId)),
    );
  } else {
    const voterFields =
      actor.tier === "discord"
        ? { voterUserId: actor.id, voterGuestId: null }
        : { voterUserId: null, voterGuestId: actor.id };
    statements.push(
      db.insert(votes).values({
        id: crypto.randomUUID(),
        dialogueId,
        ...voterFields,
        voterTier: actor.tier,
        weight,
        createdAt: new Date(),
      }),
      db
        .update(dialogues)
        .set({
          voteCount: sql`${dialogues.voteCount} + 1`,
          weightedScore: sql`${dialogues.weightedScore} + ${weight}`,
        })
        .where(eq(dialogues.id, dialogueId)),
    );
  }

  await db.batch(statements as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);

  const updated = await db.get<{ vote_count: number; weighted_score: number }>(
    sql`SELECT vote_count, weighted_score FROM dialogues WHERE id = ${dialogueId} LIMIT 1`,
  );
  return {
    status: "ok",
    voteCount: updated?.vote_count ?? 0,
    weightedScore: updated?.weighted_score ?? 0,
    hasVoted: !existing,
  };
}

export type BookmarkResult =
  | { status: "ok"; isBookmarked: boolean }
  | { status: "not_found" };

export async function toggleBookmark(
  db: AppDb,
  dialogueId: string,
  userId: string,
): Promise<BookmarkResult> {
  const dialogue = await db.get<{ id: string }>(
    sql`SELECT id FROM dialogues WHERE id = ${dialogueId} AND status = 'published' LIMIT 1`,
  );
  if (!dialogue) return { status: "not_found" };

  const existing = await db.get<{ dialogue_id: string }>(
    sql`SELECT dialogue_id
        FROM bookmarks
        WHERE user_id = ${userId} AND dialogue_id = ${dialogueId}
        LIMIT 1`,
  );

  if (existing) {
    await db
      .delete(bookmarks)
      .where(and(eq(bookmarks.userId, userId), eq(bookmarks.dialogueId, dialogueId)));
    return { status: "ok", isBookmarked: false };
  }

  await db
    .insert(bookmarks)
    .values({ userId, dialogueId, createdAt: new Date() })
    .onConflictDoNothing();
  return { status: "ok", isBookmarked: true };
}

export async function listAuthorDialogues(
  db: AppDb,
  actor: ActorRef,
  limit = 50,
): Promise<Dialogue[]> {
  const safeLimit = Math.max(1, Math.min(Math.trunc(limit), 100));
  const authorFilter =
    actor.tier === "discord"
      ? sql`d.author_user_id = ${actor.id}`
      : sql`d.author_guest_id = ${actor.id}`;
  const rows = await db.all<FeedRow>(
    sql`${feedSelect(actor)}
        WHERE ${authorFilter} AND d.status = 'published'
        ORDER BY d.created_at DESC
        LIMIT ${safeLimit}`,
  );
  return rows.map(mapFeedRow);
}

export async function listBookmarkedDialogues(
  db: AppDb,
  actor: ActorRef,
  limit = 50,
): Promise<Dialogue[]> {
  if (actor.tier !== "discord") return [];
  const safeLimit = Math.max(1, Math.min(Math.trunc(limit), 100));
  const rows = await db.all<FeedRow>(
    sql`${feedSelect(actor)}
        JOIN bookmarks b ON b.dialogue_id = d.id
        WHERE b.user_id = ${actor.id} AND d.status = 'published'
        ORDER BY b.created_at DESC
        LIMIT ${safeLimit}`,
  );
  return rows.map(mapFeedRow);
}

export async function getProfileStats(db: AppDb, actor: ActorRef): Promise<ProfileStats> {
  const submittedPromise =
    actor.tier === "discord"
      ? db.get<{ count: number }>(
          sql`SELECT COUNT(*) AS count
              FROM dialogues
              WHERE author_user_id = ${actor.id} AND status = 'published'`,
        )
      : db.get<{ count: number }>(
          sql`SELECT COUNT(*) AS count
              FROM dialogues
              WHERE author_guest_id = ${actor.id} AND status = 'published'`,
        );

  const savedPromise =
    actor.tier === "discord"
      ? db.get<{ count: number }>(
          sql`SELECT COUNT(*) AS count
              FROM bookmarks b
              JOIN dialogues d ON d.id = b.dialogue_id
              WHERE b.user_id = ${actor.id} AND d.status = 'published'`,
        )
      : Promise.resolve({ count: 0 });

  const [submittedRow, savedRow] = await Promise.all([submittedPromise, savedPromise]);

  return {
    submittedCount: Number(submittedRow?.count ?? 0),
    savedCount: Number(savedRow?.count ?? 0),
    reflectionCount: 0,
  };
}

export async function listReflections(
  db: AppDb,
  dialogueId: string,
): Promise<Reflection[] | null> {
  const dialogue = await db.get<{ id: string }>(
    sql`SELECT id FROM dialogues WHERE id = ${dialogueId} AND status = 'published' LIMIT 1`,
  );
  if (!dialogue) return null;

  const rows = await db.all<{
    id: string;
    body: string;
    is_original_poster: number | boolean;
    author_tier: AuthorTier;
    created_at: number;
    handle: string | null;
    avatar_url: string | null;
  }>(
    sql`SELECT r.id AS id,
               r.body AS body,
               r.is_original_poster AS is_original_poster,
               r.author_tier AS author_tier,
               r.created_at AS created_at,
               COALESCE(u.display_name, gs.display_name) AS handle,
               u.avatar_url AS avatar_url
        FROM reflections r
        LEFT JOIN users u ON u.id = r.author_user_id
        LEFT JOIN guest_sessions gs ON gs.id = r.author_guest_id
        WHERE r.dialogue_id = ${dialogueId} AND r.status = 'published'
        ORDER BY r.created_at ASC`,
  );

  return rows.map((row) => ({
    id: row.id,
    dialogueId,
    body: row.body,
    isOriginalPoster: Boolean(row.is_original_poster),
    author: {
      handle: row.handle ?? "unknown",
      tier: row.author_tier,
      avatarUrl: row.author_tier === "discord" ? row.avatar_url : null,
    },
    createdAt: toIso(row.created_at),
  }));
}

export type CreateReflectionResult =
  | { status: "created"; reflection: Reflection }
  | { status: "not_found" };

export async function createReflection(
  db: AppDb,
  dialogueId: string,
  actor: ActorRef,
  body: string,
): Promise<CreateReflectionResult> {
  const dialogue = await db.get<{
    id: string;
    author_user_id: string | null;
    author_guest_id: string | null;
  }>(
    sql`SELECT id, author_user_id, author_guest_id
        FROM dialogues WHERE id = ${dialogueId} AND status = 'published' LIMIT 1`,
  );
  if (!dialogue) return { status: "not_found" };

  const isOriginalPoster =
    actor.tier === "discord"
      ? dialogue.author_user_id === actor.id
      : dialogue.author_guest_id === actor.id;
  const id = crypto.randomUUID();
  const now = new Date();
  const authorFields =
    actor.tier === "discord"
      ? { authorUserId: actor.id, authorGuestId: null }
      : { authorUserId: null, authorGuestId: actor.id };

  await db.batch([
    db.insert(reflections).values({
      id,
      dialogueId,
      body,
      isOriginalPoster,
      ...authorFields,
      authorTier: actor.tier,
      status: "published",
      createdAt: now,
    }),
    db
      .update(dialogues)
      .set({ reflectionCount: sql`${dialogues.reflectionCount} + 1` })
      .where(eq(dialogues.id, dialogueId)),
  ] as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);

  return {
    status: "created",
    reflection: {
      id,
      dialogueId,
      body,
      isOriginalPoster,
      author: { handle: actor.handle, tier: actor.tier, avatarUrl: actor.avatarUrl },
      createdAt: now.toISOString(),
    },
  };
}

export async function listGames(db: AppDb): Promise<GameSummary[]> {
  const rows = await db.all<GameRow>(
    sql`SELECT id, slug, name, cover_image_id, release_year, quote_count
        FROM games
        WHERE quote_count > 0
        ORDER BY quote_count DESC, name ASC
        LIMIT 200`,
  );
  return rows.map(mapGameRow);
}

export async function getGameDetail(db: AppDb, slug: string): Promise<GameDetail | null> {
  const row = await db.get<GameRow & { igdb_rating: number | null }>(
    sql`SELECT id, slug, name, cover_image_id, release_year, quote_count, igdb_rating
        FROM games WHERE slug = ${slug} LIMIT 1`,
  );
  if (!row) return null;

  const genreRows = await db.all<Genre>(
    sql`SELECT ge.id AS id, ge.slug AS slug, ge.name AS name
        FROM game_genres gg
        JOIN genres ge ON ge.id = gg.genre_id
        WHERE gg.game_id = ${row.id}
        ORDER BY ge.name ASC`,
  );

  return {
    ...mapGameRow(row),
    igdbRating: row.igdb_rating ?? null,
    genres: genreRows,
  };
}

export interface TagWithCount extends Tag {
  quoteCount: number;
}

export async function listTags(db: AppDb): Promise<TagWithCount[]> {
  const rows = await db.all<{ slug: string; name: string; quote_count: number }>(
    sql`SELECT t.slug AS slug, t.name AS name, COUNT(dt.dialogue_id) AS quote_count
        FROM tags t
        LEFT JOIN dialogue_tags dt ON dt.tag_slug = t.slug
        GROUP BY t.slug, t.name
        ORDER BY quote_count DESC, t.name ASC`,
  );
  return rows.map((row) => ({
    slug: row.slug,
    name: row.name,
    quoteCount: row.quote_count,
  }));
}

export async function searchCachedGames(db: AppDb, query: string): Promise<GameSummary[]> {
  const slug = slugifyGameName(query);
  const slugMatches = slug
    ? await db.all<GameRow>(
        sql`SELECT id, slug, name, cover_image_id, release_year, quote_count
            FROM games
            WHERE slug >= ${slug} AND slug < ${`${slug}\uffff`}
            ORDER BY quote_count DESC, name ASC
            LIMIT 10`,
      )
    : [];

  const ftsQuery = buildFtsQuery(query);
  const ftsMatches = ftsQuery
    ? await db.all<GameRow>(
        sql`SELECT DISTINCT g.id AS id,
                            g.slug AS slug,
                            g.name AS name,
                            g.cover_image_id AS cover_image_id,
                            g.release_year AS release_year,
                            g.quote_count AS quote_count
            FROM dialogues_fts
            JOIN dialogues d ON d.id = dialogues_fts.dialogue_id
            JOIN games g ON g.id = d.game_id
            WHERE dialogues_fts MATCH ${ftsQuery}
            ORDER BY g.quote_count DESC, g.name ASC
            LIMIT 10`,
      )
    : [];

  const seen = new Set<number>();
  const combined: GameRow[] = [];
  for (const row of [...slugMatches, ...ftsMatches]) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    combined.push(row);
  }
  return combined
    .sort((left, right) => right.quote_count - left.quote_count || left.name.localeCompare(right.name))
    .slice(0, 10)
    .map(mapGameRow);
}

export async function cacheIgdbGames(db: AppDb, games: IgdbGame[]): Promise<GameSummary[]> {
  const now = new Date();
  const statements: BatchItem<"sqlite">[] = [];
  const ids: number[] = [];

  for (const game of games) {
    if (!Number.isInteger(game.id) || !game.name) continue;
    const slug = (game.slug || slugifyGameName(game.name) || `game-${game.id}`).slice(0, 120);
    const releaseYear = game.first_release_date
      ? new Date(game.first_release_date * 1000).getUTCFullYear()
      : null;
    const coverImageId = game.cover?.image_id ?? null;
    ids.push(game.id);

    statements.push(
      db
        .insert(gamesTable)
        .values({
          id: game.id,
          slug,
          name: game.name,
          coverImageId,
          releaseYear,
          firstReleaseDate: game.first_release_date ?? null,
          igdbRating: game.rating ?? null,
          quoteCount: 0,
          syncedAt: now,
        })
        .onConflictDoUpdate({
          target: gamesTable.id,
          set: {
            slug,
            name: game.name,
            coverImageId,
            releaseYear,
            firstReleaseDate: game.first_release_date ?? null,
            igdbRating: game.rating ?? null,
            syncedAt: now,
          },
        }),
    );

    for (const genre of game.genres ?? []) {
      if (!Number.isInteger(genre.id) || !genre.name) continue;
      const genreSlug = genre.slug || slugifyGameName(genre.name) || `genre-${genre.id}`;
      statements.push(
        db
          .insert(genresTable)
          .values({ id: genre.id, slug: genreSlug, name: genre.name })
          .onConflictDoUpdate({ target: genresTable.id, set: { name: genre.name } }),
        db
          .insert(gameGenres)
          .values({ gameId: game.id, genreId: genre.id })
          .onConflictDoNothing(),
      );
    }
  }

  if (statements.length === 0) return [];
  await db.batch(statements as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);

  const placeholders = sql.join(
    ids.map((id) => sql`${id}`),
    sql`, `,
  );
  const rows = await db.all<GameRow>(
    sql`SELECT id, slug, name, cover_image_id, release_year, quote_count
        FROM games WHERE id IN (${placeholders})
        ORDER BY quote_count DESC, name ASC`,
  );
  return rows.map(mapGameRow);
}

