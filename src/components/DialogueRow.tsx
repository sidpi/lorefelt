"use client";

import Link from "next/link";
import { useState } from "react";
import type { ApiError, Dialogue } from "@/lib/types";
import { formatCurlyQuote } from "@/components/api-client";
import { BookmarkButton } from "@/components/BookmarkButton";
import { GameCover } from "@/components/GameCover";
import { RateLimitBanner } from "@/components/RateLimitBanner";
import { VoteButton } from "@/components/VoteButton";

interface DialogueRowProps {
  dialogue: Dialogue;
  showCover?: boolean;
  defaultRevealSpoilers?: boolean;
}

export function DialogueRow({
  dialogue,
  showCover = true,
  defaultRevealSpoilers = false,
}: DialogueRowProps) {
  const [manuallyRevealed, setManuallyRevealed] = useState(false);
  const [voteError, setVoteError] = useState<ApiError | null>(null);
  const revealed = !dialogue.isSpoiler || defaultRevealSpoilers || manuallyRevealed;

  const visibleTags = dialogue.tags.slice(0, 3);
  const yearLabel = dialogue.game.releaseYear ? ` (${dialogue.game.releaseYear})` : "";
  const isDiscord = dialogue.author.tier === "discord";

  return (
    <article className="hairline-b py-7 first:pt-2">
      <div className="flex items-start gap-[22px]">
        {showCover ? (
          <Link
            href={`/games/${dialogue.game.slug}`}
            className="shrink-0 transition-editorial hover:opacity-90 active:scale-[0.98]"
          >
            <GameCover
              coverImageId={dialogue.game.coverImageId}
              gameName={dialogue.game.name}
              width={66}
              height={88}
            />
          </Link>
        ) : null}

        <div className="min-w-0 flex-1 space-y-2.5">
          {dialogue.isSpoiler && !revealed ? (
            <>
              <p className="text-sm font-medium text-ink-muted">
                {dialogue.game.name}
                {yearLabel} · Late-game spoiler
              </p>
              <div>
                <button
                  type="button"
                  aria-expanded={revealed}
                  onClick={() => setManuallyRevealed(true)}
                  className="rounded-md border border-hairline bg-surface px-3.5 py-2.5 text-sm font-medium text-accent transition-editorial hover:border-accent/40 hover:bg-surface-raised active:scale-[0.98]"
                >
                  Dialogue and scene hidden — click to reveal
                </button>
              </div>
            </>
          ) : (
            <div className={manuallyRevealed ? "space-y-2.5 animate-lore-enter" : "space-y-2.5"}>
              <blockquote className="quote-measure font-serif text-xl leading-[31px] text-ink sm:text-[22px]">
                <Link
                  href={`/quotes/${dialogue.id}`}
                  className="transition-editorial hover:text-ink-body"
                >
                  {formatCurlyQuote(dialogue.quoteText)}
                </Link>
              </blockquote>

              <p className="text-[13px] font-medium text-ink-muted">
                {dialogue.characterName ? <span>{dialogue.characterName} · </span> : null}
                <Link
                  href={`/games/${dialogue.game.slug}`}
                  className="transition-editorial hover:text-ink"
                >
                  {dialogue.game.name}
                  {yearLabel}
                </Link>
                {dialogue.contextNote ? <span>, {dialogue.contextNote}</span> : null}
              </p>

              {dialogue.opReflection ? (
                <p className="quote-measure text-[15px] leading-relaxed text-ink-body">
                  {dialogue.opReflection.body}
                </p>
              ) : null}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
              <span>
                by{" "}
                {isDiscord && dialogue.author.username ? (
                  <Link
                    href={`/u/${encodeURIComponent(dialogue.author.username)}`}
                    className="text-ink-body transition-editorial hover:text-ink hover:underline"
                  >
                    @{dialogue.author.handle} ✓
                  </Link>
                ) : isDiscord ? (
                  <span className="text-ink-body">@{dialogue.author.handle} ✓</span>
                ) : (
                  <span>{dialogue.author.handle} (Guest)</span>
                )}
              </span>

              {visibleTags.length > 0 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex flex-wrap items-center gap-1.5 text-ink-muted">
                    {visibleTags.map((tag, idx) => (
                      <span key={tag.slug} className="inline-flex items-center gap-1.5">
                        {idx > 0 ? <span aria-hidden="true">·</span> : null}
                        <Link
                          href={`/?tag=${encodeURIComponent(tag.slug)}`}
                          className="transition-editorial hover:text-ink"
                        >
                          {tag.name}
                        </Link>
                      </span>
                    ))}
                  </span>
                </>
              ) : null}

              <span aria-hidden="true">·</span>
              <Link
                href={`/quotes/${dialogue.id}`}
                className="font-mono tabular transition-editorial hover:text-ink"
              >
                {dialogue.reflectionCount}{" "}
                {dialogue.reflectionCount === 1 ? "reflection" : "reflections"}
              </Link>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <BookmarkButton
                dialogueId={dialogue.id}
                initialBookmarked={dialogue.isBookmarked}
                onError={setVoteError}
              />
              <VoteButton
                dialogueId={dialogue.id}
                initialCount={dialogue.voteCount}
                initialVoted={dialogue.hasVoted}
                onError={setVoteError}
              />
            </div>
          </div>

          {voteError ? (
            <RateLimitBanner error={voteError} className="mt-2 animate-lore-enter" />
          ) : null}
        </div>
      </div>
    </article>
  );
}
