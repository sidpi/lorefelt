import { Redis } from "@upstash/redis";

export const IGDB_ENDPOINTS = {
  games: "/v4/games",
  genres: "/v4/genres",
} as const;

const IGDB_API_BASE = "https://api.igdb.com";
const TWITCH_TOKEN_URL = "https://id.twitch.tv/oauth2/token";
const TOKEN_CACHE_KEY = "igdb:oauth_token";
const TOKEN_EARLY_REFRESH_MS = 24 * 60 * 60 * 1000;

const IGDB_RATE_LIMIT = 3;
const IGDB_RATE_WINDOW_MS = 1000;
const IGDB_MAX_CONCURRENT = 4;

export const GAME_FIELDS = [
  "id",
  "name",
  "slug",
  "cover.image_id",
  "first_release_date",
  "rating",
  "genres.id",
  "genres.name",
  "genres.slug",
].join(",");

export const GENRE_FIELDS = "id,name,slug";

export interface IgdbEnv {
  TWITCH_CLIENT_ID?: string;
  TWITCH_CLIENT_SECRET?: string;
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
}

export interface IgdbToken {
  accessToken: string;
  expiresAt: number;
}

export interface IgdbGenre {
  id: number;
  name: string;
  slug: string;
}

export interface IgdbGame {
  id: number;
  name: string;
  slug?: string | null;
  cover?: { image_id?: string | null } | null;
  first_release_date?: number | null;
  rating?: number | null;
  genres?: IgdbGenre[];
}

function stripTerminator(clause: string): string {
  return clause.trim().replace(/;+$/, "");
}

function terminate(clauses: readonly string[]): string {
  return clauses.map((clause) => `${stripTerminator(clause)};`).join("\n");
}

function clampLimit(limit: number | undefined, fallback: number, max: number): number {
  const value = limit !== undefined && Number.isFinite(limit) ? Math.trunc(limit) : fallback;
  return Math.min(Math.max(value, 1), max);
}

export function quoteApiCalypseString(value: string): string {
  const escaped = value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/[\r\n]+/g, " ");
  return `"${escaped}"`;
}

export function buildGamesQuery(
  options: { search?: string; where?: string; sort?: string; limit?: number } = {},
): string {
  const clauses: string[] = [];
  if (options.search !== undefined) {
    clauses.push(`search ${quoteApiCalypseString(options.search)}`);
  }
  if (options.where) {
    clauses.push(`where ${stripTerminator(options.where)}`);
  }
  if (options.sort) {
    clauses.push(`sort ${stripTerminator(options.sort)}`);
  }
  clauses.push(`fields ${GAME_FIELDS}`);
  clauses.push(`limit ${clampLimit(options.limit, 20, 100)}`);
  return terminate(clauses);
}

export function buildGamesSearchQuery(search: string, limit = 10): string {
  return buildGamesQuery({ search, limit });
}

export function buildGamesWhereQuery(
  where: string,
  options: { sort?: string; limit?: number } = {},
): string {
  return buildGamesQuery({ where, sort: options.sort, limit: options.limit ?? 20 });
}

export function buildGamesByIdsQuery(ids: readonly number[], limit?: number): string {
  const clean = ids.filter((id) => Number.isInteger(id) && id > 0);
  if (clean.length === 0) {
    throw new Error("At least one positive IGDB game id is required");
  }
  return buildGamesWhereQuery(`id = (${clean.join(",")})`, {
    limit: limit ?? clean.length,
  });
}

export function buildGenresQuery(
  options: { where?: string; sort?: string; limit?: number } = {},
): string {
  const clauses: string[] = [];
  if (options.where) {
    clauses.push(`where ${stripTerminator(options.where)}`);
  }
  if (options.sort) {
    clauses.push(`sort ${stripTerminator(options.sort)}`);
  }
  clauses.push(`fields ${GENRE_FIELDS}`);
  if (options.limit !== undefined) {
    clauses.push(`limit ${clampLimit(options.limit, 500, 500)}`);
  }
  return terminate(clauses);
}

function redisFor(env: IgdbEnv): Redis | null {
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }
  return new Redis({
    url: env.UPSTASH_REDIS_REST_URL,
    token: env.UPSTASH_REDIS_REST_TOKEN,
    enableTelemetry: false,
  });
}

function isIgdbToken(value: unknown): value is IgdbToken {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.accessToken === "string" && typeof record.expiresAt === "number";
}

let memoryToken: IgdbToken | null = null;
let inflightToken: Promise<IgdbToken> | null = null;

async function readCachedToken(env: IgdbEnv): Promise<IgdbToken | null> {
  const now = Date.now();
  if (memoryToken && memoryToken.expiresAt - now > TOKEN_EARLY_REFRESH_MS) {
    return memoryToken;
  }

  const redis = redisFor(env);
  if (!redis) return null;

  try {
    const raw = await redis.get<IgdbToken | string>(TOKEN_CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!isIgdbToken(parsed)) return null;
    memoryToken = parsed;
    return parsed.expiresAt - now > TOKEN_EARLY_REFRESH_MS ? parsed : null;
  } catch {
    return null;
  }
}

async function writeCachedToken(env: IgdbEnv, token: IgdbToken): Promise<void> {
  memoryToken = token;
  const redis = redisFor(env);
  if (!redis) return;
  const ttlSeconds = Math.max(60, Math.floor((token.expiresAt - Date.now()) / 1000));
  try {
    await redis.set(TOKEN_CACHE_KEY, token, { ex: ttlSeconds });
  } catch {
    // A cache outage should not block IGDB requests.
  }
}

async function clearCachedToken(env: IgdbEnv): Promise<void> {
  memoryToken = null;
  const redis = redisFor(env);
  if (!redis) return;
  try {
    await redis.del(TOKEN_CACHE_KEY);
  } catch {
    // Ignore cache outage.
  }
}

async function fetchToken(env: IgdbEnv): Promise<IgdbToken> {
  const clientId = env.TWITCH_CLIENT_ID;
  const clientSecret = env.TWITCH_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("Missing TWITCH_CLIENT_ID or TWITCH_CLIENT_SECRET");
  }

  const url = new URL(TWITCH_TOKEN_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("client_secret", clientSecret);
  url.searchParams.set("grant_type", "client_credentials");

  const response = await fetch(url.toString(), { method: "POST" });
  if (!response.ok) {
    throw new Error(`Twitch token request failed: ${response.status}`);
  }

  const body = (await response.json()) as { access_token?: unknown; expires_in?: unknown };
  if (typeof body.access_token !== "string" || typeof body.expires_in !== "number") {
    throw new Error("Twitch token response was missing access_token or expires_in");
  }

  const token: IgdbToken = {
    accessToken: body.access_token,
    expiresAt: Date.now() + body.expires_in * 1000,
  };
  await writeCachedToken(env, token);
  return token;
}

export async function getIgdbAccessToken(
  env: IgdbEnv,
  options: { forceRefresh?: boolean } = {},
): Promise<IgdbToken> {
  if (!options.forceRefresh) {
    const cached = await readCachedToken(env);
    if (cached) return cached;
  }
  if (inflightToken) return inflightToken;
  inflightToken = fetchToken(env).finally(() => {
    inflightToken = null;
  });
  return inflightToken;
}

interface QueuedRequest {
  start: () => void;
}

const requestQueue: QueuedRequest[] = [];
const recentRequestStarts: number[] = [];
let activeRequests = 0;
let pumpTimer: ReturnType<typeof setTimeout> | null = null;

function pumpQueue(): void {
  if (pumpTimer !== null) {
    clearTimeout(pumpTimer);
    pumpTimer = null;
  }

  while (activeRequests < IGDB_MAX_CONCURRENT && requestQueue.length > 0) {
    const now = Date.now();
    while (
      recentRequestStarts.length > 0 &&
      now - recentRequestStarts[0] >= IGDB_RATE_WINDOW_MS
    ) {
      recentRequestStarts.shift();
    }
    if (recentRequestStarts.length >= IGDB_RATE_LIMIT) {
      const delay = IGDB_RATE_WINDOW_MS - (now - recentRequestStarts[0]);
      pumpTimer = setTimeout(pumpQueue, Math.max(1, delay));
      return;
    }

    const request = requestQueue.shift();
    if (!request) return;
    recentRequestStarts.push(now);
    request.start();
  }
}

function enqueueIgdbRequest<T>(run: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    requestQueue.push({
      start: () => {
        activeRequests += 1;
        run()
          .then(resolve, reject)
          .finally(() => {
            activeRequests -= 1;
            pumpQueue();
          });
      },
    });
    pumpQueue();
  });
}

export async function igdbRequest<T>(
  endpoint: (typeof IGDB_ENDPOINTS)[keyof typeof IGDB_ENDPOINTS],
  body: string,
  env: IgdbEnv,
): Promise<T[]> {
  const send = (token: IgdbToken) =>
    enqueueIgdbRequest(() =>
      fetch(`${IGDB_API_BASE}${endpoint}`, {
        method: "POST",
        headers: {
          "Client-ID": env.TWITCH_CLIENT_ID ?? "",
          Authorization: `Bearer ${token.accessToken}`,
          "Content-Type": "text/plain",
          Accept: "application/json",
        },
        body,
      }),
    );

  let token = await getIgdbAccessToken(env);
  let response = await send(token);
  if (response.status === 401) {
    await clearCachedToken(env);
    token = await getIgdbAccessToken(env, { forceRefresh: true });
    response = await send(token);
  }
  if (!response.ok) {
    throw new Error(`IGDB request to ${endpoint} failed: ${response.status}`);
  }
  return (await response.json()) as T[];
}

export async function searchIgdbGames(
  query: string,
  env: IgdbEnv,
  limit = 10,
): Promise<IgdbGame[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  return igdbRequest<IgdbGame>(
    IGDB_ENDPOINTS.games,
    buildGamesSearchQuery(trimmed, limit),
    env,
  );
}

export async function fetchIgdbGamesWhere(
  where: string,
  env: IgdbEnv,
  options: { sort?: string; limit?: number } = {},
): Promise<IgdbGame[]> {
  return igdbRequest<IgdbGame>(
    IGDB_ENDPOINTS.games,
    buildGamesWhereQuery(where, options),
    env,
  );
}

export async function fetchIgdbGamesByIds(
  ids: readonly number[],
  env: IgdbEnv,
): Promise<IgdbGame[]> {
  if (ids.length === 0) return [];
  return igdbRequest<IgdbGame>(
    IGDB_ENDPOINTS.games,
    buildGamesByIdsQuery(ids),
    env,
  );
}

export async function fetchIgdbGenres(env: IgdbEnv): Promise<IgdbGenre[]> {
  return igdbRequest<IgdbGenre>(IGDB_ENDPOINTS.genres, buildGenresQuery(), env);
}
