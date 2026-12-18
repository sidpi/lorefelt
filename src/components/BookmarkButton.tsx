"use client";

import { useState } from "react";
import { Bookmark } from "lucide-react";
import { API_ROUTES, type ApiError, type BookmarkResponse } from "@/lib/types";
import { parseApiError } from "@/components/api-client";
import { RateLimitBanner } from "@/components/RateLimitBanner";

interface BookmarkButtonProps {
  dialogueId: string;
  initialBookmarked: boolean;
  onError?: (err: ApiError | null) => void;
}

export function BookmarkButton({
  dialogueId,
  initialBookmarked,
  onError,
}: BookmarkButtonProps) {
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [pending, setPending] = useState(false);
  const [localError, setLocalError] = useState<ApiError | null>(null);

  async function handleToggle() {
    if (pending) return;

    const prevBookmarked = bookmarked;
    setBookmarked(!prevBookmarked);
    setPending(true);
    setLocalError(null);
    onError?.(null);

    try {
      const response = await fetch(API_ROUTES.bookmark(dialogueId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        const apiError = await parseApiError(response);
        setBookmarked(prevBookmarked);
        if (onError) {
          onError(apiError);
        } else {
          setLocalError(apiError);
        }
        return;
      }

      const data = (await response.json()) as BookmarkResponse;
      setBookmarked(data.isBookmarked);
    } catch {
      setBookmarked(prevBookmarked);
      const fallback: ApiError = {
        error: "Could not update your bookmark right now.",
        code: "server_error",
      };
      if (onError) {
        onError(fallback);
      } else {
        setLocalError(fallback);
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
        aria-pressed={bookmarked}
        aria-label={bookmarked ? "Remove bookmark" : "Save bookmark"}
        className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1 font-mono text-xs transition-editorial active:scale-95 ${
          bookmarked
            ? "border-accent bg-accent/12 font-medium text-accent"
            : "border-hairline text-ink-muted hover:border-ink/30 hover:text-ink"
        }`}
      >
        <Bookmark
          aria-hidden="true"
          className={`h-3.5 w-3.5 transition-transform duration-150 ease-[var(--ease-editorial)] ${
            bookmarked ? "scale-110 fill-current" : "scale-100"
          }`}
        />
        <span>{bookmarked ? "Saved" : "Save"}</span>
      </button>
      {!onError && localError ? (
        <RateLimitBanner error={localError} className="mt-2 animate-lore-fade" />
      ) : null}
    </div>
  );
}
