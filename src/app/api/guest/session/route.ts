import type { NextRequest } from "next/server";
import {
  GUEST_COOKIE_NAME,
  apiError,
  clientIp,
  createGuestSession,
  envValue,
  getAppEnv,
  guestSessionSchema,
  hashIp,
  jsonResponse,
  readJsonBody,
  resolveGuestSecret,
  serverError,
  validateGuestHandle,
  verifyTurnstile,
} from "@/lib/api";
import { checkRateLimit, guestSessionRules } from "@/lib/ratelimit";

/**
 * Exposes the public Turnstile site key from runtime Worker env (`wrangler.jsonc` vars)
 * so client components still work when `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is not inlined at build time.
 */
export async function GET() {
  try {
    const env = await getAppEnv();
    const siteKey = envValue(env, "NEXT_PUBLIC_TURNSTILE_SITE_KEY")?.trim() || null;
    return jsonResponse({ siteKey }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const env = await getAppEnv();
    const ip = clientIp(request);
    const secret = resolveGuestSecret(envValue(env, "GUEST_SESSION_SECRET"));

    const limit = await checkRateLimit({
      env,
      scope: "ip",
      id: await hashIp(ip, secret),
      rules: guestSessionRules,
    });
    if (limit.limited) {
      return apiError("rate_limited", 429, undefined, limit.retryAfterSeconds);
    }

    const payload = await readJsonBody(request);
    const parsed = guestSessionSchema.safeParse(payload);
    if (!parsed.success) {
      return apiError("validation_failed", 400, "Enter a guest handle to continue.");
    }
    if (parsed.data.honeypot) {
      return apiError("validation_failed", 400, "That request could not be validated.");
    }

    const handle = validateGuestHandle(parsed.data.displayName);
    if (!handle.ok) {
      return apiError(
        "validation_failed",
        400,
        "Handles are 3-24 characters: lowercase letters, numbers, dashes or underscores.",
      );
    }

    const verified = await verifyTurnstile(
      envValue(env, "TURNSTILE_SECRET_KEY"),
      parsed.data.turnstileToken,
      ip,
    );
    if (!verified) return apiError("turnstile_failed", 400);

    const session = await createGuestSession(request, handle.value);
    const response = jsonResponse({
      displayName: handle.value,
      expiresAt: session.expiresAt.toISOString(),
    });
    const forwardedProto = request.headers.get("x-forwarded-proto");
    const secure = forwardedProto === "https" || new URL(request.url).protocol === "https:";
    response.cookies.set({
      name: GUEST_COOKIE_NAME,
      value: session.token,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure,
      expires: session.expiresAt,
      maxAge: Math.max(1, Math.floor((session.expiresAt.getTime() - Date.now()) / 1000)),
    });
    return response;
  } catch (error) {
    return serverError(error);
  }
}
