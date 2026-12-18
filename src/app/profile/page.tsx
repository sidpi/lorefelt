import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  getDb,
  getProfileStats,
  listAuthorDialogues,
  listBookmarkedDialogues,
} from "@/lib/api";
import { resolveServerActor } from "@/lib/session";
import { DialogueRow } from "@/components/DialogueRow";
import { signOutAction } from "@/app/login/actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Profile",
  description: "Your shared lines and saved bookmarks on Lorefelt.",
};

interface ProfilePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

async function ProfileContent({ searchParams }: ProfilePageProps) {
  const actor = await resolveServerActor();
  if (!actor) {
    redirect("/login");
  }

  const resolved = await searchParams;
  const rawTab = firstParam(resolved.tab);
  const isDiscord = actor.tier === "discord";
  const activeTab = isDiscord && rawTab === "saved" ? "saved" : "posts";

  const db = await getDb();
  const [stats, items] = await Promise.all([
    getProfileStats(db, actor),
    activeTab === "saved"
      ? listBookmarkedDialogues(db, actor)
      : listAuthorDialogues(db, actor),
  ]);

  const initial = (actor.handle.trim().slice(0, 1) || "?").toUpperCase();

  return (
    <div className="mx-auto max-w-[820px] space-y-8 py-2">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4 min-w-0">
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
              {isDiscord
                ? `${actor.username ? `@${actor.username} · ` : ""}Verified Discord member`
                : "Guest pass"}
            </p>
            <p className="text-xs text-ink-body">
              <span className="font-mono tabular">{stats.submittedCount}</span>{" "}
              {stats.submittedCount === 1 ? "line" : "lines"} shared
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
            className="inline-flex h-9 items-center whitespace-nowrap rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90"
          >
            Post a line
          </Link>
          <form action={signOutAction}>
            <button
              type="submit"
              className="inline-flex h-9 items-center whitespace-nowrap rounded-md border border-hairline px-3.5 text-sm font-medium text-ink-body transition-colors hover:bg-surface hover:text-ink"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>

      {isDiscord ? (
        <div className="hairline-b">
          <nav aria-label="Profile sections" className="flex items-center gap-6">
            <Link
              href="/profile?tab=posts"
              aria-current={activeTab === "posts" ? "page" : undefined}
              className={`relative pb-3 text-sm transition-colors ${
                activeTab === "posts" ? "font-semibold text-ink" : "text-ink-muted hover:text-ink"
              }`}
            >
              Shared lines
              {activeTab === "posts" ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-accent"
                />
              ) : null}
            </Link>
            <Link
              href="/profile?tab=saved"
              aria-current={activeTab === "saved" ? "page" : undefined}
              className={`relative pb-3 text-sm transition-colors ${
                activeTab === "saved" ? "font-semibold text-ink" : "text-ink-muted hover:text-ink"
              }`}
            >
              Saved
              {activeTab === "saved" ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-accent"
                />
              ) : null}
            </Link>
          </nav>
        </div>
      ) : (
        <div className="hairline-b flex flex-wrap items-center justify-between gap-3 pb-3">
          <h2 className="text-sm font-semibold text-ink">Shared lines</h2>
          <Link href="/login" className="text-xs text-ink-muted hover:text-ink">
            Connect Discord to save bookmarks
          </Link>
        </div>
      )}

      <section aria-label={activeTab === "saved" ? "Saved lines" : "Shared lines"}>
        {items.length === 0 ? (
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
                className="inline-flex rounded-md border border-hairline px-4 py-2 text-xs font-medium text-ink-body transition-colors hover:bg-surface hover:text-ink"
              >
                {activeTab === "saved" ? "Browse feed" : "Post a line"}
              </Link>
            </div>
          </div>
        ) : (
          <div>
            {items.map((dialogue) => (
              <DialogueRow key={dialogue.id} dialogue={dialogue} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function ProfilePage(props: ProfilePageProps) {
  return (
    <Suspense fallback={<div className="py-12 text-sm text-ink-muted">Loading profile…</div>}>
      <ProfileContent searchParams={props.searchParams} />
    </Suspense>
  );
}
