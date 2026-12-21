import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  API_ROUTES,
  type DialogueListResponse,
  type FeedSort,
  type GameDetail,
} from "@/lib/types";
import { resolveSpoilerDefault } from "@/lib/session";
import { fetchServerApi } from "@/components/server-api";
import { igdbCoverUrl } from "@/components/api-client";
import { DialogueRow } from "@/components/DialogueRow";
import { FeedFilters } from "@/components/FeedFilters";
import { GameCover } from "@/components/GameCover";
import { RateLimitBanner } from "@/components/RateLimitBanner";
import {
  RouteTransitionProvider,
  TransitionStreamShell,
} from "@/components/RouteTransitionContext";

export const dynamic = "force-dynamic";

interface GameDetailPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function normalizeSort(value: string | undefined): FeedSort {
  if (value === "trending" || value === "recent" || value === "discord") return value;
  return "top";
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const canonical = `/games/${encodeURIComponent(slug)}`;
  const { data: game } = await fetchServerApi<GameDetail>(API_ROUTES.game(slug));

  if (!game) {
    return {
      title: slug.replace(/-/g, " "),
      alternates: { canonical },
    };
  }

  const description = `Memorable video game quotes and reflections from ${game.name}${
    game.releaseYear ? ` (${game.releaseYear})` : ""
  } on Lorefelt.`;
  const coverUrl = igdbCoverUrl(game.coverImageId);
  const gameCanonical = `/games/${encodeURIComponent(game.slug)}`;

  return {
    title: game.name,
    description,
    alternates: { canonical: gameCanonical },
    openGraph: {
      title: game.name,
      description,
      type: "website",
      url: gameCanonical,
      ...(coverUrl ? { images: [{ url: coverUrl, alt: `${game.name} cover art` }] } : {}),
    },
    twitter: {
      card: coverUrl ? "summary_large_image" : "summary",
      title: game.name,
      description,
      ...(coverUrl ? { images: [coverUrl] } : {}),
    },
  };
}

async function GameDetailContent({ params, searchParams }: GameDetailPageProps) {
  const { slug } = await params;
  const resolvedSearch = await searchParams;
  const sort = normalizeSort(firstParam(resolvedSearch.sort));
  const tag = firstParam(resolvedSearch.tag);
  const genre = firstParam(resolvedSearch.genre);
  const spoilers = await resolveSpoilerDefault(firstParam(resolvedSearch.spoilers));

  const feedQuery = new URLSearchParams({ game: slug });
  if (sort !== "top") feedQuery.set("sort", sort);
  if (tag) feedQuery.set("tag", tag);
  if (genre) feedQuery.set("genre", genre);
  if (spoilers !== "hide") feedQuery.set("spoilers", spoilers);

  const feedPath = `${API_ROUTES.feed}?${feedQuery.toString()}`;

  const [gameResult, feedResult] = await Promise.all([
    fetchServerApi<GameDetail>(API_ROUTES.game(slug)),
    fetchServerApi<DialogueListResponse>(feedPath),
  ]);

  const game = gameResult.data;
  const items = feedResult.data?.items ?? [];

  if (!game) {
    return (
      <div className="space-y-6 py-8">
        <p className="text-xs text-ink-muted">
          <Link href="/games" className="transition-editorial hover:text-ink">
            Games
          </Link>{" "}
          / {slug}
        </p>
        <h1 className="font-serif text-3xl text-ink">Game not available</h1>
        <RateLimitBanner error={gameResult.error} />
        <p className="max-w-[52ch] text-sm text-ink-muted">
          We could not load details for this title right now. You can browse all indexed games
          or share a new line.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/games"
            className="rounded-md border border-hairline px-4 py-2 text-xs font-medium text-ink-body transition-editorial hover:text-ink active:scale-[0.98]"
          >
            Back to games
          </Link>
          <Link
            href="/submit"
            className="rounded-md bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition-editorial hover:opacity-90 active:scale-[0.97]"
          >
            Post a line
          </Link>
        </div>
      </div>
    );
  }

  const genreNames = game.genres.map((g) => g.name).join(", ");
  const tagsFromItems = Array.from(
    new Map(items.flatMap((item) => item.tags).map((t) => [t.slug, t])).values()
  );

  return (
    <RouteTransitionProvider>
      <div className="space-y-8">
        <section className="flex flex-col items-start gap-7 hairline-b pb-8 sm:flex-row sm:items-center sm:gap-12">
          <GameCover
            coverImageId={game.coverImageId}
            gameName={game.name}
            width={180}
            height={240}
          />

          <div className="min-w-0 flex-1 space-y-3.5">
            <p className="text-[13px] text-ink-muted">
              <Link href="/games" className="transition-editorial hover:text-ink">
                Games
              </Link>{" "}
              / {game.name}
            </p>

            <h1 className="font-serif text-3xl font-bold tracking-tight text-ink sm:text-[42px] sm:leading-[1.15]">
              {game.name}
            </h1>

            <p className="text-sm font-medium text-ink-muted">
              {game.releaseYear ?? "Year unknown"}
              {genreNames ? ` · ${genreNames}` : ""} ·{" "}
              <span className="font-mono tabular">
                {game.quoteCount} {game.quoteCount === 1 ? "saved line" : "saved lines"}
              </span>
            </p>

            <div className="pt-1">
              <Link
                href={`/submit?game=${encodeURIComponent(game.slug)}`}
                className="inline-flex rounded-md bg-accent px-4 py-2 text-[13px] font-semibold text-accent-ink transition-editorial hover:opacity-90 active:scale-[0.97]"
              >
                Add a line from {game.name}
              </Link>
            </div>
          </div>
        </section>

        <FeedFilters
          genres={game.genres}
          tags={tagsFromItems}
          activeSort={sort}
          activeGenre={genre}
          activeTag={tag}
          spoilers={spoilers}
          hideGameFilter
        />

        {feedResult.error ? (
          <RateLimitBanner error={feedResult.error} className="animate-lore-enter" />
        ) : null}

        <section aria-label={`Lines from ${game.name}`} className="max-w-[780px]">
          <TransitionStreamShell transitionKey={feedPath}>
            {items.length === 0 ? (
              <div className="py-8">
                <p className="font-serif text-xl text-ink">No saved lines match these filters.</p>
                <p className="mt-2 text-sm text-ink-muted">
                  Be the first to share a memorable line from {game.name}.
                </p>
              </div>
            ) : (
              <div>
                {items.map((dialogue) => (
                  <DialogueRow
                    key={dialogue.id}
                    dialogue={dialogue}
                    showCover={false}
                    defaultRevealSpoilers={spoilers === "show"}
                  />
                ))}
              </div>
            )}
          </TransitionStreamShell>
        </section>
      </div>
    </RouteTransitionProvider>
  );
}

export default function GameDetailPage(props: GameDetailPageProps) {
  return (
    <Suspense fallback={<div className="py-12 text-sm text-ink-muted">Loading game…</div>}>
      <GameDetailContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
