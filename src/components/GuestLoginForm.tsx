"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  API_ROUTES,
  type ApiError,
  type GuestSessionRequest,
  type GuestSessionResponse,
} from "@/lib/types";
import { parseApiError } from "@/components/api-client";
import { RateLimitBanner } from "@/components/RateLimitBanner";

interface TurnstileRenderOptions {
  sitekey: string;
  theme?: "light" | "dark" | "auto";
  size?: "normal" | "flexible" | "compact";
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: (errorCode?: string) => void;
  "timeout-callback"?: () => void;
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string | undefined;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
    __lorefeltTurnstileOnLoad?: () => void;
  }
}

const TURNSTILE_SCRIPT_BASE = "https://challenges.cloudflare.com/turnstile/v0/api.js";
const BUILD_TIME_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";

let turnstileScriptPromise: Promise<TurnstileApi> | null = null;

/** Loads the explicit-render Cloudflare Turnstile script once per page session. */
function loadTurnstileScript(): Promise<TurnstileApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Turnstile can only load in the browser."));
  }
  if (window.turnstile?.render) {
    return Promise.resolve(window.turnstile);
  }
  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      turnstileScriptPromise = null;
      reject(new Error("Turnstile script timed out."));
    }, 15000);

    const finish = () => {
      if (settled) return;
      if (window.turnstile?.render) {
        settled = true;
        window.clearTimeout(timeoutId);
        resolve(window.turnstile);
      }
    };

    const fail = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      turnstileScriptPromise = null;
      reject(new Error("Failed to load Turnstile script."));
    };

    window.__lorefeltTurnstileOnLoad = finish;

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src^="${TURNSTILE_SCRIPT_BASE}"]`,
    );
    if (existing) {
      existing.addEventListener("load", finish, { once: true });
      existing.addEventListener("error", fail, { once: true });
      finish();
      return;
    }

    const script = document.createElement("script");
    script.src = `${TURNSTILE_SCRIPT_BASE}?render=explicit&onload=__lorefeltTurnstileOnLoad`;
    script.async = true;
    script.defer = true;
    script.addEventListener("load", finish, { once: true });
    script.addEventListener("error", fail, { once: true });
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

export function GuestLoginForm() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [siteKey, setSiteKey] = useState(BUILD_TIME_SITE_KEY);
  const [siteKeyLoaded, setSiteKeyLoaded] = useState(Boolean(BUILD_TIME_SITE_KEY));
  const [turnstileToken, setTurnstileToken] = useState("");
  const [widgetReady, setWidgetReady] = useState(false);
  const [widgetError, setWidgetError] = useState<string | null>(null);
  const [widgetAttempt, setWidgetAttempt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [confirmedName, setConfirmedName] = useState<string | null>(null);

  const widgetContainerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  // Fall back to runtime Worker configuration when build-time NEXT_PUBLIC_TURNSTILE_SITE_KEY is absent.
  useEffect(() => {
    if (BUILD_TIME_SITE_KEY) return;
    const controller = new AbortController();

    fetch(API_ROUTES.guestSession, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Failed to load Turnstile config");
        const data = (await response.json()) as { siteKey?: string | null };
        setSiteKey(data.siteKey?.trim() ?? "");
        setSiteKeyLoaded(true);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.warn("Unable to load Turnstile site key:", err);
        setSiteKeyLoaded(true);
        setWidgetError("Could not load human verification. Please refresh and try again.");
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const container = widgetContainerRef.current;
    if (!siteKey || !container) return;

    let cancelled = false;
    setWidgetReady(false);
    setWidgetError(null);
    setTurnstileToken("");

    loadTurnstileScript()
      .then((api) => {
        if (cancelled || !widgetContainerRef.current) return;
        if (widgetIdRef.current) {
          api.remove(widgetIdRef.current);
          widgetIdRef.current = null;
        }
        const widgetId = api.render(widgetContainerRef.current, {
          sitekey: siteKey,
          theme: "dark",
          size: "flexible",
          callback: (token) => {
            if (cancelled) return;
            setTurnstileToken(token);
            setWidgetError(null);
          },
          "expired-callback": () => {
            if (cancelled) return;
            setTurnstileToken("");
          },
          "timeout-callback": () => {
            if (cancelled) return;
            setTurnstileToken("");
          },
          "error-callback": () => {
            if (cancelled) return;
            setTurnstileToken("");
            setWidgetError("Human verification could not complete. Please retry.");
          },
        });
        widgetIdRef.current = widgetId ?? null;
        setWidgetReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        setWidgetError(
          "Could not load Cloudflare Turnstile. Check your connection or content blocker and retry.",
        );
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, widgetAttempt]);

  function handleRetryWidget() {
    setWidgetError(null);
    setTurnstileToken("");
    setWidgetAttempt((prev) => prev + 1);
  }

  const devBypassAllowed = siteKeyLoaded && !siteKey && process.env.NODE_ENV !== "production";
  const canSubmit =
    Boolean(displayName.trim()) &&
    !submitting &&
    (siteKey ? Boolean(turnstileToken) : devBypassAllowed);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed || submitting) return;

    if (siteKey && !turnstileToken) {
      setError({
        error: "Please complete the human verification check first.",
        code: "turnstile_failed",
      });
      return;
    }

    if (!siteKey && !devBypassAllowed) {
      setError({
        error: "Human verification is not configured right now.",
        code: "turnstile_failed",
      });
      return;
    }

    setSubmitting(true);
    setError(null);

    const payload: GuestSessionRequest = {
      displayName: trimmed,
      turnstileToken: siteKey ? turnstileToken : "dev-turnstile-bypass",
      honeypot,
    };

    try {
      const response = await fetch(API_ROUTES.guestSession, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const apiErr = await parseApiError(response);
        setError(apiErr);
        // Turnstile tokens are single-use; reset the widget so the user gets a fresh challenge.
        if (
          siteKey &&
          widgetIdRef.current &&
          (apiErr.code === "turnstile_failed" || apiErr.code === "server_error")
        ) {
          setTurnstileToken("");
          window.turnstile?.reset(widgetIdRef.current);
        }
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
          minLength={3}
          maxLength={24}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="e.g. wandering_scribe"
          className="w-full rounded-md border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink transition-editorial placeholder:text-ink-muted focus:border-accent"
        />
        <p className="text-xs text-ink-muted">
          3–24 lowercase letters, numbers, dashes, or underscores.
        </p>
      </div>

      {/* Cloudflare Turnstile widget container */}
      <div
        id="turnstile-widget-slot"
        data-turnstile-slot="true"
        className="space-y-2 rounded-md border border-hairline bg-surface px-3.5 py-3"
      >
        {!siteKeyLoaded ? (
          <p className="text-xs text-ink-muted">Loading human verification…</p>
        ) : siteKey ? (
          <>
            {!widgetReady && !widgetError ? (
              <p className="text-xs text-ink-muted">Loading Cloudflare Turnstile…</p>
            ) : null}
            <div ref={widgetContainerRef} className="min-h-[65px] w-full" />
            {widgetError ? (
              <div role="status" aria-live="polite" className="flex items-center justify-between gap-3">
                <p className="text-xs text-danger">{widgetError}</p>
                <button
                  type="button"
                  onClick={handleRetryWidget}
                  className="shrink-0 rounded border border-hairline px-2.5 py-1 text-xs font-medium text-ink-body transition-editorial hover:bg-surface-raised hover:text-ink"
                >
                  Retry
                </button>
              </div>
            ) : null}
          </>
        ) : devBypassAllowed ? (
          <p className="text-xs text-ink-muted">
            Human verification bypassed in local development (no site key configured).
          </p>
        ) : (
          <p role="status" aria-live="polite" className="text-xs text-danger">
            {widgetError ?? "Human verification is unavailable right now."}
          </p>
        )}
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
          disabled={!canSubmit}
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
