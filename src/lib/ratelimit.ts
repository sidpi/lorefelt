import { Ratelimit, type Duration } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export interface RateLimitEnv {
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
}

export type RateScope = "user" | "guest" | "ip";

export interface RateRule {
  action: string;
  limit: number;
  window: Duration;
}

export interface RateCheckResult {
  limited: boolean;
  retryAfterSeconds?: number;
}

const limiters = new Map<string, Ratelimit>();
let warnedDisabled = false;
let warnedFailure = false;

function warnOnce(kind: "disabled" | "failure", message: string): void {
  if (kind === "disabled") {
    if (warnedDisabled) return;
    warnedDisabled = true;
  } else {
    if (warnedFailure) return;
    warnedFailure = true;
  }
  console.warn(message);
}

export async function checkRateLimit(input: {
  env: RateLimitEnv;
  scope: RateScope;
  id: string;
  rules: RateRule[];
}): Promise<RateCheckResult> {
  const url = input.env.UPSTASH_REDIS_REST_URL;
  const token = input.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    warnOnce("disabled", "Upstash rate limiting is not configured; allowing requests.");
    return { limited: false };
  }

  try {
    const redis = new Redis({ url, token, enableTelemetry: false });
    for (const rule of input.rules) {
      const cacheKey = `${url}|${rule.action}|${rule.limit}|${rule.window}`;
      let limiter = limiters.get(cacheKey);
      if (!limiter) {
        limiter = new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(rule.limit, rule.window),
          prefix: "lorefelt",
        });
        limiters.set(cacheKey, limiter);
      }

      const identifier = `rl:${rule.action}:${input.scope}:${input.id}`;
      const result = await limiter.limit(identifier);
      if (!result.success) {
        return {
          limited: true,
          retryAfterSeconds: Math.max(1, Math.ceil((result.reset - Date.now()) / 1000)),
        };
      }
    }
  } catch (error) {
    warnOnce("failure", `Upstash rate limiting failed; allowing request: ${String(error)}`);
  }

  return { limited: false };
}

export const guestSessionRules: RateRule[] = [
  { action: "guest_session_ip", limit: 3, window: "1 h" },
];

export const guestDialogueRules: RateRule[] = [
  { action: "dialogue_short", limit: 1, window: "5 m" },
  { action: "dialogue_daily", limit: 3, window: "1 d" },
];

export const discordDialogueRules: RateRule[] = [
  { action: "dialogue_discord", limit: 10, window: "15 m" },
];

export const guestReflectionRules: RateRule[] = [
  { action: "reflection_short", limit: 1, window: "5 m" },
  { action: "reflection_daily", limit: 3, window: "1 d" },
];

export const voteRules: RateRule[] = [{ action: "vote", limit: 60, window: "1 m" }];

export const bookmarkRules: RateRule[] = [{ action: "bookmark", limit: 60, window: "1 m" }];

export const accountRules: RateRule[] = [{ action: "account", limit: 20, window: "1 m" }];

export const dialogueMutateRules: RateRule[] = [
  { action: "dialogue_mutate", limit: 30, window: "1 m" },
];

export const reflectionMutateRules: RateRule[] = [
  { action: "reflection_mutate", limit: 30, window: "1 m" },
];

export const exportRules: RateRule[] = [{ action: "export", limit: 5, window: "10 m" }];

export const guestSearchRules: RateRule[] = [
  { action: "search_ip", limit: 60, window: "1 m" },
];

export const discordSearchRules: RateRule[] = [
  { action: "search_user", limit: 30, window: "1 m" },
];

export const guestLiveLookupRules: RateRule[] = [
  { action: "igdb_lookup_ip", limit: 3, window: "10 m" },
];
