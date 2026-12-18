"use client";

import { useState } from "react";
import { API_ROUTES, type ApiError, type VoteResponse } from "@/lib/types";
import { parseApiError } from "@/components/api-client";

interface VoteButtonProps {
  dialogueId: string;
  initialCount: number;
  initialVoted: boolean;
  onError?: (error: ApiError | null) => void;
}

export function VoteButton({
  dialogueId,
  initialCount,
  initialVoted,
  onError,
}: VoteButtonProps) {
  const [voted, setVoted] = useState(initialVoted);
  const [count, setCount] = useState(initialCount);
  const [pending, setPending] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleToggle() {
    if (pending) return;

    const nextVoted = !voted;
    const nextCount = Math.max(0, count + (nextVoted ? 1 : -1));
    setVoted(nextVoted);
    setCount(nextCount);
    setPending(true);
    setLocalError(null);
    onError?.(null);

    try {
      const response = await fetch(API_ROUTES.vote(dialogueId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        const apiError = await parseApiError(response);
        setVoted(voted);
        setCount(count);
        if (onError) {
          onError(apiError);
        } else {
          setLocalError(
            apiError.retryAfterSeconds
              ? `${apiError.error} (${apiError.retryAfterSeconds}s)`
              : apiError.error
          );
        }
        return;
      }

      const data = (await response.json()) as VoteResponse;
      setVoted(data.hasVoted);
      setCount(data.voteCount);
    } catch {
      setVoted(voted);
      setCount(count);
      const fallback: ApiError = {
        error: "Could not update your vote right now.",
        code: "server_error",
      };
      if (onError) {
        onError(fallback);
      } else {
        setLocalError(fallback.error);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={handleToggle}
        disabled={pending}
        aria-busy={pending}
        aria-pressed={voted}
        aria-label={voted ? `Remove vote (${count} votes)` : `Upvote line (${count} votes)`}
        className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1 font-mono text-xs tabular transition-editorial active:scale-95 ${
          voted
            ? "border-accent bg-accent/12 font-medium text-accent"
            : "border-hairline text-ink-muted hover:border-ink/30 hover:text-ink"
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-block transition-transform duration-150 ease-[var(--ease-editorial)] ${
            voted ? "-translate-y-[0.5px]" : "translate-y-0"
          }`}
        >
          ▲
        </span>
        <span>{count}</span>
      </button>
      {localError ? (
        <span
          role="status"
          aria-live="polite"
          className="mt-1 animate-lore-fade text-xs text-danger"
        >
          {localError}
        </span>
      ) : null}
    </div>
  );
}
