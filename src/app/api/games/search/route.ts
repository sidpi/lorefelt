import type { NextRequest } from "next/server";
import {
  apiError,
  cacheIgdbGames,
  clientIp,
  envValue,
  getAppEnv,
  getDb,
  hashIp,
  jsonResponse,
  resolveGuestSecret,
  searchCachedGames,
  serverError,
} from "@/lib/api";
import { searchIgdbGames, type IgdbEnv } from "@/lib/igdb";
import {
  checkRateLimit,
  discordSearchRules,
  guestLiveLookupRules,
  guestSearchRules,
} from "@/lib/ratelimit";
import { resolveActor } from "@/lib/session";

export async function GET(request: NextRequest) {
  try {
    const query = (new URL(request.url).searchParams.get("q") ?? "").trim();
    if (query.length < 2 || query.length > 100) {
      return apiError("validation_failed", 400, "Search with between 2 and 100 characters.");
    }

    const actor = await resolveActor(request);
    const env = await getAppEnv();
    const guestKey = await hashIp(
      clientIp(request),
      resolveGuestSecret(envValue(env, "GUEST_SESSION_SECRET")),
    );
    const isDiscord = actor?.tier === "discord";

    const searchLimit = await checkRateLimit({
      env,
      scope: isDiscord ? "user" : "ip",
      id: isDiscord ? actor.id : guestKey,
      rules: isDiscord ? discordSearchRules : guestSearchRules,
    });
    if (searchLimit.limited) {
      return apiError("rate_limited", 429, undefined, searchLimit.retryAfterSeconds);
    }

    const db = await getDb();
    const cached = await searchCachedGames(db, query);
    if (cached.length > 0) {
      return jsonResponse({ items: cached, liveLookup: false });
    }

    if (!isDiscord) {
      const liveLimit = await checkRateLimit({
        env,
        scope: "ip",
        id: guestKey,
        rules: guestLiveLookupRules,
      });
      if (liveLimit.limited) {
        return apiError("rate_limited", 429, undefined, liveLimit.retryAfterSeconds);
      }
    }

    const igdbEnv: IgdbEnv = {
      TWITCH_CLIENT_ID: envValue(env, "TWITCH_CLIENT_ID"),
      TWITCH_CLIENT_SECRET: envValue(env, "TWITCH_CLIENT_SECRET"),
      UPSTASH_REDIS_REST_URL: envValue(env, "UPSTASH_REDIS_REST_URL"),
      UPSTASH_REDIS_REST_TOKEN: envValue(env, "UPSTASH_REDIS_REST_TOKEN"),
    };
    if (!igdbEnv.TWITCH_CLIENT_ID || !igdbEnv.TWITCH_CLIENT_SECRET) {
      return jsonResponse({ items: [], liveLookup: false });
    }

    try {
      const found = await searchIgdbGames(query, igdbEnv, 10);
      const items = await cacheIgdbGames(db, found);
      return jsonResponse({ items, liveLookup: true });
    } catch (error) {
      console.error("igdb_search_failed", error);
      return jsonResponse({ items: [], liveLookup: false });
    }
  } catch (error) {
    return serverError(error);
  }
}
