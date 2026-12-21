import type { MetadataRoute } from "next";
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/api";

export const dynamic = "force-dynamic";

const SITE_URL = "https://lore.sidcandev.in";

const STATIC_ROUTES: MetadataRoute.Sitemap = [
  { url: `${SITE_URL}/`, changeFrequency: "hourly", priority: 1.0 },
  { url: `${SITE_URL}/games`, changeFrequency: "daily", priority: 0.8 },
  { url: `${SITE_URL}/tags`, changeFrequency: "daily", priority: 0.7 },
  { url: `${SITE_URL}/terms`, changeFrequency: "monthly", priority: 0.3 },
  { url: `${SITE_URL}/privacy`, changeFrequency: "monthly", priority: 0.3 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    const db = await getDb();

    const [gameRows, dialogueRows] = await Promise.all([
      db.all<{ slug: string; synced_at: number }>(
        sql`SELECT slug, synced_at
            FROM games
            WHERE quote_count > 0
            ORDER BY quote_count DESC, slug ASC
            LIMIT 500`,
      ),
      db.all<{ id: string; created_at: number }>(
        sql`SELECT id, created_at
            FROM dialogues
            WHERE status = 'published'
            ORDER BY created_at DESC
            LIMIT 500`,
      ),
    ]);

    const gameEntries: MetadataRoute.Sitemap = gameRows.map((row) => ({
      url: `${SITE_URL}/games/${encodeURIComponent(row.slug)}`,
      lastModified: new Date(row.synced_at),
      changeFrequency: "weekly",
      priority: 0.7,
    }));

    const quoteEntries: MetadataRoute.Sitemap = dialogueRows.map((row) => ({
      url: `${SITE_URL}/quotes/${encodeURIComponent(row.id)}`,
      lastModified: new Date(row.created_at),
      changeFrequency: "weekly",
      priority: 0.6,
    }));

    return [...STATIC_ROUTES, ...gameEntries, ...quoteEntries];
  } catch {
    return STATIC_ROUTES;
  }
}
