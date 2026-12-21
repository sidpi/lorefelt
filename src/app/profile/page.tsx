import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  getAccountSettings,
  getDb,
  getProfileStats,
  listAuthorDialoguesPaged,
  listAuthorReflections,
  listBookmarkedDialoguesPaged,
} from "@/lib/api";
import { resolveServerActor, resolveSpoilerDefault, type ServerActor } from "@/lib/session";
import { DialogueRow } from "@/components/DialogueRow";
import { PendingSubmitButton } from "@/components/PendingSubmitButton";
import { ProfileSettingsForm } from "@/components/ProfileSettingsForm";
import { ProfileTabs } from "@/components/ProfileTabs";
import { RelativeDate } from "@/components/RelativeDate";
import {
  RouteTransitionProvider,
  TransitionLink,
  TransitionStreamShell,
} from "@/components/RouteTransitionContext";
import { formatCurlyQuote } from "@/components/api-client";
import { refreshDiscordProfileAction, signOutAction } from "@/app/login/actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Profile",
  description: "Your shared lines, reflections, saved bookmarks, and settings on Lorefelt.",
  robots: { index: false, follow: false },
};

const PAGE_SIZE = 20;

type ProfileTab = "posts" | "saved" | "reflections" | "settings";

interface ProfilePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function normalizeTab(rawTab: string | undefined, isDiscord: boolean): ProfileTab {
  if (rawTab === "reflections") return "reflections";
  if (isDiscord && rawTab === "saved") return "saved";
  if (isDiscord && rawTab === "settings") return "settings";
  return "posts";
}

function normalizePage(rawPage: string | undefined): number {
  const parsed = rawPage ? Number.parseInt(rawPage, 10) : 1;
  return Number.isFinite(parsed) && parsed > 1 ? parsed : 1;
}

function tabHref(tab: ProfileTab, page = 1): string {
  const params = new URLSearchParams({ tab });
  if (page > 1) params.set("page", String(page));
  return `/profile?${params.toString()}`;
}

async function ProfileContent({
  actor,
  searchParams,
}: {
  actor: ServerActor;
  searchParams: ProfilePageProps["searchParams"];
}) {
  const [spoilers, resolved] = await Promise.all([
    resolveSpoilerDefault(),
    searchParams,
  ]);

  const isDiscord = actor.tier === "discord";
  const activeTab = normalizeTab(firstParam(resolved.tab), isDiscord);
  const page = normalizePage(firstParam(resolved.page));
  const offset = (page - 1) * PAGE_SIZE;

  const db = await getDb();
  const stats = await getProfileStats(db, actor);

  const [dialoguesPage, reflectionsPage, settings] = await Promise.all([
    activeTab === "posts"
      ? listAuthorDialoguesPaged(db, actor, PAGE_SIZE, offset)
      : activeTab === "saved"
        ? listBookmarkedDialoguesPaged(db, actor, PAGE_SIZE, offset)
        : Promise.resolve(null),
    activeTab === "reflections"
      ? listAuthorReflections(db, actor, PAGE_SIZE, offset)
      : Promise.resolve(null),
    activeTab === "settings" && isDiscord
      ? getAccountSettings(db, actor.id)
      : Promise.resolve(null),
  ]);

  const initial = (actor.handle.trim().slice(0, 1) || "?").toUpperCase();
  const defaultRevealSpoilers = spoilers === "show";

  const tabs: { id: ProfileTab; label: string }[] = isDiscord
    ? [
        { id: "posts", label: "Shared lines" },
        { id: "saved", label: "Saved" },
        { id: "reflections", label: "Reflections" },
        { id: "settings", label: "Settings" },
      ]
    : [
        { id: "posts", label: "Shared lines" },
        { id: "reflections", label: "Reflections" },
      ];

  return (
    <RouteTransitionProvider>
      <div className="mx-auto max-w-[820px] space-y-8 py-2">
        <header className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          {isDiscord && actor.avatarUrl ? (
            <img
              src={actor.avatarUrl}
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

          <div className="min-w-0 space-y-1">
            <h1 className="truncate font-serif text-3xl tracking-[-0.5px] text-ink sm:text-[34px] sm:leading-[40px]">
              {actor.handle}
            </h1>
            <p className="text-sm text-ink-muted">
              {isDiscord ? (
                <>
                  {actor.username ? (
                    <>
                      <Link
                        href={`/u/${encodeURIComponent(actor.username)}`}
                        className="text-ink-body transition-editorial hover:text-ink hover:underline"
                      >
                        @{actor.username}
                      </Link>
                      {" · "}
                    </>
                  ) : null}
                  Verified Discord member
                </>
              ) : actor.expiresAt ? (
                <>
                  Guest pass · expires <RelativeDate iso={actor.expiresAt} /> —{" "}
                  <Link href="/login" className="text-ink-body transition-editorial hover:text-ink hover:underline">
                    connect Discord
                  </Link>{" "}
                  to keep your lines
                </>
              ) : (
                "Guest pass — connect Discord to keep your lines"
              )}
            </p>
            <p className="text-xs text-ink-body">
              <span className="font-mono tabular">{stats.submittedCount}</span>{" "}
              {stats.submittedCount === 1 ? "line" : "lines"} shared
              <span aria-hidden="true"> · </span>
              <span className="font-mono tabular">{stats.reflectionCount}</span>{" "}
              {stats.reflectionCount === 1 ? "reflection" : "reflections"}
              {isDiscord ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular">{stats.savedCount}</span> saved
                </>
              ) : null}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Link
            href="/submit"
            className="inline-flex h-9 items-center whitespace-nowrap rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink transition-editorial hover:opacity-90 active:scale-[0.97]"
          >
            Post a line
          </Link>
          <form action={signOutAction}>
            <PendingSubmitButton
              type="submit"
              pendingText="Signing out…"
              className="inline-flex h-9 items-center whitespace-nowrap rounded-md border border-hairline px-3.5 text-sm font-medium text-ink-body hover:bg-surface hover:text-ink"
            >
              Sign out
            </PendingSubmitButton>
          </form>
        </div>
      </header>

      <div className="hairline-b flex flex-wrap items-end justify-between gap-4">
        <ProfileTabs
          tabs={tabs.map((tab) => ({ ...tab, href: tabHref(tab.id) }))}
          activeTab={activeTab}
        />

        {!isDiscord ? (
          <Link
            href="/login"
            className="pb-3 text-xs text-ink-muted transition-editorial hover:text-ink"
          >
            Connect Discord to save bookmarks
          </Link>
        ) : null}
      </div>

      <TransitionStreamShell transitionKey={`${activeTab}:${page}`}>

      {activeTab === "settings" && isDiscord ? (
        <section aria-label="Account settings">
          {settings ? (
            <ProfileSettingsForm
              settings={settings}
              refreshAction={refreshDiscordProfileAction}
            />
          ) : (
            <div className="hairline-b py-12">
              <p className="font-serif text-xl text-ink">Settings unavailable</p>
              <p className="mt-2 text-sm text-ink-muted">
                We could not load your account settings right now.
              </p>
            </div>
          )}
        </section>
      ) : null}

      {activeTab === "reflections" && reflectionsPage ? (
        <section aria-label="Reflections">
          {reflectionsPage.items.length === 0 ? (
            <div className="hairline-b py-12">
              <p className="font-serif text-xl text-ink">No reflections yet.</p>
              <p className="mt-2 max-w-[52ch] text-sm text-ink-muted">
                Open any line in the archive and write why it stayed with you.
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
            <div className="divide-y divide-hairline">
              {reflectionsPage.items.map((item) => (
                <article key={item.id} className="space-y-2.5 py-6 first:pt-2">
                  <p className="quote-measure text-[15px] leading-relaxed text-ink">
                    {item.body}
                  </p>
                  <p className="quote-measure font-serif text-sm text-ink-muted">
                    <Link
                      href={`/quotes/${item.dialogueId}`}
                      className="hover:text-ink hover:underline"
                    >
                      {formatCurlyQuote(item.quoteText)}
                    </Link>
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                    {item.characterName ? <span>{item.characterName} ·</span> : null}
                    <Link href={`/games/${item.gameSlug}`} className="hover:text-ink">
                      {item.gameName}
                    </Link>
                    {item.isOriginalPoster ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Original poster</span>
                      </>
                    ) : null}
                    {item.createdAt ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <RelativeDate iso={item.createdAt} />
                      </>
                    ) : null}
                    <span aria-hidden="true">·</span>
                    <Link
                      href={`/quotes/${item.dialogueId}`}
                      className="text-ink-body hover:text-ink hover:underline"
                    >
                      View quote
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}

          {reflectionsPage.hasMore || page > 1 ? (
            <div className="flex flex-wrap items-center gap-3 pt-6">
              {page > 1 ? (
                <TransitionLink
                  href={tabHref("reflections", page - 1)}
                  className="inline-flex rounded-md border border-hairline px-4 py-2 text-sm font-medium text-ink-body transition-editorial hover:bg-surface hover:text-ink active:scale-[0.97]"
                >
                  Previous
                </TransitionLink>
              ) : null}
              {reflectionsPage.hasMore ? (
                <TransitionLink
                  href={tabHref("reflections", page + 1)}
                  className="inline-flex rounded-md border border-hairline px-4 py-2 text-sm font-medium text-ink-body transition-editorial hover:bg-surface hover:text-ink active:scale-[0.97]"
                >
                  Load more
                </TransitionLink>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {(activeTab === "posts" || activeTab === "saved") && dialoguesPage ? (
        <section aria-label={activeTab === "saved" ? "Saved lines" : "Shared lines"}>
          {dialoguesPage.items.length === 0 ? (
            <div className="hairline-b py-12">
              <p className="font-serif text-xl text-ink">
                {activeTab === "saved" ? "No saved lines yet." : "No shared lines yet."}
              </p>
              <p className="mt-2 max-w-[52ch] text-sm text-ink-muted">
                {activeTab === "saved"
                  ? "Save quotes from the feed to revisit them here anytime."
                  : "Share a memorable video game line and write why it stayed with you."}
              </p>
              <div className="mt-5">
                <Link
                  href={activeTab === "saved" ? "/" : "/submit"}
                  className="inline-flex rounded-md border border-hairline px-4 py-2 text-xs font-medium text-ink-body transition-editorial hover:bg-surface hover:text-ink active:scale-[0.97]"
                >
                  {activeTab === "saved" ? "Browse feed" : "Post a line"}
                </Link>
              </div>
            </div>
          ) : (
            <div>
              {dialoguesPage.items.map((dialogue) => (
                <DialogueRow
                  key={dialogue.id}
                  dialogue={dialogue}
                  defaultRevealSpoilers={defaultRevealSpoilers}
                />
              ))}
            </div>
          )}

          {dialoguesPage.hasMore || page > 1 ? (
            <div className="flex flex-wrap items-center gap-3 pt-6">
              {page > 1 ? (
                <TransitionLink
                  href={tabHref(activeTab, page - 1)}
                  className="inline-flex rounded-md border border-hairline px-4 py-2 text-sm font-medium text-ink-body transition-editorial hover:bg-surface hover:text-ink active:scale-[0.97]"
                >
                  Previous
                </TransitionLink>
              ) : null}
              {dialoguesPage.hasMore ? (
                <TransitionLink
                  href={tabHref(activeTab, page + 1)}
                  className="inline-flex rounded-md border border-hairline px-4 py-2 text-sm font-medium text-ink-body transition-editorial hover:bg-surface hover:text-ink active:scale-[0.97]"
                >
                  Load more
                </TransitionLink>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
      </TransitionStreamShell>
      </div>
    </RouteTransitionProvider>
  );
}

export default async function ProfilePage(props: ProfilePageProps) {
  const actor = await resolveServerActor();

  if (!actor) {
    redirect("/login");
  }

  return (
    <Suspense fallback={<div className="mx-auto max-w-[820px] py-12" aria-hidden="true" />}>
      <ProfileContent actor={actor} searchParams={props.searchParams} />
    </Suspense>
  );
}
