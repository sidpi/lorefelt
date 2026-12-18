"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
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
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function updateParam(key: string, value: string | null) {
    const next = new URLSearchParams(searchParams.toString());
    if (!value) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    next.delete("cursor");
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 hairline-b pb-3">
      <div className="flex flex-wrap items-center gap-6" role="tablist" aria-label="Sort lines">
        {SORT_TABS.map((tab) => {
          const isActive = activeSort === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => updateParam("sort", tab.value === "top" ? null : tab.value)}
              className={`relative pb-2 text-sm transition-colors ${
                isActive ? "font-semibold text-ink" : "text-ink-muted hover:text-ink"
              }`}
            >
              {tab.label}
              {isActive ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-accent"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[13px]">
        {!hideGameFilter && activeGame ? (
          <button
            type="button"
            onClick={() => updateParam("game", null)}
            className="rounded-md border border-hairline px-2.5 py-1 text-ink-body hover:text-ink"
          >
            Game: {activeGame} ×
          </button>
        ) : null}

        <label className="inline-flex items-center gap-1.5 text-ink-body">
          <span className="text-ink-muted">Genre:</span>
          <select
            aria-label="Filter by genre"
            value={activeGenre ?? ""}
            onChange={(e) => updateParam("genre", e.target.value || null)}
            className="rounded border border-hairline bg-surface px-2 py-1 text-ink focus:border-accent"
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
            value={activeTag ?? ""}
            onChange={(e) => updateParam("tag", e.target.value || null)}
            className="rounded border border-hairline bg-surface px-2 py-1 text-ink focus:border-accent"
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
          aria-pressed={spoilers === "show"}
          onClick={() => {
            const next = spoilers === "hide" ? "show" : "hide";
            updateParam("spoilers", next);
            void fetch(API_ROUTES.spoilerPreference, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ spoilers: next }),
            }).catch(() => {});
          }}
          className={`font-medium transition-colors ${
            spoilers === "hide" ? "text-accent" : "text-ink-body hover:text-ink"
          }`}
        >
          {spoilers === "hide" ? "Hide late-game spoilers ✓" : "Showing late-game spoilers"}
        </button>
      </div>
    </div>
  );
}
