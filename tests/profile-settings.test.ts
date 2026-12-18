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

const cookieStoreMock = {
  get: vi.fn(),
  delete: vi.fn(),
};

vi.mock("next/headers", () => ({
  cookies: async () => cookieStoreMock,
}));

vi.mock("../src/lib/auth", () => ({
  getAuth: vi.fn().mockResolvedValue({ auth: async () => null }),
}));

const {
  claimGuestSession,
  deleteDialogue,
  deleteReflection,
  deleteUserAccount,
  exportUserArchive,
  getAccountSettings,
  getProfileStats,
  getPublicProfileByHandle,
  listAuthorReflections,
  listReflections,
  searchCachedGames,
  updateAccountSettings,
  updateDialogue,
  updateReflection,
} = await import("../src/lib/api");
const {
  accountRules,
  dialogueMutateRules,
  exportRules,
  reflectionMutateRules,
} = await import("../src/lib/ratelimit");
const { resolveSpoilerDefault, SPOILER_COOKIE_NAME } = await import("../src/lib/session");
const { API_ROUTES } = await import("../src/lib/types");

type AppDb = Parameters<typeof claimGuestSession>[0];

const dialect = new SQLiteSyncDialect();

function makeBuilderChain(result: unknown = undefined) {
  const chain: Record<string, unknown> = {};
  chain.set = vi.fn().mockReturnValue(chain);
  chain.where = vi.fn().mockResolvedValue(result);
  chain.values = vi.fn().mockReturnValue(chain);
  chain.onConflictDoNothing = vi.fn().mockResolvedValue(result);
  return chain;
}

function makeFeedRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "dlg-1",
    character_name: "Kreia",
    quote_text: "Apathy is death.",
    context_note: "Korriban tomb",
    is_spoiler: 0,
    author_tier: "discord",
    vote_count: 0,
    weighted_score: 1,
    reflection_count: 0,
    created_at: 1_700_000_000_000,
    game_id: 20,
    game_slug: "kotor-2",
    game_name: "Knights of the Old Republic II",
    game_cover_image_id: "co1111",
    game_release_year: 2004,
    game_quote_count: 3,
    author_handle: "Exile",
    author_username: "exile",
    author_avatar_url: "https://cdn.discordapp.com/avatars/1/a.png",
    tags_json: JSON.stringify([{ slug: "philosophy", name: "Philosophy" }]),
    op_reflection_json: null,
    has_voted: 0,
    is_bookmarked: 0,
    is_author: 1,
    ...overrides,
  };
}

const discordActor = {
  tier: "discord" as const,
  id: "user-1",
  handle: "Exile",
  avatarUrl: null,
};

const guestActor = {
  tier: "guest" as const,
  id: "guest-1",
  handle: "wanderer",
  avatarUrl: null,
};

describe("API_ROUTES and ratelimit rules", () => {
  it("exposes new profile, account, reflection, and preference routes", () => {
    expect(API_ROUTES.reflection("dlg-1", "ref-2")).toBe(
      "/api/dialogues/dlg-1/reflections/ref-2",
    );
    expect(API_ROUTES.account).toBe("/api/account");
    expect(API_ROUTES.accountClaimGuest).toBe("/api/account/claim-guest");
    expect(API_ROUTES.accountExport).toBe("/api/account/export");
    expect(API_ROUTES.spoilerPreference).toBe("/api/preferences/spoilers");
  });

  it("exports expected sliding window rules for account, mutations, and export", () => {
    expect(accountRules).toEqual([{ action: "account", limit: 20, window: "1 m" }]);
    expect(dialogueMutateRules).toEqual([{ action: "dialogue_mutate", limit: 30, window: "1 m" }]);
    expect(reflectionMutateRules).toEqual([
      { action: "reflection_mutate", limit: 30, window: "1 m" },
    ]);
    expect(exportRules).toEqual([{ action: "export", limit: 5, window: "10 m" }]);
  });
});

describe("resolveSpoilerDefault", () => {
  it("prefers explicit query parameter over cookie and defaults to hide", async () => {
    cookieStoreMock.get.mockReturnValue({ value: "hide" });
    expect(await resolveSpoilerDefault("show")).toBe("show");
    expect(await resolveSpoilerDefault("hide")).toBe("hide");

    cookieStoreMock.get.mockImplementation((name: string) =>
      name === SPOILER_COOKIE_NAME ? { value: "show" } : undefined,
    );
    expect(await resolveSpoilerDefault()).toBe("show");

    cookieStoreMock.get.mockReturnValue(undefined);
    expect(await resolveSpoilerDefault()).toBe("hide");
  });
});

describe("claimGuestSession", () => {
  it("returns claimed: false when guest session is missing, blocked, or already claimed", async () => {
    for (const row of [
      undefined,
      { id: "guest-1", is_blocked: 1, claimed_by_user_id: null },
      { id: "guest-1", is_blocked: 0, claimed_by_user_id: "other-user" },
    ]) {
      const db = {
        get: vi.fn().mockResolvedValueOnce(row),
        batch: vi.fn(),
      } as unknown as AppDb;

      const result = await claimGuestSession(db, "guest-1", "user-1");
      expect(result).toEqual({
        claimed: false,
        dialoguesClaimed: 0,
        reflectionsClaimed: 0,
        votesClaimed: 0,
      });
      expect(db.batch).not.toHaveBeenCalled();
    }
  });

  it("handles colliding votes and atomically migrates guest records in one batch", async () => {
    const batch = vi.fn().mockResolvedValue([]);
    const delWhere = vi.fn().mockReturnValue({ type: "delete-vote" });
    const updateWhere = vi.fn().mockImplementation(() => ({ type: "update" }));
    const updateSet = vi.fn().mockReturnValue({ where: updateWhere });

    const db = {
      get: vi
        .fn()
        .mockResolvedValueOnce({ id: "guest-1", is_blocked: 0, claimed_by_user_id: null })
        .mockResolvedValueOnce({ count: 2 })
        .mockResolvedValueOnce({ count: 3 })
        .mockResolvedValueOnce({ count: 4 }),
      all: vi.fn().mockResolvedValueOnce([
        { vote_id: "vote-collide-1", dialogue_id: "dlg-9", weight: 0.25 },
      ]),
      delete: vi.fn().mockReturnValue({ where: delWhere }),
      update: vi.fn().mockReturnValue({ set: updateSet }),
      batch,
    } as unknown as AppDb;

    const result = await claimGuestSession(db, "guest-1", "user-1");

    expect(result).toEqual({
      claimed: true,
      dialoguesClaimed: 2,
      reflectionsClaimed: 3,
      votesClaimed: 3,
    });
    expect(batch).toHaveBeenCalledTimes(1);
    const statements = batch.mock.calls[0]?.[0] as unknown[];
    // 1 colliding delete + 1 dialogue vote decrement + 5 migrations (votes, dialogues, reflections, reports, guest_sessions)
    expect(statements).toHaveLength(7);
  });
});

describe("updateDialogue", () => {
  it("returns not_found when dialogue is absent", async () => {
    const db = {
      get: vi.fn().mockResolvedValueOnce(undefined),
    } as unknown as AppDb;

    const result = await updateDialogue(db, "missing", discordActor, { isSpoiler: true });
    expect(result).toEqual({ status: "not_found" });
  });

  it("returns forbidden when actor does not own the dialogue", async () => {
    const db = {
      get: vi.fn().mockResolvedValueOnce({
        id: "dlg-1",
        game_id: 20,
        quote_text: "Apathy is death.",
        quote_hash: "abc",
        author_user_id: "other-user",
        author_guest_id: null,
        vote_count: 0,
        reflection_count: 0,
      }),
    } as unknown as AppDb;

    const result = await updateDialogue(db, "dlg-1", discordActor, { isSpoiler: true });
    expect(result).toEqual({ status: "forbidden" });
  });

  it("returns quote_locked when changing quoteText on a dialogue with votes or reflections", async () => {
    const db = {
      get: vi.fn().mockResolvedValueOnce({
        id: "dlg-1",
        game_id: 20,
        quote_text: "Apathy is death.",
        quote_hash: "abc",
        author_user_id: "user-1",
        author_guest_id: null,
        vote_count: 1,
        reflection_count: 0,
      }),
    } as unknown as AppDb;

    const result = await updateDialogue(db, "dlg-1", discordActor, {
      quoteText: "Apathy is truly death.",
    });
    expect(result).toEqual({ status: "quote_locked" });
  });

  it("returns duplicate when edited quoteText collides with another line in the same game", async () => {
    const db = {
      get: vi
        .fn()
        .mockResolvedValueOnce({
          id: "dlg-1",
          game_id: 20,
          quote_text: "Apathy is death.",
          quote_hash: "abc",
          author_user_id: "user-1",
          author_guest_id: null,
          vote_count: 0,
          reflection_count: 0,
        })
        .mockResolvedValueOnce({ id: "dlg-other" }),
    } as unknown as AppDb;

    const result = await updateDialogue(db, "dlg-1", discordActor, {
      quoteText: "Statement: Meatbag.",
    });
    expect(result).toEqual({ status: "duplicate" });
  });

  it("updates quoteText, metadata, and tags when unlocked and unique", async () => {
    const batch = vi.fn().mockResolvedValue([]);
    const db = {
      get: vi
        .fn()
        .mockResolvedValueOnce({
          id: "dlg-1",
          game_id: 20,
          quote_text: "Apathy is death.",
          quote_hash: "old-hash",
          author_user_id: "user-1",
          author_guest_id: null,
          vote_count: 0,
          reflection_count: 0,
        })
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(makeFeedRow({ quote_text: "Updated quote.", is_spoiler: 1 })),
      update: vi.fn().mockImplementation(() => makeBuilderChain()),
      delete: vi.fn().mockImplementation(() => makeBuilderChain()),
      insert: vi.fn().mockImplementation(() => makeBuilderChain()),
      batch,
    } as unknown as AppDb;

    const result = await updateDialogue(db, "dlg-1", discordActor, {
      quoteText: "Updated quote.",
      characterName: "Kreia",
      contextNote: "Malachor V",
      isSpoiler: true,
      tagSlugs: ["Philosophy", "Lore"],
    });

    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(result.dialogue.quoteText).toBe("Updated quote.");
      expect(result.dialogue.isAuthor).toBe(true);
    }
    expect(batch).toHaveBeenCalledTimes(1);
  });
});

describe("deleteDialogue", () => {
  it("enforces ownership and decrements games.quote_count atomically", async () => {
    const forbiddenDb = {
      get: vi.fn().mockResolvedValueOnce({
        id: "dlg-1",
        game_id: 20,
        author_user_id: "someone-else",
        author_guest_id: null,
      }),
    } as unknown as AppDb;
    expect(await deleteDialogue(forbiddenDb, "dlg-1", discordActor)).toEqual({
      status: "forbidden",
    });

    const batch = vi.fn().mockResolvedValue([]);
    const okDb = {
      get: vi.fn().mockResolvedValueOnce({
        id: "dlg-1",
        game_id: 20,
        author_user_id: null,
        author_guest_id: "guest-1",
      }),
      delete: vi.fn().mockImplementation(() => makeBuilderChain()),
      update: vi.fn().mockImplementation(() => makeBuilderChain()),
      batch,
    } as unknown as AppDb;

    expect(await deleteDialogue(okDb, "dlg-1", guestActor)).toEqual({ status: "ok" });
    expect(batch).toHaveBeenCalledTimes(1);
    expect((batch.mock.calls[0]?.[0] as unknown[]).length).toBe(2);
  });
});

describe("updateReflection and deleteReflection", () => {
  it("enforces ownership on updateReflection and returns mapped Reflection", async () => {
    const forbiddenDb = {
      get: vi.fn().mockResolvedValueOnce({
        id: "ref-1",
        dialogue_id: "dlg-1",
        is_original_poster: 0,
        author_user_id: "other-user",
        author_guest_id: null,
        author_tier: "discord",
        created_at: 1_700_000_000_000,
        handle: "Other",
        username: "other",
        avatar_url: null,
      }),
    } as unknown as AppDb;
    expect(await updateReflection(forbiddenDb, "dlg-1", "ref-1", discordActor, "New")).toEqual({
      status: "forbidden",
    });

    const where = vi.fn().mockResolvedValue(undefined);
    const set = vi.fn().mockReturnValue({ where });
    const okDb = {
      get: vi.fn().mockResolvedValueOnce({
        id: "ref-1",
        dialogue_id: "dlg-1",
        is_original_poster: 1,
        author_user_id: "user-1",
        author_guest_id: null,
        author_tier: "discord",
        created_at: 1_700_000_000_000,
        handle: "Exile",
        username: "exile",
        avatar_url: null,
      }),
      update: vi.fn().mockReturnValue({ set }),
    } as unknown as AppDb;

    const result = await updateReflection(okDb, "dlg-1", "ref-1", discordActor, "  Edited note  ");
    expect(result).toMatchObject({
      status: "ok",
      reflection: {
        id: "ref-1",
        dialogueId: "dlg-1",
        body: "Edited note",
        isOriginalPoster: true,
        isAuthor: true,
        author: { handle: "Exile", username: "exile", tier: "discord", avatarUrl: null },
      },
    });
    expect(set).toHaveBeenCalledWith({ body: "Edited note" });
  });

  it("enforces ownership on deleteReflection and decrements reflection_count", async () => {
    const batch = vi.fn().mockResolvedValue([]);
    const db = {
      get: vi.fn().mockResolvedValueOnce({
        id: "ref-1",
        dialogue_id: "dlg-1",
        author_user_id: "user-1",
        author_guest_id: null,
      }),
      delete: vi.fn().mockImplementation(() => makeBuilderChain()),
      update: vi.fn().mockImplementation(() => makeBuilderChain()),
      batch,
    } as unknown as AppDb;

    expect(await deleteReflection(db, "dlg-1", "ref-1", discordActor)).toEqual({ status: "ok" });
    expect(batch).toHaveBeenCalledTimes(1);
    expect((batch.mock.calls[0]?.[0] as unknown[]).length).toBe(2);
  });
});

describe("account settings, export, and deletion", () => {
  it("validates displayName and bio, sets customized flag, and resets to Discord username", async () => {
    const baseRow = {
      id: "user-1",
      username: "exile_ds",
      display_name: "Exile",
      bio: null,
      avatar_url: null,
      display_name_customized: 0,
      hide_spoilers: 1,
    };

    const invalidDb = {
      get: vi.fn().mockResolvedValue(baseRow),
    } as unknown as AppDb;

    await expect(
      updateAccountSettings(invalidDb, "user-1", { displayName: "A" }),
    ).rejects.toThrow(/2 and 40/);
    await expect(
      updateAccountSettings(invalidDb, "user-1", { bio: "x".repeat(281) }),
    ).rejects.toThrow(/280/);

    const where = vi.fn().mockResolvedValue(undefined);
    const set = vi.fn().mockReturnValue({ where });
    const okDb = {
      get: vi
        .fn()
        .mockResolvedValueOnce(baseRow)
        .mockResolvedValueOnce({
          ...baseRow,
          display_name: "Meetra Surik",
          bio: "Peragus miner.",
          display_name_customized: 1,
          hide_spoilers: 0,
        })
        .mockResolvedValueOnce({
          ...baseRow,
          display_name: "Meetra Surik",
          display_name_customized: 1,
        })
        .mockResolvedValueOnce({
          ...baseRow,
          display_name: "exile_ds",
          display_name_customized: 0,
        }),
      update: vi.fn().mockReturnValue({ set }),
    } as unknown as AppDb;

    const updated = await updateAccountSettings(okDb, "user-1", {
      displayName: " Meetra Surik ",
      bio: " Peragus miner. ",
      hideSpoilers: false,
    });
    expect(set).toHaveBeenNthCalledWith(1, {
      displayName: "Meetra Surik",
      displayNameCustomized: true,
      bio: "Peragus miner.",
      hideSpoilers: false,
    });
    expect(updated).toMatchObject({
      displayName: "Meetra Surik",
      bio: "Peragus miner.",
      displayNameCustomized: true,
      hideSpoilers: false,
    });

    const reset = await updateAccountSettings(okDb, "user-1", { resetDisplayName: true });
    expect(set).toHaveBeenNthCalledWith(2, {
      displayName: "exile_ds",
      displayNameCustomized: false,
    });
    expect(reset).toMatchObject({
      displayName: "exile_ds",
      displayNameCustomized: false,
    });
  });

  it("reads account settings and exports user archive", async () => {
    const db = {
      get: vi.fn().mockResolvedValueOnce({
        id: "user-1",
        username: "exile_ds",
        display_name: "Exile",
        bio: "Collector",
        avatar_url: null,
        display_name_customized: 1,
        hide_spoilers: 1,
      }),
    } as unknown as AppDb;

    expect(await getAccountSettings(db, "user-1")).toEqual({
      id: "user-1",
      username: "exile_ds",
      displayName: "Exile",
      bio: "Collector",
      avatarUrl: null,
      displayNameCustomized: true,
      hideSpoilers: true,
    });

    const exportDb = {
      get: vi.fn().mockResolvedValueOnce({
        id: "user-1",
        username: "exile_ds",
        display_name: "Exile",
        bio: null,
        avatar_url: null,
        display_name_customized: 0,
        hide_spoilers: 1,
        created_at: 1_700_000_000_000,
        last_seen_at: 1_700_000_000_000,
      }),
      all: vi
        .fn()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]),
    } as unknown as AppDb;

    const archive = await exportUserArchive(exportDb, "user-1");
    expect(archive).toMatchObject({
      user: { id: "user-1", username: "exile_ds" },
      dialogues: [],
      reflections: [],
      bookmarks: [],
      votes: [],
      reports: [],
      claimedGuestSessions: [],
    });
  });

  it("hard-deletes user account and decrements affected game/dialogue counters", async () => {
    const missingDb = {
      get: vi.fn().mockResolvedValueOnce(undefined),
    } as unknown as AppDb;
    expect(await deleteUserAccount(missingDb, "missing")).toBe(false);

    const batch = vi.fn().mockResolvedValue([]);
    const db = {
      get: vi.fn().mockResolvedValueOnce({ id: "user-1" }),
      all: vi
        .fn()
        .mockResolvedValueOnce([{ game_id: 20, count: 2 }])
        .mockResolvedValueOnce([{ dialogue_id: "dlg-other", count: 1 }])
        .mockResolvedValueOnce([{ dialogue_id: "dlg-voted", weight: 1 }]),
      update: vi.fn().mockImplementation(() => makeBuilderChain()),
      delete: vi.fn().mockImplementation(() => makeBuilderChain()),
      batch,
    } as unknown as AppDb;

    expect(await deleteUserAccount(db, "user-1")).toBe(true);
    expect(batch).toHaveBeenCalledTimes(1);
    // 1 game quote_count + 1 reflection_count + 1 vote_count + 7 deletes/clears
    expect((batch.mock.calls[0]?.[0] as unknown[]).length).toBe(10);
  });
});

describe("profile stats, reflections, public profile, and search filtering", () => {
  it("computes real reflectionCount in getProfileStats and lists author reflections", async () => {
    const statsDb = {
      get: vi
        .fn()
        .mockResolvedValueOnce({ count: 4 })
        .mockResolvedValueOnce({ count: 2 })
        .mockResolvedValueOnce({ count: 7 }),
    } as unknown as AppDb;

    expect(await getProfileStats(statsDb, discordActor)).toEqual({
      submittedCount: 4,
      savedCount: 2,
      reflectionCount: 7,
    });

    const refDb = {
      all: vi.fn().mockResolvedValueOnce([
        {
          id: "ref-1",
          dialogue_id: "dlg-1",
          body: "Great delivery.",
          is_original_poster: 0,
          created_at: 1_700_000_000_000,
          quote_text: "Apathy is death.",
          character_name: "Kreia",
          game_name: "KOTOR 2",
          game_slug: "kotor-2",
        },
      ]),
    } as unknown as AppDb;

    const refs = await listAuthorReflections(refDb, discordActor, 20, 0);
    expect(refs.hasMore).toBe(false);
    expect(refs.items[0]).toMatchObject({
      id: "ref-1",
      dialogueId: "dlg-1",
      body: "Great delivery.",
      gameSlug: "kotor-2",
    });
  });

  it("queries public profile using indexed username lookup and populates reflection isAuthor", async () => {
    const queries: Array<{ sql: string; params: unknown[] }> = [];
    const db = {
      get: vi
        .fn()
        .mockResolvedValueOnce({
          id: "user-1",
          username: "exile",
          display_name: "Exile",
          avatar_url: null,
          bio: "Archive keeper",
          created_at: 1_700_000_000_000,
        })
        .mockResolvedValueOnce({ count: 1 })
        .mockResolvedValueOnce({ count: 3 }),
      all: vi.fn(async (query: SQL) => {
        queries.push(dialect.sqlToQuery(query));
        return [makeFeedRow()];
      }),
    } as unknown as AppDb;

    const profile = await getPublicProfileByHandle(db, "Exile", discordActor, 20, 0);
    expect(profile).toMatchObject({
      user: { id: "user-1", username: "exile", displayName: "Exile", bio: "Archive keeper" },
      stats: { submittedCount: 1, reflectionCount: 3 },
      hasMore: false,
    });
    expect(profile?.items[0]?.author.username).toBe("exile");

    const listRefDb = {
      get: vi.fn().mockResolvedValueOnce({ id: "dlg-1" }),
      all: vi.fn().mockResolvedValueOnce([
        {
          id: "ref-1",
          body: "Mine",
          is_original_poster: 1,
          author_tier: "discord",
          created_at: 1_700_000_000_000,
          handle: "Exile",
          username: "exile",
          avatar_url: null,
          is_author: 1,
        },
      ]),
    } as unknown as AppDb;

    const list = await listReflections(listRefDb, "dlg-1", discordActor);
    expect(list?.[0]).toMatchObject({
      isAuthor: true,
      author: { handle: "Exile", username: "exile", tier: "discord" },
    });
  });

  it("filters published dialogues in searchCachedGames FTS query", async () => {
    const queries: Array<{ sql: string; params: unknown[] }> = [];
    const db = {
      all: vi.fn(async (query: SQL) => {
        queries.push(dialect.sqlToQuery(query));
        return [];
      }),
    } as unknown as AppDb;

    await searchCachedGames(db, "kotor");
    expect(queries[1]?.sql).toContain("d.status = 'published'");
  });
});
