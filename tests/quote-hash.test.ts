import { describe, expect, it } from "vitest";
import { normalizeQuote, quoteHash } from "../src/lib/quote-hash";

describe("quote-hash", () => {
  it("hashes the same line identically across casing, quoting and spacing", async () => {
    const line = "“The cake is a lie!”";
    const variants = [
      "the cake is a lie",
      "  THE   cake\tis\n a lie.  ",
      '"the cake is a lie?"',
      "‘The Cake Is A Lie’",
    ];

    const expected = await quoteHash(line);
    expect(expected).toMatch(/^[0-9a-f]{64}$/);
    for (const variant of variants) {
      expect(normalizeQuote(variant)).toBe("the cake is a lie");
      expect(await quoteHash(variant)).toBe(expected);
    }
  });

  it("hashes a different line differently", async () => {
    const first = await quoteHash("The cake is a lie");
    const second = await quoteHash("The cake is a truth");
    expect(first).not.toBe(second);
  });

  it("normalizes NFC and drops trailing punctuation", () => {
    expect(normalizeQuote("Café  au   lait...")).toBe(normalizeQuote("cafe\u0301 au lait"));
  });
});
