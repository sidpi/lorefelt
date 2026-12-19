import { describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({
  NextResponse: class {
    body: unknown;
    init?: ResponseInit;
    constructor(body: unknown, init?: ResponseInit) {
      this.body = body;
      this.init = init;
    }
    static json(body: unknown, init?: ResponseInit) {
      return { body, init };
    }
  },
}));

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: async () => ({ env: {} }),
}));

const {
  buildFtsQuery,
  decodeCursor,
  encodeCursor,
  normalizeTagSlug,
  parseFeedParams,
  slugifyGameName,
  validateGuestHandle,
  verifyTurnstile,
} = await import("../src/lib/api");

describe("feed params", () => {
  it("defaults to top sort and hides spoilers", () => {
    const parsed = parseFeedParams(new URLSearchParams());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.sort).toBe("top");
    expect(parsed.value.spoilers).toBe("hide");
  });

  it("keeps valid filters and cursor", () => {
    const parsed = parseFeedParams(
      new URLSearchParams({ sort: "trending", genre: "adventure", tag: "melancholy", spoilers: "show" }),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value).toMatchObject({
      sort: "trending",
      genre: "adventure",
      tag: "melancholy",
      spoilers: "show",
    });
  });

  it("rejects an unknown sort", () => {
    const parsed = parseFeedParams(new URLSearchParams({ sort: "wat" }));
    expect(parsed.ok).toBe(false);
  });
});

describe("feed cursor", () => {
  it("round-trips a cursor", () => {
    const cursor = { sort: "top" as const, score: 42.5, createdAt: 1_700_000_000_000, id: "abc" };
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  });

  it("rejects a malformed cursor", () => {
    expect(decodeCursor("not-base64!!")).toBeNull();
    const partial = Buffer.from(JSON.stringify({ sort: "top" })).toString("base64url");
    expect(decodeCursor(partial)).toBeNull();
  });
});

describe("guest handles", () => {
  it("accepts a plain handle", () => {
    expect(validateGuestHandle("wandering_scribe")).toEqual({ ok: true, value: "wandering_scribe" });
  });

  it("rejects short, padded, at-prefixed and reserved handles", () => {
    expect(validateGuestHandle("ab").ok).toBe(false);
    expect(validateGuestHandle("has space").ok).toBe(false);
    expect(validateGuestHandle("@handle").ok).toBe(false);
    expect(validateGuestHandle("admin").ok).toBe(false);
    expect(validateGuestHandle("discord").ok).toBe(false);
  });
});

describe("slugs and search", () => {
  it("normalises tag slugs", () => {
    expect(normalizeTagSlug("  ##Boss Intro! ")).toBe("boss-intro");
    expect(normalizeTagSlug("quiet___moment")).toBe("quiet-moment");
  });

  it("slugifies game names with apostrophes", () => {
    expect(slugifyGameName("Baldur’s Gate 3")).toBe("baldurs-gate-3");
    expect(slugifyGameName("NieR: Automata")).toBe("nier-automata");
  });

  it("builds a prefix FTS query capped at six tokens", () => {
    expect(buildFtsQuery("The City  is a machine")).toBe('"the"* AND "city"* AND "is"* AND "a"* AND "machine"*');
    expect(buildFtsQuery("a b c d e f g h").split(" AND ")).toHaveLength(6);
    expect(buildFtsQuery("!!!")).toBe("");
  });
});

describe("turnstile verification", () => {
  it("rejects empty or whitespace-only tokens when a secret is set", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(verifyTurnstile("secret-key", "   ", "1.2.3.4")).resolves.toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("posts trimmed secret, token, and remoteip to Cloudflare siteverify", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(verifyTurnstile("secret-key\n", "tok-123", "1.2.3.4")).resolves.toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(init?.method).toBe("POST");
    const params = init?.body as URLSearchParams;
    expect(params.get("secret")).toBe("secret-key");
    expect(params.get("response")).toBe("tok-123");
    expect(params.get("remoteip")).toBe("1.2.3.4");
    fetchSpy.mockRestore();
  });

  it("returns false when Cloudflare siteverify rejects the token", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ success: false, "error-codes": ["invalid-input-response"] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(verifyTurnstile("secret-key", "bad-token", "unknown")).resolves.toBe(false);
    expect(warnSpy).toHaveBeenCalled();
    fetchSpy.mockRestore();
    warnSpy.mockRestore();
  });
});
