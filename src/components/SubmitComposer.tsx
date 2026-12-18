"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  API_ROUTES,
  MAX_QUOTE_LENGTH,
  MAX_REFLECTION_LENGTH,
  MAX_TAGS,
  type ApiError,
  type CreateDialogueRequest,
  type CreateDialogueResponse,
  type GameSearchResponse,
  type GameSummary,
} from "@/lib/types";
import { formatCurlyQuote, parseApiError } from "@/components/api-client";
import { GameCover } from "@/components/GameCover";
import { RateLimitBanner } from "@/components/RateLimitBanner";
import { SlidingUnderline } from "@/components/SlidingUnderline";

interface SubmitComposerProps {
  initialGame?: GameSummary | null;
}

const SUGGESTED_TAGS = [
  "philosophical",
  "quiet-moments",
  "melancholy",
  "farewell",
  "boss-intro",
  "defiance",
  "comedy",
  "companion",
];

function normalizeTagSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^#+/, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function SubmitComposer({ initialGame = null }: SubmitComposerProps) {
  const router = useRouter();
  const stepNavRef = useRef<HTMLElement>(null);
  const [step, setStep] = useState<1 | 2 | 3>(initialGame ? 2 : 1);

  const [selectedGame, setSelectedGame] = useState<GameSummary | null>(initialGame);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<GameSummary[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<ApiError | null>(null);

  const [quoteText, setQuoteText] = useState("");
  const [characterName, setCharacterName] = useState("");
  const [contextNote, setContextNote] = useState("");
  const [isSpoiler, setIsSpoiler] = useState(false);
  const [reflection, setReflection] = useState("");
  const [tagSlugs, setTagSlugs] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<ApiError | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const isDirty = useMemo(() => {
    if (submitted) return false;
    return Boolean(
      selectedGame ||
        quoteText.trim() ||
        characterName.trim() ||
        contextNote.trim() ||
        reflection.trim() ||
        tagSlugs.length > 0
    );
  }, [submitted, selectedGame, quoteText, characterName, contextNote, reflection, tagSlugs]);

  useEffect(() => {
    if (!isDirty) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const res = await fetch(
          `${API_ROUTES.gameSearch}?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          setSearchError(await parseApiError(res));
          setSearchResults([]);
          return;
        }
        const data = (await res.json()) as GameSearchResponse;
        setSearchResults(data.items ?? []);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setSearchError({
            error: "Could not search games right now.",
            code: "server_error",
          });
        }
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  function toggleTag(slug: string) {
    setTagSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((item) => item !== slug);
      }
      if (prev.length >= MAX_TAGS) return prev;
      return [...prev, slug];
    });
  }

  function addCustomTag() {
    const normalized = normalizeTagSlug(customTagInput);
    if (!normalized) return;
    if (!tagSlugs.includes(normalized) && tagSlugs.length < MAX_TAGS) {
      setTagSlugs((prev) => [...prev, normalized]);
    }
    setCustomTagInput("");
  }

  const canProceedToConfirm = Boolean(
    selectedGame &&
      quoteText.trim().length > 0 &&
      quoteText.length <= MAX_QUOTE_LENGTH &&
      reflection.length <= MAX_REFLECTION_LENGTH
  );

  async function handlePublish() {
    if (!selectedGame || !canProceedToConfirm || submitting) return;

    setSubmitting(true);
    setSubmitError(null);

    const payload: CreateDialogueRequest = {
      gameId: selectedGame.id,
      characterName: characterName.trim() || undefined,
      quoteText: quoteText.trim(),
      contextNote: contextNote.trim() || undefined,
      isSpoiler,
      reflection: reflection.trim() || undefined,
      tagSlugs,
    };

    try {
      const response = await fetch(API_ROUTES.feed, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        setSubmitError(await parseApiError(response));
        return;
      }

      const data = (await response.json()) as CreateDialogueResponse;
      setSubmitted(true);
      router.push(`/quotes/${data.dialogue.id}`);
    } catch {
      setSubmitError({
        error: "Could not publish your line right now.",
        code: "server_error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <nav
        ref={stepNavRef}
        aria-label="Submission steps"
        className="relative flex items-center gap-5 sm:gap-6 hairline-b text-sm"
      >
        {[
          { num: 1 as const, label: "1. Choose game" },
          { num: 2 as const, label: "2. Write the line" },
          { num: 3 as const, label: "3. Confirm" },
        ].map((item) => {
          const active = step === item.num;
          const reachable = item.num === 1 || (item.num === 2 && selectedGame) || (item.num === 3 && canProceedToConfirm);
          return (
            <button
              key={item.num}
              type="button"
              data-tab-key={String(item.num)}
              aria-current={active ? "step" : undefined}
              disabled={!reachable}
              onClick={() => reachable && setStep(item.num)}
              className={`relative whitespace-nowrap pb-3 font-medium transition-editorial active:scale-[0.97] disabled:opacity-40 ${
                active ? "text-ink" : "text-ink-muted hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          );
        })}
        <SlidingUnderline containerRef={stepNavRef} activeKey={String(step)} />
      </nav>

      {step === 1 ? (
        <section key={step} aria-label="Choose a game" className="animate-lore-enter space-y-4">
          <div className="space-y-2">
            <label htmlFor="game-search" className="block text-[13px] font-medium text-ink">
              Search for a game
            </label>
            <input
              id="game-search"
              type="search"
              value={searchQuery}
              onChange={(e) => {
                const next = e.target.value;
                setSearchQuery(next);
                if (next.trim().length < 2) {
                  setSearchResults([]);
                  setSearchError(null);
                  setSearching(false);
                }
              }}
              placeholder="Type a title, e.g. Disco Elysium"
              className="w-full rounded-md border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink transition-editorial placeholder:text-ink-muted focus:border-accent"
            />
            <p className="text-xs text-ink-muted">
              Enter at least two characters to search the game catalog.
            </p>
          </div>

          <RateLimitBanner error={searchError} />

          {searching ? (
            <p className="animate-lore-fade text-sm text-ink-muted">Searching games…</p>
          ) : null}

          {!searching && searchQuery.trim().length >= 2 && searchResults.length === 0 && !searchError ? (
            <p className="text-sm text-ink-muted">
              No matching games found. Try another title or sign in with Discord for live catalog search.
            </p>
          ) : null}

          {searchResults.length > 0 ? (
            <ul className="divide-y divide-hairline rounded-md border border-hairline bg-surface">
              {searchResults.map((game) => (
                <li key={game.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGame(game);
                      setStep(2);
                    }}
                    className="flex w-full items-center gap-3.5 px-3.5 py-2.5 text-left transition-editorial hover:bg-surface-raised active:scale-[0.97]"
                  >
                    <GameCover
                      coverImageId={game.coverImageId}
                      gameName={game.name}
                      width={42}
                      height={56}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{game.name}</p>
                      <p className="text-xs text-ink-muted">
                        {game.releaseYear ?? "Year unknown"} · {game.quoteCount}{" "}
                        {game.quoteCount === 1 ? "line" : "lines"}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-accent">Select</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {step >= 2 && selectedGame ? (
        <div className="animate-lore-enter space-y-2">
          <p className="text-[13px] font-medium text-ink">Game</p>
          <div className="flex items-center justify-between gap-4 rounded-md border border-hairline bg-surface px-3.5 py-2.5">
            <div className="flex items-center gap-3.5 min-w-0">
              <GameCover
                coverImageId={selectedGame.coverImageId}
                gameName={selectedGame.name}
                width={42}
                height={56}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{selectedGame.name}</p>
                <p className="text-xs text-ink-muted">
                  {selectedGame.releaseYear ?? "Year unknown"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="shrink-0 text-xs font-medium text-accent transition-editorial hover:underline active:scale-[0.97]"
            >
              Change game
            </button>
          </div>
        </div>
      ) : null}

      {step === 2 && selectedGame ? (
        <section key={step} aria-label="Write the line" className="animate-lore-enter space-y-6">
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor="quote-text" className="text-[13px] font-medium text-ink">
                Dialogue line
              </label>
              <span
                className={`font-mono text-xs tabular ${
                  quoteText.length > MAX_QUOTE_LENGTH ? "text-danger" : "text-ink-muted"
                }`}
              >
                {quoteText.length} / {MAX_QUOTE_LENGTH}
              </span>
            </div>
            <textarea
              id="quote-text"
              rows={4}
              value={quoteText}
              onChange={(e) => setQuoteText(e.target.value)}
              maxLength={MAX_QUOTE_LENGTH + 50}
              placeholder="Enter the exact quote…"
              className="w-full rounded-md border border-hairline bg-surface px-3.5 py-3 font-serif text-xl leading-relaxed text-ink transition-editorial placeholder:text-ink-muted focus:border-accent"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="character-name" className="block text-[13px] font-medium text-ink">
                Character or speaker (optional)
              </label>
              <input
                id="character-name"
                type="text"
                value={characterName}
                onChange={(e) => setCharacterName(e.target.value)}
                placeholder="e.g. Kim Kitsuragi"
                className="w-full rounded-md border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink transition-editorial placeholder:text-ink-muted focus:border-accent"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="context-note" className="block text-[13px] font-medium text-ink">
                Scene or chapter (optional)
              </label>
              <input
                id="context-note"
                type="text"
                value={contextNote}
                onChange={(e) => setContextNote(e.target.value)}
                placeholder="e.g. Whirling-in-Rags, Day 3"
                className="w-full rounded-md border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink transition-editorial placeholder:text-ink-muted focus:border-accent"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-[13px] text-ink-body">
            <input
              type="checkbox"
              checked={isSpoiler}
              onChange={(e) => setIsSpoiler(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-hairline bg-surface accent-accent"
            />
            <span>
              This quote contains late-game spoilers (hides character, scene, and dialogue until clicked)
            </span>
          </label>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor="reflection-text" className="text-[13px] font-medium text-ink">
                Why this line stuck with you (optional)
              </label>
              <span
                className={`font-mono text-xs tabular ${
                  reflection.length > MAX_REFLECTION_LENGTH ? "text-danger" : "text-ink-muted"
                }`}
              >
                {reflection.length} / {MAX_REFLECTION_LENGTH}
              </span>
            </div>
            <textarea
              id="reflection-text"
              rows={4}
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              maxLength={MAX_REFLECTION_LENGTH + 50}
              placeholder="Write how it felt in the moment, what was happening in the story, or why you still think about it…"
              className="w-full rounded-md border border-hairline bg-surface px-3.5 py-3 text-sm leading-relaxed text-ink transition-editorial placeholder:text-ink-muted focus:border-accent"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-[13px] font-medium text-ink">
                Moods &amp; moments (up to {MAX_TAGS})
              </span>
              <span className="font-mono text-xs text-ink-muted tabular">
                {tagSlugs.length} / {MAX_TAGS}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
              {Array.from(new Set([...SUGGESTED_TAGS, ...tagSlugs])).map((slug) => {
                const selected = tagSlugs.includes(slug);
                const disabled = !selected && tagSlugs.length >= MAX_TAGS;
                return (
                  <button
                    key={slug}
                    type="button"
                    disabled={disabled}
                    aria-pressed={selected}
                    onClick={() => toggleTag(slug)}
                    className={`transition-editorial active:scale-[0.97] disabled:opacity-40 ${
                      selected ? "font-medium text-accent" : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {slug.replace(/-/g, " ")}
                    {selected ? " ✓" : ""}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                aria-label="Add custom mood tag"
                value={customTagInput}
                onChange={(e) => setCustomTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomTag();
                  }
                }}
                placeholder="Add a custom tag, e.g. quiet-victory"
                className="w-64 rounded-md border border-hairline bg-surface px-3 py-1.5 text-xs text-ink transition-editorial placeholder:text-ink-muted focus:border-accent"
              />
              <button
                type="button"
                disabled={tagSlugs.length >= MAX_TAGS || !normalizeTagSlug(customTagInput)}
                onClick={addCustomTag}
                className="rounded-md border border-hairline px-3 py-1.5 text-xs text-ink-body transition-editorial hover:text-ink active:scale-[0.97] disabled:opacity-40"
              >
                Add tag
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 hairline-t pt-5">
            <button
              type="button"
              onClick={() => router.back()}
              className="rounded-md border border-hairline px-4 py-2 text-[13px] font-medium text-ink-body transition-editorial hover:text-ink active:scale-[0.97]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!canProceedToConfirm}
              onClick={() => setStep(3)}
              className="rounded-md bg-accent px-5 py-2 text-[13px] font-semibold text-accent-ink transition-editorial hover:opacity-90 active:scale-[0.97] disabled:opacity-40"
            >
              Review line
            </button>
          </div>
        </section>
      ) : null}

      {step === 3 && selectedGame ? (
        <section key={step} aria-label="Confirm and publish" className="animate-lore-enter space-y-6">
          <div className="space-y-3 hairline-b pb-6">
            <p className="text-xs text-ink-muted">
              Preview · {selectedGame.name}
              {isSpoiler ? " · Marked as late-game spoiler" : ""}
            </p>
            <blockquote className="quote-measure font-serif text-2xl leading-snug text-ink">
              {formatCurlyQuote(quoteText)}
            </blockquote>
            {characterName || contextNote ? (
              <p className="text-[13px] font-medium text-ink-muted">
                {characterName ? characterName : "Unknown speaker"}
                {contextNote ? ` · ${contextNote}` : ""}
              </p>
            ) : null}
            {reflection.trim() ? (
              <p className="quote-measure text-[15px] leading-relaxed text-ink-body">
                {reflection.trim()}
              </p>
            ) : null}
            {tagSlugs.length > 0 ? (
              <p className="text-xs text-ink-muted">
                {tagSlugs.map((slug) => slug.replace(/-/g, " ")).join(" · ")}
              </p>
            ) : null}
          </div>

          <RateLimitBanner error={submitError} />

          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-md border border-hairline px-4 py-2 text-[13px] font-medium text-ink-body transition-editorial hover:text-ink active:scale-[0.97]"
            >
              Back to edit
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handlePublish}
              className="rounded-md bg-accent px-5 py-2 text-[13px] font-semibold text-accent-ink transition-editorial hover:opacity-90 active:scale-[0.97] disabled:opacity-50"
            >
              {submitting ? "Publishing…" : "Publish line"}
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
