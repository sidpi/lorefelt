import Link from "next/link";
import type { Dialogue } from "@/lib/types";
import { formatCurlyQuote } from "@/components/api-client";
import { GameCover } from "@/components/GameCover";
import { VoteButton } from "@/components/VoteButton";

interface HeroSpotlightProps {
  dialogue: Dialogue;
}

export function HeroSpotlight({ dialogue }: HeroSpotlightProps) {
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
          <Link href={`/games/${dialogue.game.slug}`} className="hover:text-ink">
            {dialogue.game.name}
            {yearLabel}
          </Link>
        </p>

        <blockquote className="quote-measure font-serif text-[32px] italic leading-[1.2] tracking-[-0.6px] text-ink sm:text-[40px]">
          <Link href={`/quotes/${dialogue.id}`} className="hover:text-ink-body">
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
          />
          <p className="text-[13px] text-ink-muted">
            Posted by{" "}
            {isDiscord && dialogue.author.username ? (
              <Link
                href={`/u/${encodeURIComponent(dialogue.author.username)}`}
                className="text-ink-body hover:text-ink hover:underline"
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
                <Link href={`/?tag=${encodeURIComponent(firstTag.slug)}`} className="hover:text-ink">
                  {firstTag.name}
                </Link>
              </>
            ) : null}
          </p>
          <Link
            href={`/quotes/${dialogue.id}`}
            className="text-[13px] font-medium text-accent hover:underline"
          >
            Read reflections
          </Link>
        </div>
      </div>

      <div className="shrink-0 space-y-2">
        <Link href={`/games/${dialogue.game.slug}`} className="block">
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
