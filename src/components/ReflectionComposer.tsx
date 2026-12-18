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
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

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
        setReflections((prev) => [...prev, data.reflection!]);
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

        {reflections.length === 0 ? (
          <p className="text-sm text-ink-muted">
            No reflections yet. Share why this line stayed with you.
          </p>
        ) : (
          <div className="divide-y divide-hairline">
            {reflections.map((item) => {
              const isDiscord = item.author.tier === "discord";
              return (
                <article key={item.id} className="py-5 first:pt-0">
                  <p className="quote-measure text-[15px] leading-relaxed text-ink-body">
                    {item.body}
                  </p>
                  <p className="mt-2 text-xs text-ink-muted">
                    {isDiscord ? `@${item.author.handle} ✓` : `${item.author.handle} (Guest)`}
                    {item.isOriginalPoster ? " · Original poster" : ""}
                    {item.createdAt ? (
                      <>
                        {" "}
                        · <RelativeDate iso={item.createdAt} />
                      </>
                    ) : null}
                  </p>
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
            className="w-full max-w-[62ch] rounded-md border border-hairline bg-surface px-3.5 py-3 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent"
          />

          <p className="max-w-[62ch] text-xs leading-relaxed text-ink-muted">
            You need either a Discord sign-in or an active guest pass to post a reflection.{" "}
            <Link href="/login" className="text-accent hover:underline">
              Sign in or start a guest pass
            </Link>
            .
          </p>

          <RateLimitBanner error={error} className="max-w-[62ch]" />

          <div>
            <button
              type="submit"
              disabled={submitting || !body.trim() || body.length > MAX_REFLECTION_LENGTH}
              className="rounded-md bg-accent px-5 py-2 text-[13px] font-semibold text-accent-ink disabled:opacity-40"
            >
              {submitting ? "Posting…" : "Post reflection"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
