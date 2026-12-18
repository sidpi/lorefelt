"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  API_ROUTES,
  MAX_QUOTE_LENGTH,
  type ApiError,
  type DialogueDetail,
  type UpdateDialogueRequest,
} from "@/lib/types";
import { formatCurlyQuote, parseApiError } from "@/components/api-client";
import { BookmarkButton } from "@/components/BookmarkButton";
import { GameCover } from "@/components/GameCover";
import { RateLimitBanner } from "@/components/RateLimitBanner";
import { RelativeDate } from "@/components/RelativeDate";
import { VoteButton } from "@/components/VoteButton";

interface DialogueDetailViewProps {
  dialogue: DialogueDetail;
  defaultRevealSpoilers?: boolean;
}

export function DialogueDetailView({
  dialogue,
  defaultRevealSpoilers = false,
}: DialogueDetailViewProps) {
  const router = useRouter();
  const [manuallyRevealed, setManuallyRevealed] = useState(false);
  const [voteError, setVoteError] = useState<ApiError | null>(null);
  const [bookmarkError, setBookmarkError] = useState<ApiError | null>(null);
  const [actionError, setActionError] = useState<ApiError | null>(null);

  const [editing, setEditing] = useState(false);
  const [editQuoteText, setEditQuoteText] = useState(dialogue.quoteText);
  const [editCharacterName, setEditCharacterName] = useState(dialogue.characterName ?? "");
  const [editContextNote, setEditContextNote] = useState(dialogue.contextNote ?? "");
  const [editIsSpoiler, setEditIsSpoiler] = useState(dialogue.isSpoiler);
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [removing, setRemoving] = useState(false);

  const revealed = !dialogue.isSpoiler || defaultRevealSpoilers || manuallyRevealed;
  const yearLabel = dialogue.game.releaseYear ? ` (${dialogue.game.releaseYear})` : "";
  const isDiscord = dialogue.author.tier === "discord";
  const canEditQuote = dialogue.voteCount === 0 && dialogue.reflectionCount === 0;

  function startEditing() {
    setEditQuoteText(dialogue.quoteText);
    setEditCharacterName(dialogue.characterName ?? "");
    setEditContextNote(dialogue.contextNote ?? "");
    setEditIsSpoiler(dialogue.isSpoiler);
    setActionError(null);
    setConfirmingRemove(false);
    setEditing(true);
  }

  async function handleSaveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (savingEdit) return;

    const payload: UpdateDialogueRequest = {
      characterName: editCharacterName.trim(),
      contextNote: editContextNote.trim(),
      isSpoiler: editIsSpoiler,
    };

    if (canEditQuote) {
      const trimmedQuote = editQuoteText.trim();
      if (!trimmedQuote || trimmedQuote.length > MAX_QUOTE_LENGTH) return;
      payload.quoteText = trimmedQuote;
    }

    setSavingEdit(true);
    setActionError(null);

    try {
      const response = await fetch(API_ROUTES.dialogue(dialogue.id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        setActionError(await parseApiError(response));
        return;
      }

      setEditing(false);
      router.refresh();
    } catch {
      setActionError({
        error: "Could not save changes right now.",
        code: "server_error",
      });
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleRemove() {
    if (removing) return;

    setRemoving(true);
    setActionError(null);

    try {
      const response = await fetch(API_ROUTES.dialogue(dialogue.id), {
        method: "DELETE",
      });

      if (!response.ok) {
        setActionError(await parseApiError(response));
        setConfirmingRemove(false);
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setActionError({
        error: "Could not remove this line right now.",
        code: "server_error",
      });
      setConfirmingRemove(false);
    } finally {
      setRemoving(false);
    }
  }

  return (
    <section aria-label="Dialogue detail" className="hairline-b pb-8">
      <div className="flex flex-col items-start gap-7 sm:flex-row sm:gap-10">
        <Link
          href={`/games/${dialogue.game.slug}`}
          className="shrink-0 transition-editorial hover:opacity-85 active:scale-[0.98]"
        >
          <GameCover
            coverImageId={dialogue.game.coverImageId}
            gameName={dialogue.game.name}
            width={120}
            height={160}
          />
        </Link>

        <div className="min-w-0 flex-1 space-y-4">
          <p className="text-[13px] text-ink-muted">
            <Link href="/games" className="transition-editorial hover:text-ink">
              Games
            </Link>{" "}
            /{" "}
            <Link
              href={`/games/${dialogue.game.slug}`}
              className="transition-editorial hover:text-ink"
            >
              {dialogue.game.name}
              {yearLabel}
            </Link>
          </p>

          {editing ? (
            <form onSubmit={handleSaveEdit} className="animate-lore-enter space-y-4 pt-1">
              {canEditQuote ? (
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-4">
                    <label htmlFor="edit-quote-text" className="text-[13px] font-medium text-ink">
                      Dialogue line
                    </label>
                    <span
                      className={`font-mono text-xs tabular ${
                        editQuoteText.length > MAX_QUOTE_LENGTH ? "text-danger" : "text-ink-muted"
                      }`}
                    >
                      {editQuoteText.length} / {MAX_QUOTE_LENGTH}
                    </span>
                  </div>
                  <textarea
                    id="edit-quote-text"
                    rows={4}
                    value={editQuoteText}
                    onChange={(e) => setEditQuoteText(e.target.value)}
                    maxLength={MAX_QUOTE_LENGTH + 50}
                    className="w-full max-w-[62ch] rounded-md border border-hairline bg-surface px-3.5 py-3 font-serif text-xl leading-relaxed text-ink transition-editorial placeholder:text-ink-muted focus:border-accent"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-[13px] font-medium text-ink">Dialogue line</p>
                  <blockquote className="quote-measure rounded-md border border-hairline bg-surface px-3.5 py-2.5 font-serif text-lg leading-relaxed text-ink-body">
                    {formatCurlyQuote(dialogue.quoteText)}
                  </blockquote>
                  <p className="text-xs text-ink-muted">
                    Quote text is read-only once votes or reflections have been added.
                  </p>
                </div>
              )}

              <div className="grid max-w-[62ch] gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="edit-character-name" className="block text-[13px] font-medium text-ink">
                    Character or speaker
                  </label>
                  <input
                    id="edit-character-name"
                    type="text"
                    value={editCharacterName}
                    onChange={(e) => setEditCharacterName(e.target.value)}
                    maxLength={120}
                    placeholder="e.g. Kim Kitsuragi"
                    className="w-full rounded-md border border-hairline bg-surface px-3 py-2 text-sm text-ink transition-editorial placeholder:text-ink-muted focus:border-accent"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="edit-context-note" className="block text-[13px] font-medium text-ink">
                    Scene or chapter
                  </label>
                  <input
                    id="edit-context-note"
                    type="text"
                    value={editContextNote}
                    onChange={(e) => setEditContextNote(e.target.value)}
                    maxLength={200}
                    placeholder="e.g. Whirling-in-Rags, Day 3"
                    className="w-full rounded-md border border-hairline bg-surface px-3 py-2 text-sm text-ink transition-editorial placeholder:text-ink-muted focus:border-accent"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-[13px] text-ink-body">
                <input
                  type="checkbox"
                  checked={editIsSpoiler}
                  onChange={(e) => setEditIsSpoiler(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-hairline bg-surface accent-accent transition-editorial"
                />
                <span>Contains late-game spoilers</span>
              </label>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={
                    savingEdit ||
                    (canEditQuote &&
                      (!editQuoteText.trim() || editQuoteText.length > MAX_QUOTE_LENGTH))
                  }
                  className="rounded-md bg-accent px-4 py-1.5 text-xs font-semibold text-accent-ink transition-editorial hover:opacity-90 active:scale-[0.97] disabled:opacity-40"
                >
                  {savingEdit ? "Saving…" : "Save changes"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setActionError(null);
                  }}
                  disabled={savingEdit}
                  className="rounded-md border border-hairline px-3.5 py-1.5 text-xs font-medium text-ink-body transition-editorial hover:bg-surface-raised hover:text-ink active:scale-[0.97] disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : dialogue.isSpoiler && !revealed ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-ink-muted">
                {dialogue.game.name}
                {yearLabel} · Late-game spoiler
              </p>
              <button
                type="button"
                aria-expanded={revealed}
                onClick={() => setManuallyRevealed(true)}
                className="rounded-md border border-hairline bg-surface px-4 py-2.5 text-sm font-medium text-accent transition-editorial hover:bg-surface-raised active:scale-[0.97]"
              >
                Dialogue and scene hidden — click to reveal
              </button>
            </div>
          ) : (
            <div className={manuallyRevealed ? "animate-lore-enter space-y-4" : "space-y-4"}>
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
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
              <span>
                Posted by{" "}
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
                          className="transition-editorial hover:text-ink"
                        >
                          {tag.name}
                        </Link>
                      </span>
                    ))}
                  </span>
                </>
              ) : null}

              {dialogue.isAuthor ? (
                <>
                  <span aria-hidden="true">·</span>
                  {confirmingRemove ? (
                    <span className="animate-lore-enter inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRemove}
                        disabled={removing}
                        className="font-medium text-danger transition-editorial hover:underline active:scale-[0.97] disabled:opacity-60"
                      >
                        {removing ? "Removing…" : "Confirm remove"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingRemove(false)}
                        disabled={removing}
                        className="text-ink-muted transition-editorial hover:text-ink active:scale-[0.97] disabled:opacity-60"
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={startEditing}
                        className="text-ink-body transition-editorial hover:text-ink hover:underline active:scale-[0.97]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActionError(null);
                          setEditing(false);
                          setConfirmingRemove(true);
                        }}
                        className="text-ink-muted transition-editorial hover:text-danger hover:underline active:scale-[0.97]"
                      >
                        Remove
                      </button>
                    </span>
                  )}
                </>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <BookmarkButton
                dialogueId={dialogue.id}
                initialBookmarked={dialogue.isBookmarked}
                onError={(err) => {
                  if (err) {
                    setVoteError(null);
                    setActionError(null);
                  }
                  setBookmarkError(err);
                }}
              />
              <VoteButton
                dialogueId={dialogue.id}
                initialCount={dialogue.voteCount}
                initialVoted={dialogue.hasVoted}
                onError={(err) => {
                  if (err) {
                    setBookmarkError(null);
                    setActionError(null);
                  }
                  setVoteError(err);
                }}
              />
            </div>
          </div>

          {bookmarkError || voteError || actionError ? (
            <RateLimitBanner error={bookmarkError ?? voteError ?? actionError} />
          ) : null}
        </div>
      </div>
    </section>
  );
}
