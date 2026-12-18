import type { NextRequest } from "next/server";
import {
  GUEST_COOKIE_NAME,
  apiError,
  claimGuestSession,
  getAppEnv,
  getDb,
  jsonResponse,
  serverError,
  verifyGuestToken,
} from "@/lib/api";
import { accountRules, checkRateLimit } from "@/lib/ratelimit";
import { guestSecret, resolveActor } from "@/lib/session";
import type { ClaimGuestResponse } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const actor = await resolveActor(request);
    if (!actor || actor.tier !== "discord") {
      return apiError("unauthorized", 401, "Sign in with Discord to claim a guest pass.");
    }

    const env = await getAppEnv();
    const limit = await checkRateLimit({
      env,
      scope: "user",
      id: actor.id,
      rules: accountRules,
    });
    if (limit.limited) {
      return apiError("rate_limited", 429, undefined, limit.retryAfterSeconds);
    }

    const token = request.cookies.get(GUEST_COOKIE_NAME)?.value;
    const payload = token ? await verifyGuestToken(token, await guestSecret()) : null;
    if (!payload) {
      return apiError("validation_failed", 400, "No active guest session found.");
    }

    const db = await getDb();
    const result = await claimGuestSession(db, payload.id, actor.id);
    const response = jsonResponse<ClaimGuestResponse>(result);
    response.cookies.delete(GUEST_COOKIE_NAME);
    return response;
  } catch (error) {
    return serverError(error);
  }
}
