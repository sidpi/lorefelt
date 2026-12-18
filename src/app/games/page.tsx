import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { API_ROUTES, type GameSummary } from "@/lib/types";
import { fetchServerApi } from "@/components/server-api";
import { GameCover } from "@/components/GameCover";
import { RateLimitBanner } from "@/components/RateLimitBanner";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Games",
  description: "Browse games with saved dialogue lines on Lorefelt.",
};

interface GamesIndexResponse {
  items: GameSummary[];
}

async function GamesIndexContent() {
  const result = await fetchServerApi<GamesIndexResponse>(API_ROUTES.games);
  const games = result.data?.items ?? [];

  return (
    <div className="space-y-8">
      <header className="space-y-2 hairline-b pb-6">
        <h1 className="font-serif text-3xl tracking-tight text-ink">Games</h1>
        <p className="max-w-[62ch] text-sm text-ink-muted">
          Titles in the Lorefelt archive, ordered by saved lines.
        </p>
      </header>

      {result.error ? <RateLimitBanner error={result.error} /> : null}

      {games.length === 0 ? (
        <div className="py-8">
          <p className="font-serif text-xl text-ink">No games listed yet.</p>
          <p className="mt-2 max-w-[52ch] text-sm text-ink-muted">
            {result.error
              ? "Game entries will appear here once the catalog service is available."
              : "Post a line from your favorite game to add it to the archive."}
          </p>
          <div className="mt-5">
            <Link
              href="/submit"
              className="inline-flex rounded-md bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition-editorial hover:opacity-90 active:scale-[0.97]"
            >
              Post a line
            </Link>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-hairline">
          {games.map((game) => (
            <li key={game.id}>
              <Link
                href={`/games/${game.slug}`}
                className="group flex items-center justify-between gap-4 py-4 transition-editorial duration-150 hover:bg-surface/60 active:bg-surface-raised"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <GameCover
                    coverImageId={game.coverImageId}
                    gameName={game.name}
                    width={48}
                    height={64}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-serif text-lg text-ink transition-editorial group-hover:text-ink-body">
                      {game.name}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {game.releaseYear ?? "Year unknown"}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-mono text-xs text-ink-muted tabular transition-editorial group-hover:text-ink-body">
                  {game.quoteCount} {game.quoteCount === 1 ? "line" : "lines"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function GamesPage() {
  return (
    <Suspense fallback={<div className="py-12 text-sm text-ink-muted">Loading games…</div>}>
      <GamesIndexContent />
    </Suspense>
  );
}
