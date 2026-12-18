"use client";

import { useEffect, useState } from "react";
import type { ApiError } from "@/lib/types";

interface RateLimitBannerProps {
  error: ApiError | null;
  className?: string;
}

export function RateLimitBanner({ error, className = "" }: RateLimitBannerProps) {
  const [trackedError, setTrackedError] = useState<ApiError | null>(error);
  const [secondsLeft, setSecondsLeft] = useState<number>(error?.retryAfterSeconds ?? 0);

  if (error !== trackedError) {
    setTrackedError(error);
    setSecondsLeft(error?.retryAfterSeconds ?? 0);
  }

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  if (!error) {
    return <div aria-live="polite" className="sr-only" />;
  }

  const isRateLimited = error.code === "rate_limited";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`animate-lore-enter rounded-md border px-4 py-3 text-sm ${
        isRateLimited
          ? "border-hairline bg-surface text-ink-body"
          : "border-danger/40 bg-surface text-danger"
      } ${className}`}
    >
      <p>{error.error}</p>
      {isRateLimited && secondsLeft > 0 ? (
        <p className="mt-1 font-mono text-xs text-ink-muted tabular">
          Try again in {secondsLeft}s
        </p>
      ) : null}
    </div>
  );
}
