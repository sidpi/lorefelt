import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  GUEST_COOKIE_NAME,
  apiError,
  deleteUserAccount,
  getAccountSettings,
  getAppEnv,
  getDb,
  jsonResponse,
  readJsonBody,
  serverError,
  updateAccountSettings,
} from "@/lib/api";
import { accountRules, checkRateLimit } from "@/lib/ratelimit";
import { SPOILER_COOKIE_NAME, resolveActor } from "@/lib/session";
import type { UpdateAccountRequest } from "@/lib/types";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

const updateAccountSchema = z
  .object({
    displayName: z.string().trim().min(2).max(40).optional(),
    bio: z.string().trim().max(280).nullable().optional(),
    resetDisplayName: z.boolean().optional(),
    hideSpoilers: z.boolean().optional(),
  })
  .strict();

function isSecureRequest(request: NextRequest): boolean {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  return forwardedProto === "https" || new URL(request.url).protocol === "https:";
}

export async function GET(request: NextRequest) {
  try {
    const actor = await resolveActor(request);
    if (!actor || actor.tier !== "discord") {
      return apiError("unauthorized", 401, "Sign in with Discord to view account settings.");
    }

    const db = await getDb();
    const settings = await getAccountSettings(db, actor.id);
    if (!settings) return apiError("not_found", 404);

    return jsonResponse(settings);
  } catch (error) {
    return serverError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const actor = await resolveActor(request);
    if (!actor || actor.tier !== "discord") {
      return apiError("unauthorized", 401, "Sign in with Discord to update account settings.");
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

    const payload = await readJsonBody(request);
    const parsed = updateAccountSchema.safeParse(payload);
    if (!parsed.success) {
      return apiError(
        "validation_failed",
        400,
        parsed.error.issues[0]?.message ?? "Check your account settings and try again.",
      );
    }

    const input: UpdateAccountRequest = {
      ...(parsed.data.displayName !== undefined ? { displayName: parsed.data.displayName } : {}),
      ...(parsed.data.bio !== undefined
        ? { bio: parsed.data.bio === "" ? null : parsed.data.bio }
        : {}),
      ...(parsed.data.resetDisplayName !== undefined
        ? { resetDisplayName: parsed.data.resetDisplayName }
        : {}),
      ...(parsed.data.hideSpoilers !== undefined
        ? { hideSpoilers: parsed.data.hideSpoilers }
        : {}),
    };

    const db = await getDb();
    const settings = await updateAccountSettings(db, actor.id, input);
    if (!settings) return apiError("not_found", 404);

    const response = jsonResponse(settings);
    if (parsed.data.hideSpoilers !== undefined) {
      response.cookies.set({
        name: SPOILER_COOKIE_NAME,
        value: parsed.data.hideSpoilers ? "hide" : "show",
        httpOnly: false,
        sameSite: "lax",
        path: "/",
        secure: isSecureRequest(request),
        maxAge: ONE_YEAR_SECONDS,
      });
    }
    return response;
  } catch (error) {
    return serverError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const actor = await resolveActor(request);
    if (!actor || actor.tier !== "discord") {
      return apiError("unauthorized", 401, "Sign in with Discord to delete your account.");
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

    const db = await getDb();
    const deleted = await deleteUserAccount(db, actor.id);
    if (!deleted) return apiError("not_found", 404);

    const secure = isSecureRequest(request);
    const response = jsonResponse({ deleted: true });
    response.cookies.set({
      name: GUEST_COOKIE_NAME,
      value: "",
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure,
      maxAge: 0,
    });
    response.cookies.set({
      name: "authjs.session-token",
      value: "",
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    response.cookies.set({
      name: "__Secure-authjs.session-token",
      value: "",
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: true,
      maxAge: 0,
    });
    return response;
  } catch (error) {
    return serverError(error);
  }
}
