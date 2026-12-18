import type { NextRequest } from "next/server";
import {
  apiError,
  getAppEnv,
  getDb,
  jsonResponse,
  serverError,
  toggleVote,
} from "@/lib/api";
import { checkRateLimit, voteRules } from "@/lib/ratelimit";
import { resolveActor } from "@/lib/session";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await resolveActor(request);
    if (!actor) return apiError("unauthorized", 401);

    const env = await getAppEnv();
    const limit = await checkRateLimit({
      env,
      scope: actor.tier === "discord" ? "user" : "guest",
      id: actor.id,
      rules: voteRules,
    });
    if (limit.limited) {
      return apiError("rate_limited", 429, undefined, limit.retryAfterSeconds);
    }

    const { id } = await context.params;
    const db = await getDb();
    const result = await toggleVote(db, id, actor);
    if (result.status === "not_found") return apiError("not_found", 404);

    return jsonResponse({
      voteCount: result.voteCount,
      weightedScore: result.weightedScore,
      hasVoted: result.hasVoted,
    });
  } catch (error) {
    return serverError(error);
  }
}
