import type { NextRequest } from "next/server";
import {
  apiError,
  exportUserArchive,
  getAppEnv,
  getDb,
  jsonResponse,
  serverError,
} from "@/lib/api";
import { checkRateLimit, exportRules } from "@/lib/ratelimit";
import { resolveActor } from "@/lib/session";

export async function GET(request: NextRequest) {
  try {
    const actor = await resolveActor(request);
    if (!actor || actor.tier !== "discord") {
      return apiError("unauthorized", 401, "Sign in with Discord to export your archive.");
    }

    const env = await getAppEnv();
    const limit = await checkRateLimit({
      env,
      scope: "user",
      id: actor.id,
      rules: exportRules,
    });
    if (limit.limited) {
      return apiError("rate_limited", 429, undefined, limit.retryAfterSeconds);
    }

    const db = await getDb();
    const archive = await exportUserArchive(db, actor.id);
    if (!archive) return apiError("not_found", 404);

    return jsonResponse(archive, {
      headers: {
        "Content-Disposition": 'attachment; filename="lorefelt-archive.json"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return serverError(error);
  }
}
