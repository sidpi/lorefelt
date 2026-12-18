import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  apiError,
  deleteDialogue,
  getAppEnv,
  getDb,
  getDialogueDetail,
  jsonResponse,
  readJsonBody,
  serverError,
  updateDialogue,
} from "@/lib/api";
import { checkRateLimit, dialogueMutateRules } from "@/lib/ratelimit";
import { resolveActor } from "@/lib/session";
import {
  MAX_QUOTE_LENGTH,
  MAX_TAGS,
  type UpdateDialogueRequest,
} from "@/lib/types";

const updateDialogueSchema = z
  .object({
    quoteText: z.string().trim().min(1).max(MAX_QUOTE_LENGTH).optional(),
    characterName: z.string().trim().max(120).nullable().optional(),
    contextNote: z.string().trim().max(200).nullable().optional(),
    isSpoiler: z.boolean().optional(),
    tagSlugs: z.array(z.string()).max(MAX_TAGS).optional(),
  })
  .strict();

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const actor = await resolveActor(request);
    const db = await getDb();
    const dialogue = await getDialogueDetail(db, id, actor);
    if (!dialogue) return apiError("not_found", 404);
    return jsonResponse(dialogue);
  } catch (error) {
    return serverError(error);
  }
}

export async function PATCH(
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
      rules: dialogueMutateRules,
    });
    if (limit.limited) {
      return apiError("rate_limited", 429, undefined, limit.retryAfterSeconds);
    }

    const payload = await readJsonBody(request);
    const parsed = updateDialogueSchema.safeParse(payload);
    if (!parsed.success) {
      return apiError(
        "validation_failed",
        400,
        parsed.error.issues[0]?.message ?? "Check your changes and try again.",
      );
    }

    const input: UpdateDialogueRequest = {
      ...(parsed.data.quoteText !== undefined ? { quoteText: parsed.data.quoteText } : {}),
      ...(parsed.data.characterName !== undefined
        ? { characterName: parsed.data.characterName ?? "" }
        : {}),
      ...(parsed.data.contextNote !== undefined
        ? { contextNote: parsed.data.contextNote ?? "" }
        : {}),
      ...(parsed.data.isSpoiler !== undefined ? { isSpoiler: parsed.data.isSpoiler } : {}),
      ...(parsed.data.tagSlugs !== undefined ? { tagSlugs: parsed.data.tagSlugs } : {}),
    };

    const { id } = await context.params;
    const db = await getDb();
    const result = await updateDialogue(db, id, actor, input);
    if (result.status === "forbidden") {
      return apiError("unauthorized", 403, "You can only edit your own quotes.");
    }
    if (result.status === "not_found") return apiError("not_found", 404);
    if (result.status === "duplicate") return apiError("duplicate", 409);
    if (result.status === "quote_locked") {
      return apiError(
        "validation_failed",
        400,
        "Quotes with votes or reflections cannot change their quote text.",
      );
    }

    return jsonResponse({ dialogue: result.dialogue });
  } catch (error) {
    return serverError(error);
  }
}

export async function DELETE(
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
      rules: dialogueMutateRules,
    });
    if (limit.limited) {
      return apiError("rate_limited", 429, undefined, limit.retryAfterSeconds);
    }

    const { id } = await context.params;
    const db = await getDb();
    const result = await deleteDialogue(db, id, actor);
    if (result.status === "forbidden") {
      return apiError("unauthorized", 403, "You can only delete your own quotes.");
    }
    if (result.status === "not_found") return apiError("not_found", 404);

    return jsonResponse({ deleted: true });
  } catch (error) {
    return serverError(error);
  }
}
