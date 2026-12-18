import { sql } from "drizzle-orm";
import { cookies } from "next/headers";
import NextAuth from "next-auth";
import Discord from "next-auth/providers/discord";
import type { DiscordProfile } from "next-auth/providers/discord";
import authConfig from "../../auth.config";
import { users } from "@/db/schema";
import {
  GUEST_COOKIE_NAME,
  claimGuestSession,
  envValue,
  getAppEnv,
  getDb,
  resolveGuestSecret,
  verifyGuestToken,
} from "./api";

interface LocalUser {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}

async function upsertDiscordUser(
  profile: DiscordProfile | undefined,
  fallback: { id?: string | null; name?: string | null; image?: string | null },
): Promise<LocalUser | null> {
  const discordId = profile?.id ?? fallback.id;
  if (!discordId) return null;

  const db = await getDb();
  const now = new Date();
  const displayName =
    profile?.global_name ||
    profile?.display_name ||
    profile?.username ||
    fallback.name ||
    `discord-${discordId}`;
  const username = profile?.username ?? displayName;
  const avatarUrl = profile?.avatar
    ? `https://cdn.discordapp.com/avatars/${discordId}/${profile.avatar}.png?size=128`
    : (fallback.image ?? null);

  await db
    .insert(users)
    .values({
      id: crypto.randomUUID(),
      discordId,
      username,
      displayName,
      avatarUrl,
      role: "user",
      trustScore: 0,
      createdAt: now,
      lastSeenAt: now,
    })
    .onConflictDoUpdate({
      target: users.discordId,
      set: {
        username,
        displayName: sql`CASE WHEN users.display_name_customized = 1 THEN users.display_name ELSE excluded.display_name END`,
        avatarUrl,
        lastSeenAt: now,
      },
    });

  const row = await db.get<{ id: string; display_name: string; avatar_url: string | null }>(
    sql`SELECT id, display_name, avatar_url FROM users WHERE discord_id = ${discordId} LIMIT 1`,
  );
  if (!row) return null;
  return { id: row.id, displayName: row.display_name, avatarUrl: row.avatar_url };
}

const AUTH_ENV_KEYS = [
  "AUTH_SECRET",
  "AUTH_DISCORD_ID",
  "AUTH_DISCORD_SECRET",
  "AUTH_URL",
  "NEXTAUTH_URL",
] as const;

// Auth.js reads process.env when the instance is built; on Workers that must
// happen per request, after OpenNext has exposed the Worker bindings.
async function bridgeAuthEnv(): Promise<void> {
  const env = (await getAppEnv()) as unknown as Record<string, string | undefined>;
  for (const key of AUTH_ENV_KEYS) {
    const value = env[key];
    if (value && !process.env[key]) process.env[key] = value;
  }
}

let cachedAuth: ReturnType<typeof NextAuth> | null = null;

export async function getAuth(): Promise<ReturnType<typeof NextAuth>> {
  await bridgeAuthEnv();
  const env = (await getAppEnv()) as unknown as Record<string, string | undefined>;
  cachedAuth ??= NextAuth({
    ...authConfig,
    secret: env.AUTH_SECRET,
    providers: [
      Discord({
        clientId: env.AUTH_DISCORD_ID,
        clientSecret: env.AUTH_DISCORD_SECRET,
        issuer: "https://discord.com",
        authorization: { params: { scope: "identify" } },
      }),
    ],
    callbacks: {
      ...authConfig.callbacks,
      async signIn({ user, account, profile }) {
        if (account?.provider !== "discord") return true;
        const local = await upsertDiscordUser(profile as DiscordProfile | undefined, {
          id: user.id,
          name: user.name,
          image: user.image,
        });
        if (!local) return false;
        user.id = local.id;
        user.name = local.displayName;
        user.image = local.avatarUrl;

        try {
          const cookieStore = await cookies();
          const guestToken = cookieStore.get(GUEST_COOKIE_NAME)?.value;
          if (guestToken) {
            const appEnv = await getAppEnv();
            const secret = resolveGuestSecret(envValue(appEnv, "GUEST_SESSION_SECRET"));
            const payload = await verifyGuestToken(guestToken, secret);
            if (payload) {
              const db = await getDb();
              await claimGuestSession(db, payload.id, local.id);
              cookieStore.delete(GUEST_COOKIE_NAME);
            }
          }
        } catch (error) {
          console.warn("guest_claim_on_signin_failed", error);
        }

        return true;
      },
    },
  });
  return cachedAuth;
}
