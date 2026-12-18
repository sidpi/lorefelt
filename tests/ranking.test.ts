import { describe, expect, it } from "vitest";
import { TIER_VOTE_WEIGHT, TIER_WEIGHT } from "../src/lib/types";
import { trending, voteWeight, weightedScore } from "../src/lib/ranking";

describe("ranking", () => {
  it("uses the discord and guest base weights", () => {
    expect(weightedScore("discord", [])).toBe(TIER_WEIGHT.discord);
    expect(weightedScore("guest", [])).toBe(TIER_WEIGHT.guest);
    expect(weightedScore("discord", [])).toBeGreaterThan(weightedScore("guest", []));
  });

  it("weights each vote by the voter tier", () => {
    expect(voteWeight("discord")).toBe(TIER_VOTE_WEIGHT.discord);
    expect(voteWeight("guest")).toBe(TIER_VOTE_WEIGHT.guest);

    const voters = ["discord", "guest", "guest"] as const;
    const expected =
      TIER_WEIGHT.discord + TIER_VOTE_WEIGHT.discord + TIER_VOTE_WEIGHT.guest * 2;
    expect(weightedScore("discord", voters)).toBeCloseTo(expected);
    expect(weightedScore("guest", voters)).toBeCloseTo(
      TIER_WEIGHT.guest + TIER_VOTE_WEIGHT.discord + TIER_VOTE_WEIGHT.guest * 2,
    );
    expect(weightedScore("discord", 1.25)).toBeCloseTo(2.25);
  });

  it("orders fresher items above older items with the same score", () => {
    const now = new Date("2026-06-01T12:00:00Z");
    const fresh = trending(10, new Date("2026-06-01T11:00:00Z"), now);
    const old = trending(10, new Date("2026-05-25T12:00:00Z"), now);
    expect(fresh).toBeGreaterThan(old);
    expect(fresh).toBeCloseTo(10 * Math.pow(0.5, 1 / 48));
  });

  it("lets a much higher score beat a fresher score", () => {
    const now = new Date("2026-06-01T12:00:00Z");
    const strongOld = trending(100, new Date("2026-05-31T12:00:00Z"), now);
    const weakFresh = trending(1, new Date("2026-06-01T12:00:00Z"), now);
    expect(strongOld).toBeGreaterThan(weakFresh);
  });
});
