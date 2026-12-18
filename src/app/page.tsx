import { Suspense } from "react";
import Link from "next/link";
import {
  API_ROUTES,
  type DialogueListResponse,
  type FeedSort,
  type GameSummary,
  type Genre,
  type Tag,
} from "@/lib/types";
import { resolveSpoilerDefault } from "@/lib/session";
import { fetchServerApi } from "@/components/server-api";
import { DialogueRow } from "@/components/DialogueRow";
import { FeedFilters } from "@/components/FeedFilters";
import { HeroSpotlight } from "@/components/HeroSpotlight";
import { RateLimitBanner } from "@/components/RateLimitBanner";
import {
  RouteTransitionProvider,
  TransitionLink,
  TransitionStreamShell,
} from "@/components/RouteTransitionContext";

export const dynamic = "force-dynamic";

interface HomePageProps {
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

async function FeedContent({ searchParams }: HomePageProps) {
  const resolved = await searchParams;
  const game = firstParam(resolved.game);
  const genre = firstParam(resolved.genre);
  const tag = firstParam(resolved.tag);
  const cursor = firstParam(resolved.cursor);
  const sort = normalizeSort(firstParam(resolved.sort));
  const spoilers = await resolveSpoilerDefault(firstParam(resolved.spoilers));

  const query = new URLSearchParams();
  if (game) query.set("game", game);
  if (genre) query.set("genre", genre);
  if (tag) query.set("tag", tag);
  if (sort !== "top") query.set("sort", sort);
  if (spoilers !== "hide") query.set("spoilers", spoilers);
  if (cursor) query.set("cursor", cursor);

  const feedPath = query.toString() ? `${API_ROUTES.feed}?${query.toString()}` : API_ROUTES.feed;

  const [feedResult, gamesResult, tagsResult] = await Promise.all([
    fetchServerApi<DialogueListResponse>(feedPath),
    fetchServerApi<{ items: GameSummary[] }>(API_ROUTES.games),
    fetchServerApi<{ items: (Tag & { quoteCount?: number })[] }>(API_ROUTES.tags),
  ]);

  const items = feedResult.data?.items ?? [];
  const nextCursor = feedResult.data?.nextCursor ?? null;

  const hasActiveFilter = Boolean(game || genre || tag || cursor || sort !== "top");
  const spotlight =
    !hasActiveFilter && items.length > 0 && !items[0].isSpoiler ? items[0] : null;
  const streamItems = spotlight ? items.slice(1) : items;

  // Derive fallback sidebar lists from feed items if index endpoints are unavailable.
  const sidebarGames: GameSummary[] =
    gamesResult.data?.items?.slice(0, 5) ??
    Array.from(
      new Map(items.map((item) => [item.game.slug, item.game])).values()
    ).slice(0, 5);

  const sidebarTags: Tag[] =
    tagsResult.data?.items?.slice(0, 12) ??
    Array.from(
      new Map(items.flatMap((item) => item.tags).map((t) => [t.slug, t])).values()
    ).slice(0, 12);

  const availableGenres: Genre[] = [];

  const nextCursorQuery = new URLSearchParams(query.toString());
  if (nextCursor) {
    nextCursorQuery.set("cursor", nextCursor);
  }

  return (
    <RouteTransitionProvider>
      <div className="space-y-9">
        {spotlight ? <HeroSpotlight dialogue={spotlight} /> : null}

        <FeedFilters
          genres={availableGenres}
          tags={sidebarTags}
          activeSort={sort}
          activeGenre={genre}
          activeTag={tag}
          activeGame={game}
          spoilers={spoilers}
        />

        {feedResult.error ? <RateLimitBanner error={feedResult.error} className="animate-lore-enter" /> : null}

        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-20">
          <section aria-label="Dialogue stream">
            <TransitionStreamShell transitionKey={feedPath}>
              {streamItems.length === 0 ? (
                <div className="hairline-b py-12">
                  <p className="font-serif text-xl text-ink">No lines found yet.</p>
                  <p className="mt-2 max-w-[52ch] text-sm text-ink-muted">
                    {feedResult.error
                      ? "The dialogue stream will appear here once the data service responds."
                      : "Try clearing your filters, or be the first to share a line that stayed with you."}
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    {hasActiveFilter ? (
                      <TransitionLink
                        href="/"
                        className="rounded-md border border-hairline px-3.5 py-2 text-xs font-medium text-ink-body transition-editorial hover:text-ink active:scale-[0.98]"
                      >
                        Clear filters
                      </TransitionLink>
                    ) : null}
                    <Link
                      href="/submit"
                      className="rounded-md bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition-editorial hover:opacity-90 active:scale-[0.97]"
                    >
                      Post a line
                    </Link>
                  </div>
                </div>
              ) : (
                <div>
                  {streamItems.map((dialogue) => (
                    <DialogueRow
                      key={dialogue.id}
                      dialogue={dialogue}
                      defaultRevealSpoilers={spoilers === "show"}
                    />
                  ))}
                </div>
              )}

              {nextCursor ? (
                <div className="pt-6">
                  <TransitionLink
                    href={`/?${nextCursorQuery.toString()}`}
                    className="inline-flex rounded-md border border-hairline px-4 py-2 text-sm font-medium text-ink-body transition-editorial hover:text-ink active:scale-[0.98]"
                  >
                    Load more lines
                  </TransitionLink>
                </div>
              ) : null}
            </TransitionStreamShell>
          </section>

          <aside aria-label="Discovery index" className="space-y-7">
            <section className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 className="text-[15px] font-medium text-ink">Most quoted games</h2>
                <Link
                  href="/games"
                  className="text-xs text-ink-muted transition-editorial hover:text-ink"
                >
                  All games
                </Link>
              </div>
              {sidebarGames.length === 0 ? (
                <p className="text-xs text-ink-muted">No games indexed yet.</p>
              ) : (
                <ul className="space-y-2 text-[13px]">
                  {sidebarGames.map((g) => (
                    <li key={g.slug} className="flex items-baseline justify-between gap-3">
                      <Link
                        href={`/games/${g.slug}`}
                        className="truncate text-ink-body transition-editorial hover:text-ink"
                      >
                        {g.name}
                      </Link>
                      <span className="font-mono text-xs text-ink-muted tabular">
                        {g.quoteCount}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="hairline-t" />

            <section className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 className="text-[15px] font-medium text-ink">Moods &amp; moments</h2>
                <Link
                  href="/tags"
                  className="text-xs text-ink-muted transition-editorial hover:text-ink"
                >
                  All tags
                </Link>
              </div>
              {sidebarTags.length === 0 ? (
                <p className="text-xs text-ink-muted">Tags will appear as lines are posted.</p>
              ) : (
                <p className="text-[13px] leading-relaxed text-ink-muted">
                  {sidebarTags.map((t, index) => (
                    <span key={t.slug}>
                      {index > 0 ? " · " : ""}
                      <TransitionLink
                        href={`/?tag=${encodeURIComponent(t.slug)}`}
                        className="transition-editorial hover:text-ink"
                      >
                        {t.name}
                      </TransitionLink>
                    </span>
                  ))}
                </p>
              )}
            </section>

            <div className="hairline-t" />

            <section className="space-y-2">
              <h2 className="text-[15px] font-medium text-ink">About contributors</h2>
              <p className="text-[13px] leading-relaxed text-ink-muted">
                Anyone can share a line as a guest. Signing in with Discord lets you bookmark
                quotes, verify authorship, and surface higher in Top.
              </p>
            </section>
          </aside>
        </div>
      </div>
    </RouteTransitionProvider>
  );
}

export default function HomePage(props: HomePageProps) {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-sm text-ink-muted">Loading dialogue stream…</div>
      }
    >
      <FeedContent searchParams={props.searchParams} />
    </Suspense>
  );
}
