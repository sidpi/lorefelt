"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  API_ROUTES,
  MAX_REFLECTION_LENGTH,
  type ApiError,
  type Reflection,
} from "@/lib/types";
import { parseApiError } from "@/components/api-client";
import { RateLimitBanner } from "@/components/RateLimitBanner";
import { RelativeDate } from "@/components/RelativeDate";

interface ReflectionComposerProps {
  dialogueId: string;
  initialReflections: Reflection[];
}

export function ReflectionComposer({
  dialogueId,
  initialReflections,
}: ReflectionComposerProps) {
  const router = useRouter();
  const [reflections, setReflections] = useState<Reflection[]>(initialReflections);
  const [newReflectionIds, setNewReflectionIds] = useState<Set<string>>(() => new Set());
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");
  const [savingEditId, setSavingEditId] = useState<string | null>(null);
  const [confirmingRemoveId, setConfirmingRemoveId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [itemError, setItemError] = useState<ApiError | null>(null);

  async function handleSaveEdit(event: React.FormEvent, reflectionId: string) {
    event.preventDefault();
    const trimmed = editBody.trim();
    if (!trimmed || trimmed.length > MAX_REFLECTION_LENGTH || savingEditId) return;

    setSavingEditId(reflectionId);
    setItemError(null);

    try {
      const response = await fetch(API_ROUTES.reflection(dialogueId, reflectionId), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: trimmed }),
      });

      if (!response.ok) {
        setItemError(await parseApiError(response));
        return;
      }

      const data = (await response.json()) as { reflection?: Reflection };
      setReflections((prev) =>
        prev.map((item) =>
          item.id === reflectionId ? (data.reflection ?? { ...item, body: trimmed }) : item
        )
      );
      setEditingId(null);
      router.refresh();
    } catch {
      setItemError({
        error: "Could not update your reflection right now.",
        code: "server_error",
      });
    } finally {
      setSavingEditId(null);
    }
  }

  async function handleRemove(reflectionId: string) {
    if (removingId) return;

    setRemovingId(reflectionId);
    setItemError(null);

    try {
      const response = await fetch(API_ROUTES.reflection(dialogueId, reflectionId), {
        method: "DELETE",
      });

      if (!response.ok) {
        setItemError(await parseApiError(response));
        setConfirmingRemoveId(null);
        return;
      }

      setReflections((prev) => prev.filter((item) => item.id !== reflectionId));
      setConfirmingRemoveId(null);
      router.refresh();
    } catch {
      setItemError({
        error: "Could not remove your reflection right now.",
        code: "server_error",
      });
      setConfirmingRemoveId(null);
    } finally {
      setRemovingId(null);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = body.trim();
    if (!trimmed || trimmed.length > MAX_REFLECTION_LENGTH || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch(API_ROUTES.reflect(dialogueId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: trimmed }),
      });

      if (!response.ok) {
        setError(await parseApiError(response));
        return;
      }

      const data = (await response.json()) as { reflection?: Reflection };
      if (data.reflection) {
        const created = data.reflection;
        setNewReflectionIds((prev) => new Set(prev).add(created.id));
        setReflections((prev) => [...prev, created]);
      }
      setBody("");
      router.refresh();
    } catch {
      setError({
        error: "Could not save your reflection right now.",
        code: "server_error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <section aria-label="Reflections" className="space-y-6">
        <h2 className="text-sm font-medium text-ink">
          Reflections{" "}
          <span className="font-mono text-xs text-ink-muted tabular">
            ({reflections.length})
          </span>
        </h2>

        {itemError ? <RateLimitBanner error={itemError} className="max-w-[62ch]" /> : null}

        {reflections.length === 0 ? (
          <p className="text-sm text-ink-muted">
            No reflections yet. Share why this line stayed with you.
          </p>
        ) : (
          <div className="divide-y divide-hairline">
            {reflections.map((item) => {
              const isDiscord = item.author.tier === "discord";
              const isEditing = editingId === item.id;
              const isConfirmingRemove = confirmingRemoveId === item.id;
              const isNew = newReflectionIds.has(item.id);
              return (
                <article
                  key={item.id}
                  className={`py-5 first:pt-0 ${isNew ? "animate-lore-enter" : ""}`}
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleSaveEdit(e, item.id)}
                      className="animate-lore-enter max-w-[62ch] space-y-3"
                    >
                      <div className="flex items-baseline justify-between gap-4">
                        <label
                          htmlFor={`edit-reflection-${item.id}`}
                          className="text-xs font-medium text-ink"
                        >
                          Edit reflection
                        </label>
                        <span
                          className={`font-mono text-xs tabular ${
                            editBody.length > MAX_REFLECTION_LENGTH
                              ? "text-danger"
                              : "text-ink-muted"
                          }`}
                        >
                          {editBody.length} / {MAX_REFLECTION_LENGTH}
                        </span>
                      </div>
                      <textarea
                        id={`edit-reflection-${item.id}`}
                        rows={3}
                        value={editBody}
                        onChange={(e) => setEditBody(e.target.value)}
                        maxLength={MAX_REFLECTION_LENGTH + 50}
                        className="w-full rounded-md border border-hairline bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-ink transition-editorial placeholder:text-ink-muted focus:border-accent"
                      />
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="submit"
                          disabled={
                            savingEditId === item.id ||
                            !editBody.trim() ||
                            editBody.length > MAX_REFLECTION_LENGTH
                          }
                          className="rounded-md bg-accent px-4 py-1.5 text-xs font-semibold text-accent-ink transition-editorial hover:opacity-90 active:scale-[0.97] disabled:opacity-40"
                        >
                          {savingEditId === item.id ? "Saving…" : "Save"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setItemError(null);
                          }}
                          disabled={savingEditId === item.id}
                          className="rounded-md border border-hairline px-3 py-1.5 text-xs font-medium text-ink-body transition-editorial hover:bg-surface-raised hover:text-ink active:scale-[0.97] disabled:opacity-60"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className="quote-measure text-[15px] leading-relaxed text-ink-body">
                      {item.body}
                    </p>
                  )}

                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                    <span>
                      {isDiscord && item.author.username ? (
                        <Link
                          href={`/u/${encodeURIComponent(item.author.username)}`}
                          className="text-ink-body transition-editorial hover:text-ink hover:underline active:scale-[0.97]"
                        >
                          @{item.author.handle} ✓
                        </Link>
                      ) : isDiscord ? (
                        `@${item.author.handle} ✓`
                      ) : (
                        `${item.author.handle} (Guest)`
                      )}
                    </span>
                    {item.isOriginalPoster ? <span>· Original poster</span> : null}
                    {item.createdAt ? (
                      <span>
                        · <RelativeDate iso={item.createdAt} />
                      </span>
                    ) : null}
                    {item.isAuthor ? (
                      <>
                        <span aria-hidden="true">·</span>
                        {isConfirmingRemove ? (
                          <span className="animate-lore-enter inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleRemove(item.id)}
                              disabled={removingId === item.id}
                              className="font-medium text-danger transition-editorial hover:underline active:scale-[0.97] disabled:opacity-60"
                            >
                              {removingId === item.id ? "Removing…" : "Confirm remove"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingRemoveId(null)}
                              disabled={removingId === item.id}
                              className="text-ink-muted transition-editorial hover:text-ink active:scale-[0.97] disabled:opacity-60"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(item.id);
                                setEditBody(item.body);
                                setConfirmingRemoveId(null);
                                setItemError(null);
                              }}
                              className="text-ink-body transition-editorial hover:text-ink hover:underline active:scale-[0.97]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmingRemoveId(item.id);
                                setEditingId(null);
                                setItemError(null);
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
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section aria-label="Add a reflection" className="hairline-t pt-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <label htmlFor="new-reflection" className="text-sm font-medium text-ink">
              Add your reflection
            </label>
            <span
              className={`font-mono text-xs tabular ${
                body.length > MAX_REFLECTION_LENGTH ? "text-danger" : "text-ink-muted"
              }`}
            >
              {body.length} / {MAX_REFLECTION_LENGTH}
            </span>
          </div>

          <textarea
            id="new-reflection"
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={MAX_REFLECTION_LENGTH + 50}
            placeholder="Write what this scene meant to you…"
            className="w-full max-w-[62ch] rounded-md border border-hairline bg-surface px-3.5 py-3 text-sm leading-relaxed text-ink transition-editorial placeholder:text-ink-muted focus:border-accent"
          />

          <p className="max-w-[62ch] text-xs leading-relaxed text-ink-muted">
            You need either a Discord sign-in or an active guest pass to post a reflection.{" "}
            <Link
              href="/login"
              className="text-accent transition-editorial hover:underline active:scale-[0.97]"
            >
              Sign in or start a guest pass
            </Link>
            .
          </p>

          <RateLimitBanner error={error} className="max-w-[62ch]" />

          <div>
            <button
              type="submit"
              disabled={submitting || !body.trim() || body.length > MAX_REFLECTION_LENGTH}
              className="rounded-md bg-accent px-5 py-2 text-[13px] font-semibold text-accent-ink transition-editorial hover:opacity-90 active:scale-[0.97] disabled:opacity-40"
            >
              {submitting ? "Posting…" : "Post reflection"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
