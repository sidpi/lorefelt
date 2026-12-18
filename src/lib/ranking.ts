import { TIER_VOTE_WEIGHT, TIER_WEIGHT, type AuthorTier } from "./types";

export function voteWeight(tier: AuthorTier): number {
  return TIER_VOTE_WEIGHT[tier];
}

/**
 * Author-tier base weight plus voting weight. A numeric `votes` argument is
 * treated as the already-summed stamped vote weight; an array is summed using
 * the per-tier vote weights.
 */
export function weightedScore(tier: AuthorTier, votes: number | readonly AuthorTier[]): number {
  const base = TIER_WEIGHT[tier];
  if (typeof votes === "number") {
    return base + votes;
  }
  return votes.reduce((sum, voterTier) => sum + TIER_VOTE_WEIGHT[voterTier], base);
}

export const TRENDING_HALF_LIFE_HOURS = 48;

/**
 * Exponential time decay with a 48 hour half-life:
 * `score * 0.5 ** (ageHours / 48)`. Future timestamps are clamped to age 0.
 */
export function trending(
  score: number,
  createdAt: Date | string | number,
  now: Date = new Date(),
): number {
  const created = createdAt instanceof Date ? createdAt : new Date(createdAt);
  const ageHours = Math.max(0, (now.getTime() - created.getTime()) / 3_600_000);
  return score * Math.pow(0.5, ageHours / TRENDING_HALF_LIFE_HOURS);
}
