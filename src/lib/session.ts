import { sql } from "drizzle-orm";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import {
  GUEST_COOKIE_NAME,
  envValue,
  getAppEnv,
  getDb,
  resolveGuestSecret,
  verifyGuestToken,
  type ActorRef,
} from "./api";
import { getAuth } from "./auth";

export const SPOILER_COOKIE_NAME = "lorefelt_spoilers";

export type Actor = ActorRef;

export interface ServerActor extends Actor {
  username?: string | null;
  expiresAt?: string | null;
  hideSpoilers?: boolean;
}

export async function guestSecret(): Promise<string> {
  const env = await getAppEnv();
  return resolveGuestSecret(envValue(env, "GUEST_SESSION_SECRET"));
}

async function resolveActorInternal(guestToken: string | undefined): Promise<ServerActor | null> {
  let session = null;
  try {
    session = await (await getAuth()).auth();
  } catch {
    session = null;
  }

  const userId = session?.user?.id;
  if (userId) {
    const db = await getDb();
    const row = await db.get<{
      id: string;
      username: string;
      display_name: string;
      avatar_url: string | null;
      hide_spoilers: number | boolean;
    }>(
      sql`SELECT id, username, display_name, avatar_url, hide_spoilers FROM users WHERE id = ${userId} LIMIT 1`,
    );
    if (row) {
      return {
        tier: "discord",
        id: row.id,
        handle: row.display_name,
        avatarUrl: row.avatar_url,
        username: row.username,
        hideSpoilers: Boolean(row.hide_spoilers),
      };
    }
    return {
      tier: "discord",
      id: userId,
      handle: session?.user?.name ?? "discord",
      avatarUrl: session?.user?.image ?? null,
      username: null,
    };
  }

  if (!guestToken) return null;
  const payload = await verifyGuestToken(guestToken, await guestSecret());
  if (!payload) return null;

  const db = await getDb();
  const guest = await db.get<{
    id: string;
    display_name: string;
    is_blocked: number | boolean;
    expires_at: number;
  }>(
    sql`SELECT id, display_name, is_blocked, expires_at
        FROM guest_sessions WHERE id = ${payload.id} LIMIT 1`,
  );
  if (!guest || Boolean(guest.is_blocked) || guest.expires_at <= Date.now()) return null;

  return {
    tier: "guest",
    id: guest.id,
    handle: guest.display_name,
    avatarUrl: null,
    expiresAt: new Date(guest.expires_at).toISOString(),
  };
}

export async function resolveActor(request: NextRequest): Promise<Actor | null> {
  const actor = await resolveActorInternal(request.cookies.get(GUEST_COOKIE_NAME)?.value);
  if (!actor) return null;
  return {
    tier: actor.tier,
    id: actor.id,
    handle: actor.handle,
    avatarUrl: actor.avatarUrl,
  };
}

export async function resolveServerActor(): Promise<ServerActor | null> {
  const cookieStore = await cookies();
  return resolveActorInternal(cookieStore.get(GUEST_COOKIE_NAME)?.value);
}

export async function resolveSpoilerDefault(explicitParam?: string): Promise<"hide" | "show"> {
  if (explicitParam === "show" || explicitParam === "hide") {
    return explicitParam;
  }

  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(SPOILER_COOKIE_NAME)?.value;
  if (cookieValue === "show" || cookieValue === "hide") {
    return cookieValue;
  }

  const actor = await resolveActorInternal(cookieStore.get(GUEST_COOKIE_NAME)?.value);
  if (actor?.tier === "discord" && actor.hideSpoilers !== undefined) {
    return actor.hideSpoilers ? "hide" : "show";
  }

  return "hide";
}
