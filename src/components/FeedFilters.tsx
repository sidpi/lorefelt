"use client";

import { useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useRouteTransition } from "@/components/RouteTransitionContext";
import { SlidingUnderline } from "@/components/SlidingUnderline";
import { API_ROUTES, type FeedSort, type Genre, type Tag } from "@/lib/types";

interface FeedFiltersProps {
  genres: Genre[];
  tags: Tag[];
  activeSort: FeedSort;
  activeGenre?: string;
  activeTag?: string;
  activeGame?: string;
  spoilers: "hide" | "show";
  hideGameFilter?: boolean;
}

const SORT_TABS: { value: FeedSort; label: string }[] = [
  { value: "top", label: "Top" },
  { value: "trending", label: "Trending" },
  { value: "recent", label: "Recent" },
  { value: "discord", label: "Verified authors" },
];

function normalizeSortParam(value: string | null): FeedSort {
  if (value === "trending" || value === "recent" || value === "discord") return value;
  return "top";
}

export function FeedFilters({
  genres,
  tags,
  activeSort,
  activeGenre,
  activeTag,
  activeGame,
  spoilers,
  hideGameFilter = false,
}: FeedFiltersProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { navigate } = useRouteTransition();
  const tabListRef = useRef<HTMLDivElement>(null);

  const paramSort = normalizeSortParam(searchParams.get("sort"));
  const paramGenre = searchParams.get("genre") ?? "";
  const paramTag = searchParams.get("tag") ?? "";
  const paramGame = searchParams.get("game") ?? "";
  const paramSpoilers = searchParams.get("spoilers");
  const syncedSpoilers: "hide" | "show" =
    paramSpoilers === "show" || paramSpoilers === "hide" ? paramSpoilers : spoilers;

  const syncedKey = `${paramSort}|${paramGenre}|${paramTag}|${paramGame}|${syncedSpoilers}`;

  const [prevSyncedKey, setPrevSyncedKey] = useState(syncedKey);
  const [optimisticSort, setOptimisticSort] = useState<FeedSort>(activeSort);
  const [optimisticGenre, setOptimisticGenre] = useState<string>(activeGenre ?? "");
  const [optimisticTag, setOptimisticTag] = useState<string>(activeTag ?? "");
  const [optimisticGame, setOptimisticGame] = useState<string>(activeGame ?? "");
  const [optimisticSpoilers, setOptimisticSpoilers] = useState<"hide" | "show">(spoilers);

  // Sync optimistic state immediately whenever URL searchParams or server props change (including Back/Forward).
  if (prevSyncedKey !== syncedKey) {
    setPrevSyncedKey(syncedKey);
    setOptimisticSort(paramSort);
    setOptimisticGenre(paramGenre);
    setOptimisticTag(paramTag);
    setOptimisticGame(paramGame);
    setOptimisticSpoilers(syncedSpoilers);
  }

  function updateParam(key: string, value: string | null) {
    if (key === "sort") {
      setOptimisticSort(normalizeSortParam(value));
    } else if (key === "genre") {
      setOptimisticGenre(value ?? "");
    } else if (key === "tag") {
      setOptimisticTag(value ?? "");
    } else if (key === "game") {
      setOptimisticGame(value ?? "");
    } else if (key === "spoilers" && (value === "hide" || value === "show")) {
      setOptimisticSpoilers(value);
    }

    const next = new URLSearchParams(searchParams.toString());
    if (!value) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    next.delete("cursor");
    const qs = next.toString();
    navigate(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  return (
    <div className="flex flex-wrap items-end justify-between gap-4 hairline-b">
      <div
        ref={tabListRef}
        className="relative flex flex-wrap items-center gap-6"
        role="tablist"
        aria-label="Sort lines"
      >
        {SORT_TABS.map((tab) => {
          const isActive = optimisticSort === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              data-tab-key={tab.value}
              aria-selected={isActive}
              onClick={() => updateParam("sort", tab.value === "top" ? null : tab.value)}
              className={`relative pb-3 text-sm font-medium transition-editorial active:scale-[0.98] ${
                isActive ? "text-ink" : "text-ink-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
        <SlidingUnderline containerRef={tabListRef} activeKey={optimisticSort} />
      </div>

      <div className="flex flex-wrap items-center gap-4 pb-2.5 text-[13px]">
        {!hideGameFilter && optimisticGame ? (
          <button
            type="button"
            onClick={() => updateParam("game", null)}
            className="rounded-md border border-hairline px-2.5 py-1 text-ink-body transition-editorial hover:text-ink active:scale-[0.98]"
          >
            Game: {optimisticGame} ×
          </button>
        ) : null}

        <label className="inline-flex items-center gap-1.5 text-ink-body">
          <span className="text-ink-muted">Genre:</span>
          <select
            aria-label="Filter by genre"
            value={optimisticGenre}
            onChange={(e) => updateParam("genre", e.target.value || null)}
            className="rounded border border-hairline bg-surface px-2 py-1 text-ink transition-editorial focus:border-accent active:scale-[0.98]"
          >
            <option value="">All genres</option>
            {genres.map((genre) => (
              <option key={genre.slug} value={genre.slug}>
                {genre.name}
              </option>
            ))}
          </select>
        </label>

        <label className="inline-flex items-center gap-1.5 text-ink-body">
          <span className="text-ink-muted">Tag:</span>
          <select
            aria-label="Filter by mood or tag"
            value={optimisticTag}
            onChange={(e) => updateParam("tag", e.target.value || null)}
            className="rounded border border-hairline bg-surface px-2 py-1 text-ink transition-editorial focus:border-accent active:scale-[0.98]"
          >
            <option value="">Any mood</option>
            {tags.map((tag) => (
              <option key={tag.slug} value={tag.slug}>
                {tag.name}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          aria-pressed={optimisticSpoilers === "show"}
          onClick={async () => {
            const next = optimisticSpoilers === "hide" ? "show" : "hide";
            updateParam("spoilers", next);
            try {
              await fetch(API_ROUTES.spoilerPreference, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ spoilers: next }),
              });
            } catch {
              // Keep optimistic URL filter even if cookie persistence fails.
            }
          }}
          className={`font-medium transition-editorial active:scale-[0.98] ${
            optimisticSpoilers === "hide" ? "text-accent" : "text-ink-body hover:text-ink"
          }`}
        >
          {optimisticSpoilers === "hide"
            ? "Hide late-game spoilers ✓"
            : "Showing late-game spoilers"}
        </button>
      </div>
    </div>
  );
}
