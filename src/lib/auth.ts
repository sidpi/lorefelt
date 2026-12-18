import { sql } from "drizzle-orm";
import NextAuth from "next-auth";
import Discord from "next-auth/providers/discord";
import type { DiscordProfile } from "next-auth/providers/discord";
import authConfig from "../../auth.config";
import { users } from "@/db/schema";
import { getDb } from "./api";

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
      set: { username, displayName, avatarUrl, lastSeenAt: now },
    });

  const row = await db.get<{ id: string; display_name: string; avatar_url: string | null }>(
    sql`SELECT id, display_name, avatar_url FROM users WHERE discord_id = ${discordId} LIMIT 1`,
  );
  if (!row) return null;
  return { id: row.id, displayName: row.display_name, avatarUrl: row.avatar_url };
}

import { getAppEnv } from "./api";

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
        return true;
      },
    },
  });
  return cachedAuth;
}
