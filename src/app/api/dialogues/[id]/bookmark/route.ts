import type { NextRequest } from "next/server";
import {
  apiError,
  getAppEnv,
  getDb,
  jsonResponse,
  serverError,
  toggleBookmark,
} from "@/lib/api";
import { bookmarkRules, checkRateLimit } from "@/lib/ratelimit";
import { resolveActor } from "@/lib/session";
import type { BookmarkResponse } from "@/lib/types";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await resolveActor(request);
    if (!actor || actor.tier !== "discord") {
      return apiError("unauthorized", 401, "Sign in with Discord to save bookmarks.");
    }

    const env = await getAppEnv();
    const limit = await checkRateLimit({
      env,
      scope: "user",
      id: actor.id,
      rules: bookmarkRules,
    });
    if (limit.limited) {
      return apiError("rate_limited", 429, undefined, limit.retryAfterSeconds);
    }

    const { id } = await context.params;
    const db = await getDb();
    const result = await toggleBookmark(db, id, actor.id);
    if (result.status === "not_found") return apiError("not_found", 404);

    return jsonResponse<BookmarkResponse>({ isBookmarked: result.isBookmarked });
  } catch (error) {
    return serverError(error);
  }
}
