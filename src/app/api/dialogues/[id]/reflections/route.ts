import type { NextRequest } from "next/server";
import {
  apiError,
  createReflection,
  getAppEnv,
  getDb,
  jsonResponse,
  listReflections,
  readJsonBody,
  reflectionSchema,
  serverError,
} from "@/lib/api";
import { checkRateLimit, guestReflectionRules } from "@/lib/ratelimit";
import { resolveActor } from "@/lib/session";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const db = await getDb();
    const reflections = await listReflections(db, id);
    if (!reflections) return apiError("not_found", 404);
    return jsonResponse({ items: reflections });
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await resolveActor(request);
    if (!actor) return apiError("unauthorized", 401);

    if (actor.tier === "guest") {
      const env = await getAppEnv();
      const limit = await checkRateLimit({
        env,
        scope: "guest",
        id: actor.id,
        rules: guestReflectionRules,
      });
      if (limit.limited) {
        return apiError("rate_limited", 429, undefined, limit.retryAfterSeconds);
      }
    }

    const payload = await readJsonBody(request);
    const parsed = reflectionSchema.safeParse(payload);
    if (!parsed.success) {
      return apiError(
        "validation_failed",
        400,
        parsed.error.issues[0]?.message ?? "Write a reflection before posting.",
      );
    }

    const { id } = await context.params;
    const db = await getDb();
    const result = await createReflection(db, id, actor, parsed.data.body);
    if (result.status === "not_found") return apiError("not_found", 404);
    return jsonResponse({ reflection: result.reflection }, { status: 201 });
  } catch (error) {
    return serverError(error);
  }
}
