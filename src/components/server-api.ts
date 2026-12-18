import { headers } from "next/headers";
import { NextRequest } from "next/server";
import type { ApiError } from "@/lib/types";
import {
  getDb,
  getDialogueDetail,
  getGameDetail,
  listDialogues,
  listGames,
  listTags,
  parseFeedParams,
  searchCachedGames,
} from "@/lib/api";
import { resolveActor } from "@/lib/session";

export interface ServerFetchResult<T> {
  data: T | null;
  error: ApiError | null;
  status: number;
}

// Server components read the data layer in-process. Fetching our own /api routes
// deadlocks a Worker on a subrequest to its own zone.
async function actorRequest(path: string): Promise<NextRequest> {
  const headerList = await headers();
  const cookie = headerList.get("cookie");
  return new NextRequest(`https://lorefelt.internal${path}`, {
    headers: cookie ? { cookie } : undefined,
  });
}

function fail(status: number, code: ApiError["code"], message: string): ServerFetchResult<never> {
  return { data: null, error: { error: message, code }, status };
}

export async function fetchServerApi<T>(path: string): Promise<ServerFetchResult<T>> {
  try {
    const url = new URL(`https://lorefelt.internal${path}`);
    const request = await actorRequest(path);
    const parts = url.pathname.split("/").filter(Boolean);
    const db = await getDb();
    const actor = await resolveActor(request);
    const rest = parts.slice(1);

    if (!rest.length) return fail(404, "not_found", "Unknown endpoint.");

    if (rest[0] === "dialogues") {
      if (rest.length === 1) {
        const parsed = parseFeedParams(url.searchParams);
        if (!parsed.ok) return fail(400, "validation_failed", parsed.message);
        return { data: (await listDialogues(db, parsed.value, actor)) as T, error: null, status: 200 };
      }
      const detail = await getDialogueDetail(db, rest[1], actor);
      if (!detail) return fail(404, "not_found", "That line is not available.");
      return { data: detail as T, error: null, status: 200 };
    }

    if (rest[0] === "games") {
      if (rest.length === 1) {
        return { data: ({ items: await listGames(db) } as unknown) as T, error: null, status: 200 };
      }
      if (rest[1] === "search") {
        const query = url.searchParams.get("q") ?? "";
        const items = query.trim() ? await searchCachedGames(db, query) : [];
        return { data: ({ items, liveLookup: false } as unknown) as T, error: null, status: 200 };
      }
      const detail = await getGameDetail(db, rest[1]);
      if (!detail) return fail(404, "not_found", "That game is not in the catalog yet.");
      return { data: detail as T, error: null, status: 200 };
    }

    if (rest[0] === "tags") {
      return { data: ({ items: await listTags(db) } as unknown) as T, error: null, status: 200 };
    }

    return fail(404, "not_found", "Unknown endpoint.");
  } catch {
    return fail(503, "server_error", "Unable to reach the data service right now.");
  }
}
