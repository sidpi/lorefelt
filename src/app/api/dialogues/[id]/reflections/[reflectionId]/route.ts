import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  apiError,
  deleteReflection,
  getAppEnv,
  getDb,
  jsonResponse,
  readJsonBody,
  serverError,
  updateReflection,
} from "@/lib/api";
import { checkRateLimit, reflectionMutateRules } from "@/lib/ratelimit";
import { resolveActor } from "@/lib/session";
import { MAX_REFLECTION_LENGTH, type UpdateReflectionRequest } from "@/lib/types";

const updateReflectionSchema = z
  .object({
    body: z.string().trim().min(1).max(MAX_REFLECTION_LENGTH),
  })
  .strict();

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; reflectionId: string }> },
) {
  try {
    const actor = await resolveActor(request);
    if (!actor) return apiError("unauthorized", 401);

    const env = await getAppEnv();
    const limit = await checkRateLimit({
      env,
      scope: actor.tier === "discord" ? "user" : "guest",
      id: actor.id,
      rules: reflectionMutateRules,
    });
    if (limit.limited) {
      return apiError("rate_limited", 429, undefined, limit.retryAfterSeconds);
    }

    const payload = await readJsonBody(request);
    const parsed = updateReflectionSchema.safeParse(payload);
    if (!parsed.success) {
      return apiError(
        "validation_failed",
        400,
        parsed.error.issues[0]?.message ?? "Write a reflection before saving.",
      );
    }

    const input: UpdateReflectionRequest = parsed.data;
    const { id, reflectionId } = await context.params;
    const db = await getDb();
    const result = await updateReflection(db, id, reflectionId, actor, input.body);
    if (result.status === "forbidden") {
      return apiError("unauthorized", 403, "You can only edit your own reflections.");
    }
    if (result.status === "not_found") return apiError("not_found", 404);

    return jsonResponse({ reflection: result.reflection });
  } catch (error) {
    return serverError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string; reflectionId: string }> },
) {
  try {
    const actor = await resolveActor(request);
    if (!actor) return apiError("unauthorized", 401);

    const env = await getAppEnv();
    const limit = await checkRateLimit({
      env,
      scope: actor.tier === "discord" ? "user" : "guest",
      id: actor.id,
      rules: reflectionMutateRules,
    });
    if (limit.limited) {
      return apiError("rate_limited", 429, undefined, limit.retryAfterSeconds);
    }

    const { id, reflectionId } = await context.params;
    const db = await getDb();
    const result = await deleteReflection(db, id, reflectionId, actor);
    if (result.status === "forbidden") {
      return apiError("unauthorized", 403, "You can only delete your own reflections.");
    }
    if (result.status === "not_found") return apiError("not_found", 404);

    return jsonResponse({ deleted: true });
  } catch (error) {
    return serverError(error);
  }
}
