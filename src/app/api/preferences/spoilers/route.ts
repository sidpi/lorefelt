import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  apiError,
  getDb,
  jsonResponse,
  readJsonBody,
  serverError,
  updateAccountSettings,
} from "@/lib/api";
import { SPOILER_COOKIE_NAME, resolveActor } from "@/lib/session";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

const spoilerPreferenceSchema = z
  .object({
    spoilers: z.enum(["hide", "show"]),
  })
  .strict();

export async function POST(request: NextRequest) {
  try {
    const payload = await readJsonBody(request);
    const parsed = spoilerPreferenceSchema.safeParse(payload);
    if (!parsed.success) {
      return apiError(
        "validation_failed",
        400,
        parsed.error.issues[0]?.message ?? "Choose whether to hide or show spoilers.",
      );
    }

    const actor = await resolveActor(request);
    if (actor?.tier === "discord") {
      const db = await getDb();
      await updateAccountSettings(db, actor.id, {
        hideSpoilers: parsed.data.spoilers === "hide",
      });
    }

    const forwardedProto = request.headers.get("x-forwarded-proto");
    const secure = forwardedProto === "https" || new URL(request.url).protocol === "https:";
    const response = jsonResponse({ spoilers: parsed.data.spoilers });
    response.cookies.set({
      name: SPOILER_COOKIE_NAME,
      value: parsed.data.spoilers,
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      secure,
      maxAge: ONE_YEAR_SECONDS,
    });
    return response;
  } catch (error) {
    return serverError(error);
  }
}
