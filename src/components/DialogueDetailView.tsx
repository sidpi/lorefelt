"use client";

import Link from "next/link";
import { useState } from "react";
import type { ApiError, DialogueDetail } from "@/lib/types";
import { formatCurlyQuote } from "@/components/api-client";
import { BookmarkButton } from "@/components/BookmarkButton";
import { GameCover } from "@/components/GameCover";
import { RateLimitBanner } from "@/components/RateLimitBanner";
import { RelativeDate } from "@/components/RelativeDate";
import { VoteButton } from "@/components/VoteButton";

interface DialogueDetailViewProps {
  dialogue: DialogueDetail;
}

export function DialogueDetailView({ dialogue }: DialogueDetailViewProps) {
  const [revealed, setRevealed] = useState(!dialogue.isSpoiler);
  const [voteError, setVoteError] = useState<ApiError | null>(null);
  const [bookmarkError, setBookmarkError] = useState<ApiError | null>(null);

  const yearLabel = dialogue.game.releaseYear ? ` (${dialogue.game.releaseYear})` : "";
  const isDiscord = dialogue.author.tier === "discord";

  return (
    <section aria-label="Dialogue detail" className="hairline-b pb-8">
      <div className="flex flex-col items-start gap-7 sm:flex-row sm:gap-10">
        <Link href={`/games/${dialogue.game.slug}`} className="shrink-0">
          <GameCover
            coverImageId={dialogue.game.coverImageId}
            gameName={dialogue.game.name}
            width={120}
            height={160}
          />
        </Link>

        <div className="min-w-0 flex-1 space-y-4">
          <p className="text-[13px] text-ink-muted">
            <Link href="/games" className="hover:text-ink">
              Games
            </Link>{" "}
            /{" "}
            <Link href={`/games/${dialogue.game.slug}`} className="hover:text-ink">
              {dialogue.game.name}
              {yearLabel}
            </Link>
          </p>

          {dialogue.isSpoiler && !revealed ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-ink-muted">
                {dialogue.game.name}
                {yearLabel} · Late-game spoiler
              </p>
              <button
                type="button"
                aria-expanded={revealed}
                onClick={() => setRevealed(true)}
                className="rounded-md border border-hairline bg-surface px-4 py-2.5 text-sm font-medium text-accent transition-colors hover:bg-surface-raised"
              >
                Dialogue and scene hidden — click to reveal
              </button>
            </div>
          ) : (
            <>
              <blockquote className="quote-measure font-serif text-2xl leading-snug text-ink sm:text-3xl">
                {formatCurlyQuote(dialogue.quoteText)}
              </blockquote>

              {dialogue.characterName || dialogue.contextNote ? (
                <p className="text-sm font-medium text-ink-muted">
                  {dialogue.characterName ?? "Unknown speaker"}
                  {dialogue.contextNote ? ` · ${dialogue.contextNote}` : ""}
                </p>
              ) : null}

              {dialogue.opReflection ? (
                <p className="quote-measure text-[15px] leading-relaxed text-ink-body">
                  {dialogue.opReflection.body}
                </p>
              ) : null}
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
              <span>
                Posted by{" "}
                {isDiscord ? (
                  <span className="text-ink-body">@{dialogue.author.handle} ✓</span>
                ) : (
                  <span>{dialogue.author.handle} (Guest)</span>
                )}
              </span>

              {dialogue.createdAt ? (
                <>
                  <span aria-hidden="true">·</span>
                  <RelativeDate iso={dialogue.createdAt} />
                </>
              ) : null}

              {dialogue.gameGenres.length > 0 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{dialogue.gameGenres.map((g) => g.name).join(", ")}</span>
                </>
              ) : null}

              {dialogue.tags.length > 0 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex flex-wrap items-center gap-1.5 text-ink-muted">
                    {dialogue.tags.map((tag, idx) => (
                      <span key={tag.slug} className="inline-flex items-center gap-1.5">
                        {idx > 0 ? <span aria-hidden="true">·</span> : null}
                        <Link
                          href={`/?tag=${encodeURIComponent(tag.slug)}`}
                          className="hover:text-ink"
                        >
                          {tag.name}
                        </Link>
                      </span>
                    ))}
                  </span>
                </>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <BookmarkButton
                dialogueId={dialogue.id}
                initialBookmarked={dialogue.isBookmarked}
                onError={(err) => {
                  if (err) setVoteError(null);
                  setBookmarkError(err);
                }}
              />
              <VoteButton
                dialogueId={dialogue.id}
                initialCount={dialogue.voteCount}
                initialVoted={dialogue.hasVoted}
                onError={(err) => {
                  if (err) setBookmarkError(null);
                  setVoteError(err);
                }}
              />
            </div>
          </div>

          {bookmarkError || voteError ? (
            <RateLimitBanner error={bookmarkError ?? voteError} />
          ) : null}
        </div>
      </div>
    </section>
  );
}
