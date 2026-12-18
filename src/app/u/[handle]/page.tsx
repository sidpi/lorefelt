import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getDb, getPublicProfileByHandle } from "@/lib/api";
import { resolveServerActor, resolveSpoilerDefault } from "@/lib/session";
import { DialogueRow } from "@/components/DialogueRow";
import {
  RouteTransitionProvider,
  TransitionLink,
  TransitionStreamShell,
} from "@/components/RouteTransitionContext";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

interface PublicProfilePageProps {
  params: Promise<{ handle: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function decodeHandle(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function normalizePage(rawPage: string | undefined): number {
  const parsed = rawPage ? Number.parseInt(rawPage, 10) : 1;
  return Number.isFinite(parsed) && parsed > 1 ? parsed : 1;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const { handle } = await params;
  const decoded = decodeHandle(handle);
  return {
    title: `@${decoded}`,
    description: `Lines shared by @${decoded} on Lorefelt.`,
  };
}

async function PublicProfileContent({ params, searchParams }: PublicProfilePageProps) {
  const { handle: rawHandle } = await params;
  const handle = decodeHandle(rawHandle);
  const resolvedSearch = await searchParams;
  const page = normalizePage(firstParam(resolvedSearch.page));
  const offset = (page - 1) * PAGE_SIZE;

  const [viewer, spoilers, db] = await Promise.all([
    resolveServerActor(),
    resolveSpoilerDefault(),
    getDb(),
  ]);

  const profile = await getPublicProfileByHandle(db, handle, viewer, PAGE_SIZE, offset);

  if (!profile) {
    return (
      <div className="mx-auto max-w-[820px] space-y-6 py-10">
        <p className="font-mono text-xs text-ink-muted">404</p>
        <h1 className="font-serif text-3xl tracking-[-0.5px] text-ink">
          Contributor not found
        </h1>
        <p className="max-w-[52ch] text-sm leading-relaxed text-ink-muted">
          No verified contributor archive exists for @{handle}.
        </p>
        <div>
          <Link
            href="/"
            className="inline-flex rounded-md border border-hairline px-4 py-2 text-xs font-medium text-ink-body transition-editorial hover:bg-surface hover:text-ink active:scale-[0.97]"
          >
            Back to feed
          </Link>
        </div>
      </div>
    );
  }

  const { user, stats, items, hasMore } = profile;
  const initial = (user.displayName.trim().slice(0, 1) || "?").toUpperCase();
  const baseHref = `/u/${encodeURIComponent(user.username)}`;

  return (
    <RouteTransitionProvider>
      <div className="mx-auto max-w-[820px] space-y-8 py-2">
        <header className="hairline-b pb-7">
        <div className="flex min-w-0 items-start gap-4">
          {user.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt=""
              width={56}
              height={56}
              decoding="async"
              className="h-14 w-14 shrink-0 rounded-full border border-hairline bg-surface object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface font-serif text-2xl text-ink"
            >
              {initial}
            </span>
          )}

          <div className="min-w-0 space-y-1.5">
            <h1 className="truncate font-serif text-3xl tracking-[-0.5px] text-ink sm:text-[34px] sm:leading-[40px]">
              {user.displayName}
            </h1>
            <p className="text-sm text-ink-muted">@{user.username} · Verified contributor</p>
            {user.bio ? (
              <p className="max-w-[62ch] text-sm leading-relaxed text-ink-body">{user.bio}</p>
            ) : null}
            <p className="text-xs text-ink-body">
              <span className="font-mono tabular">{stats.submittedCount}</span>{" "}
              {stats.submittedCount === 1 ? "line" : "lines"} shared
              <span aria-hidden="true"> · </span>
              <span className="font-mono tabular">{stats.reflectionCount}</span>{" "}
              {stats.reflectionCount === 1 ? "reflection" : "reflections"}
            </p>
          </div>
        </div>
      </header>

      <TransitionStreamShell transitionKey={String(page)}>
        <section aria-label={`Lines shared by ${user.displayName}`}>
          {items.length === 0 ? (
            <div className="hairline-b py-12">
              <p className="font-serif text-xl text-ink">No shared lines yet.</p>
              <p className="mt-2 max-w-[52ch] text-sm text-ink-muted">
                This contributor has not published any quotes yet.
              </p>
              <div className="mt-5">
                <Link
                  href="/"
                  className="inline-flex rounded-md border border-hairline px-4 py-2 text-xs font-medium text-ink-body transition-editorial hover:bg-surface hover:text-ink active:scale-[0.97]"
                >
                  Browse feed
                </Link>
              </div>
            </div>
          ) : (
            <div>
              {items.map((dialogue) => (
                <DialogueRow
                  key={dialogue.id}
                  dialogue={dialogue}
                  defaultRevealSpoilers={spoilers === "show"}
                />
              ))}
            </div>
          )}

          {hasMore || page > 1 ? (
            <div className="flex flex-wrap items-center gap-3 pt-6">
              {page > 1 ? (
                <TransitionLink
                  href={page - 1 > 1 ? `${baseHref}?page=${page - 1}` : baseHref}
                  className="inline-flex rounded-md border border-hairline px-4 py-2 text-sm font-medium text-ink-body transition-editorial hover:bg-surface hover:text-ink active:scale-[0.97]"
                >
                  Previous
                </TransitionLink>
              ) : null}
              {hasMore ? (
                <TransitionLink
                  href={`${baseHref}?page=${page + 1}`}
                  className="inline-flex rounded-md border border-hairline px-4 py-2 text-sm font-medium text-ink-body transition-editorial hover:bg-surface hover:text-ink active:scale-[0.97]"
                >
                  Load more
                </TransitionLink>
              ) : null}
            </div>
          ) : null}
        </section>
      </TransitionStreamShell>
      </div>
    </RouteTransitionProvider>
  );
}

export default function PublicProfilePage(props: PublicProfilePageProps) {
  return (
    <Suspense fallback={<div className="py-12 text-sm text-ink-muted">Loading contributor…</div>}>
      <PublicProfileContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
