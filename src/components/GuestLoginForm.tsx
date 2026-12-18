"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  API_ROUTES,
  type ApiError,
  type GuestSessionRequest,
  type GuestSessionResponse,
} from "@/lib/types";
import { parseApiError } from "@/components/api-client";
import { RateLimitBanner } from "@/components/RateLimitBanner";

export function GuestLoginForm() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [confirmedName, setConfirmedName] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    setError(null);

    const payload: GuestSessionRequest = {
      displayName: trimmed,
      turnstileToken: turnstileToken || "pending-turnstile-token",
      honeypot,
    };

    try {
      const response = await fetch(API_ROUTES.guestSession, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        setError(await parseApiError(response));
        return;
      }

      const data = (await response.json()) as GuestSessionResponse;
      setConfirmedName(data.displayName);
      router.push("/submit");
      router.refresh();
    } catch {
      setError({
        error: "Could not start a guest pass right now.",
        code: "server_error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="guest-display-name" className="block text-[13px] font-medium text-ink">
          Guest display handle
        </label>
        <input
          id="guest-display-name"
          name="displayName"
          type="text"
          required
          minLength={2}
          maxLength={32}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="e.g. wandering_scribe"
          className="w-full rounded-md border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink transition-editorial placeholder:text-ink-muted focus:border-accent"
        />
      </div>

      {/* Turnstile verification slot for Cloudflare widget mounting */}
      <div
        id="turnstile-widget-slot"
        data-turnstile-slot="true"
        className="flex items-center justify-between gap-3 rounded-md border border-hairline bg-surface px-3.5 py-2.5"
      >
        <label className="flex items-center gap-2 text-[13px] font-medium text-ink-body">
          <input
            type="checkbox"
            checked={Boolean(turnstileToken)}
            onChange={(e) =>
              setTurnstileToken(e.target.checked ? "turnstile-verified-placeholder" : "")
            }
            className="h-4 w-4 rounded border-hairline bg-surface accent-accent"
          />
          <span>{turnstileToken ? "Human check verified" : "Verify you are human"}</span>
        </label>
        <span className="font-mono text-[11px] text-ink-muted">Cloudflare Turnstile</span>
      </div>

      {/* Hidden honeypot field; legitimate users never see or fill this */}
      <div aria-hidden="true" className="sr-only">
        <label htmlFor="guest-website">Leave this field empty</label>
        <input
          id="guest-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      <RateLimitBanner error={error} />

      {confirmedName ? (
        <p role="status" aria-live="polite" className="animate-lore-fade text-xs text-accent">
          Guest pass active for {confirmedName}. Redirecting…
        </p>
      ) : null}

      <div>
        <button
          type="submit"
          disabled={submitting || !displayName.trim()}
          className="rounded-md border border-hairline px-4 py-2.5 text-sm font-medium text-ink transition-editorial hover:bg-surface-raised active:scale-[0.98] disabled:opacity-40"
        >
          {submitting ? "Starting pass…" : "Enter as guest"}
        </button>
      </div>

      <p className="text-xs text-ink-muted">
        You can connect Discord later to claim your guest posts.
      </p>
    </form>
  );
}
