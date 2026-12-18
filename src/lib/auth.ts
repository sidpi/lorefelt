import { sql } from "drizzle-orm";
import NextAuth from "next-auth";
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

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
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
