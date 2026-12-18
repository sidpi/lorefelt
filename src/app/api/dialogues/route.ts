import type { NextRequest } from "next/server";
import {
  apiError,
  createDialogue,
  createDialogueSchema,
  getAppEnv,
  getDb,
  jsonResponse,
  listDialogues,
  parseFeedParams,
  readJsonBody,
  serverError,
} from "@/lib/api";
import {
  checkRateLimit,
  discordDialogueRules,
  guestDialogueRules,
} from "@/lib/ratelimit";
import { resolveActor } from "@/lib/session";

export async function GET(request: NextRequest) {
  try {
    const parsed = parseFeedParams(new URL(request.url).searchParams);
    if (!parsed.ok) {
      return apiError("validation_failed", 400, parsed.message);
    }

    const actor = await resolveActor(request);
    const db = await getDb();
    const result = await listDialogues(db, parsed.value, actor);
    return jsonResponse(result);
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await resolveActor(request);
    if (!actor) return apiError("unauthorized", 401);

    const env = await getAppEnv();
    const limit = await checkRateLimit({
      env,
      scope: actor.tier === "discord" ? "user" : "guest",
      id: actor.id,
      rules: actor.tier === "discord" ? discordDialogueRules : guestDialogueRules,
    });
    if (limit.limited) {
      return apiError("rate_limited", 429, undefined, limit.retryAfterSeconds);
    }

    const payload = await readJsonBody(request);
    const parsed = createDialogueSchema.safeParse(payload);
    if (!parsed.success) {
      return apiError(
        "validation_failed",
        400,
        parsed.error.issues[0]?.message ?? "Check the quote and try again.",
      );
    }

    const db = await getDb();
    const result = await createDialogue(db, parsed.data, actor);
    if (result.status === "not_found") {
      return apiError("not_found", 404, "That game is not in the archive yet.");
    }
    if (result.status === "duplicate") {
      return apiError("duplicate", 409);
    }
    return jsonResponse({ dialogue: result.dialogue }, { status: 201 });
  } catch (error) {
    return serverError(error);
  }
}
