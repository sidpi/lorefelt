"use client";

import Link from "next/link";
import { useState } from "react";
import type { ApiError, Dialogue } from "@/lib/types";
import { formatCurlyQuote } from "@/components/api-client";
import { GameCover } from "@/components/GameCover";
import { RateLimitBanner } from "@/components/RateLimitBanner";
import { VoteButton } from "@/components/VoteButton";

interface HeroSpotlightProps {
  dialogue: Dialogue;
}

export function HeroSpotlight({ dialogue }: HeroSpotlightProps) {
  const [voteError, setVoteError] = useState<ApiError | null>(null);
  const yearLabel = dialogue.game.releaseYear ? ` (${dialogue.game.releaseYear})` : "";
  const isDiscord = dialogue.author.tier === "discord";
  const firstTag = dialogue.tags[0];

  return (
    <section
      aria-label="Featured line"
      className="flex flex-col-reverse items-start justify-between gap-8 hairline-b pb-9 sm:flex-row sm:items-center sm:gap-14"
    >
      <div className="min-w-0 flex-1 space-y-4">
        <p className="text-[13px] font-medium text-ink-muted">
          Community pick ·{" "}
          <Link
            href={`/games/${dialogue.game.slug}`}
            className="transition-editorial hover:text-ink"
          >
            {dialogue.game.name}
            {yearLabel}
          </Link>
        </p>

        <blockquote className="quote-measure font-serif text-[32px] italic leading-[1.2] tracking-[-0.6px] text-ink sm:text-[40px]">
          <Link
            href={`/quotes/${dialogue.id}`}
            className="transition-editorial hover:text-ink-body"
          >
            {formatCurlyQuote(dialogue.quoteText)}
          </Link>
        </blockquote>

        {dialogue.characterName || dialogue.contextNote ? (
          <p className="text-sm font-medium text-ink-muted">
            — {dialogue.characterName ?? "Unknown speaker"}
            {dialogue.contextNote ? ` · ${dialogue.contextNote}` : ""}
          </p>
        ) : null}

        {dialogue.opReflection ? (
          <p className="quote-measure text-base leading-relaxed text-ink-body">
            {dialogue.opReflection.body}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-4 pt-1">
          <VoteButton
            dialogueId={dialogue.id}
            initialCount={dialogue.voteCount}
            initialVoted={dialogue.hasVoted}
            onError={setVoteError}
          />
          <p className="text-[13px] text-ink-muted">
            Posted by{" "}
            {isDiscord && dialogue.author.username ? (
              <Link
                href={`/u/${encodeURIComponent(dialogue.author.username)}`}
                className="text-ink-body transition-editorial hover:text-ink hover:underline"
              >
                @{dialogue.author.handle} (Verified)
              </Link>
            ) : isDiscord ? (
              `@${dialogue.author.handle} (Verified)`
            ) : (
              `${dialogue.author.handle} (Guest)`
            )}
            {firstTag ? (
              <>
                {" "}
                ·{" "}
                <Link
                  href={`/?tag=${encodeURIComponent(firstTag.slug)}`}
                  className="transition-editorial hover:text-ink"
                >
                  {firstTag.name}
                </Link>
              </>
            ) : null}
          </p>
          <Link
            href={`/quotes/${dialogue.id}`}
            className="text-[13px] font-medium text-accent transition-editorial hover:underline"
          >
            Read reflections
          </Link>
        </div>

        {voteError ? (
          <RateLimitBanner error={voteError} className="mt-2 animate-lore-enter" />
        ) : null}
      </div>

      <div className="shrink-0 space-y-2">
        <Link
          href={`/games/${dialogue.game.slug}`}
          className="block transition-transform duration-200 ease-[var(--ease-editorial)] hover:scale-[1.015] active:scale-[0.99]"
        >
          <GameCover
            coverImageId={dialogue.game.coverImageId}
            gameName={dialogue.game.name}
            width={195}
            height={260}
          />
        </Link>
        <p className="text-xs text-ink-muted">{dialogue.game.name}</p>
      </div>
    </section>
  );
}
