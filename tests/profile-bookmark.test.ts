import { SQLiteSyncDialect } from "drizzle-orm/sqlite-core";
import type { SQL } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({
  NextResponse: class {
    static json(body: unknown, init?: ResponseInit) {
      return { body, init };
    }
  },
}));

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: async () => ({ env: {} }),
}));

const {
  listAuthorDialogues,
  listBookmarkedDialogues,
  toggleBookmark,
} = await import("../src/lib/api");
const { bookmarkRules, voteRules } = await import("../src/lib/ratelimit");
const { API_ROUTES } = await import("../src/lib/types");

type AppDb = Parameters<typeof toggleBookmark>[0];

const dialect = new SQLiteSyncDialect();

function makeFeedRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "dlg-1",
    character_name: "Mordin Solus",
    quote_text: "Had to be me. Someone else might have gotten it wrong.",
    context_note: "Tuchanka shroud",
    is_spoiler: 1,
    author_tier: "discord",
    vote_count: 12,
    weighted_score: 12,
    reflection_count: 1,
    created_at: 1_700_000_000_000,
    game_id: 73,
    game_slug: "mass-effect-3",
    game_name: "Mass Effect 3",
    game_cover_image_id: "co1234",
    game_release_year: 2012,
    game_quote_count: 5,
    author_handle: "Commander",
    author_avatar_url: "https://cdn.discordapp.com/avatars/1/abc.png",
    tags_json: JSON.stringify([{ slug: "sacrifice", name: "Sacrifice" }]),
    op_reflection_json: null,
    has_voted: 0,
    is_bookmarked: 1,
    ...overrides,
  };
}

describe("API_ROUTES.bookmark", () => {
  it("builds the bookmark endpoint path for a dialogue id", () => {
    expect(API_ROUTES.bookmark("dlg-42")).toBe("/api/dialogues/dlg-42/bookmark");
  });
});

describe("bookmarkRules", () => {
  it("uses a 60 requests per minute sliding window matching voteRules", () => {
    expect(bookmarkRules).toEqual([{ action: "bookmark", limit: 60, window: "1 m" }]);
    expect(bookmarkRules[0]?.limit).toBe(voteRules[0]?.limit);
    expect(bookmarkRules[0]?.window).toBe(voteRules[0]?.window);
  });
});

describe("toggleBookmark", () => {
  it("returns not_found when the dialogue does not exist or is not published", async () => {
    const db = {
      get: vi.fn().mockResolvedValueOnce(undefined),
      delete: vi.fn(),
      insert: vi.fn(),
    } as unknown as AppDb;

    const result = await toggleBookmark(db, "missing-id", "user-1");

    expect(result).toEqual({ status: "not_found" });
    expect(db.delete).not.toHaveBeenCalled();
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("inserts a bookmark when none exists and returns isBookmarked: true", async () => {
    const onConflictDoNothing = vi.fn().mockResolvedValue(undefined);
    const values = vi.fn().mockReturnValue({ onConflictDoNothing });
    const insert = vi.fn().mockReturnValue({ values });
    const db = {
      get: vi
        .fn()
        .mockResolvedValueOnce({ id: "dlg-1" })
        .mockResolvedValueOnce(undefined),
      insert,
      delete: vi.fn(),
    } as unknown as AppDb;

    const result = await toggleBookmark(db, "dlg-1", "user-1");

    expect(result).toEqual({ status: "ok", isBookmarked: true });
    expect(insert).toHaveBeenCalledTimes(1);
    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-1",
        dialogueId: "dlg-1",
        createdAt: expect.any(Date),
      }),
    );
    expect(onConflictDoNothing).toHaveBeenCalledTimes(1);
  });

  it("deletes an existing bookmark and returns isBookmarked: false", async () => {
    const where = vi.fn().mockResolvedValue(undefined);
    const del = vi.fn().mockReturnValue({ where });
    const db = {
      get: vi
        .fn()
        .mockResolvedValueOnce({ id: "dlg-1" })
        .mockResolvedValueOnce({ dialogue_id: "dlg-1" }),
      insert: vi.fn(),
      delete: del,
    } as unknown as AppDb;

    const result = await toggleBookmark(db, "dlg-1", "user-1");

    expect(result).toEqual({ status: "ok", isBookmarked: false });
    expect(del).toHaveBeenCalledTimes(1);
    expect(where).toHaveBeenCalledTimes(1);
  });
});

describe("listAuthorDialogues", () => {
  it("queries published dialogues for a discord author ordered by created_at DESC", async () => {
    const queries: Array<{ sql: string; params: unknown[] }> = [];
    const db = {
      all: vi.fn(async (query: SQL) => {
        queries.push(dialect.sqlToQuery(query));
        return [makeFeedRow()];
      }),
    } as unknown as AppDb;

    const items = await listAuthorDialogues(
      db,
      { tier: "discord", id: "user-1", handle: "Commander", avatarUrl: null },
      25,
    );

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: "dlg-1",
      characterName: "Mordin Solus",
      isBookmarked: true,
      game: { slug: "mass-effect-3" },
    });
    expect(queries[0]?.sql).toContain("d.author_user_id = ?");
    expect(queries[0]?.sql).toContain("d.status = 'published'");
    expect(queries[0]?.sql).toContain("ORDER BY d.created_at DESC");
    expect(queries[0]?.sql).toContain("LIMIT ?");
    expect(queries[0]?.params).toContain("user-1");
    expect(queries[0]?.params.at(-1)).toBe(25);
  });

  it("queries published dialogues for a guest author using author_guest_id", async () => {
    const queries: Array<{ sql: string; params: unknown[] }> = [];
    const db = {
      all: vi.fn(async (query: SQL) => {
        queries.push(dialect.sqlToQuery(query));
        return [makeFeedRow({ author_tier: "guest", author_avatar_url: null, is_bookmarked: 0 })];
      }),
    } as unknown as AppDb;

    const items = await listAuthorDialogues(db, {
      tier: "guest",
      id: "guest-9",
      handle: "wanderer",
      avatarUrl: null,
    });

    expect(items).toHaveLength(1);
    expect(items[0]?.author).toEqual({
      handle: "Commander",
      tier: "guest",
      avatarUrl: null,
    });
    expect(queries[0]?.sql).toContain("d.author_guest_id = ?");
    expect(queries[0]?.sql).toContain("d.status = 'published'");
    expect(queries[0]?.params).toContain("guest-9");
    expect(queries[0]?.params.at(-1)).toBe(50);
  });
});

describe("listBookmarkedDialogues", () => {
  it("returns an empty array for guest actors without querying the database", async () => {
    const db = {
      all: vi.fn(),
    } as unknown as AppDb;

    const items = await listBookmarkedDialogues(db, {
      tier: "guest",
      id: "guest-1",
      handle: "wanderer",
      avatarUrl: null,
    });

    expect(items).toEqual([]);
    expect(db.all).not.toHaveBeenCalled();
  });

  it("joins bookmarks for discord actors ordered by b.created_at DESC", async () => {
    const queries: Array<{ sql: string; params: unknown[] }> = [];
    const db = {
      all: vi.fn(async (query: SQL) => {
        queries.push(dialect.sqlToQuery(query));
        return [makeFeedRow({ id: "dlg-saved", is_bookmarked: 1 })];
      }),
    } as unknown as AppDb;

    const items = await listBookmarkedDialogues(
      db,
      { tier: "discord", id: "user-7", handle: "Archivist", avatarUrl: null },
      15,
    );

    expect(items).toHaveLength(1);
    expect(items[0]?.id).toBe("dlg-saved");
    expect(items[0]?.isBookmarked).toBe(true);
    expect(queries[0]?.sql).toContain("JOIN bookmarks b ON b.dialogue_id = d.id");
    expect(queries[0]?.sql).toContain("b.user_id = ?");
    expect(queries[0]?.sql).toContain("d.status = 'published'");
    expect(queries[0]?.sql).toContain("ORDER BY b.created_at DESC");
    expect(queries[0]?.sql).toContain("LIMIT ?");
    expect(queries[0]?.params).toContain("user-7");
    expect(queries[0]?.params.at(-1)).toBe(15);
  });
});
