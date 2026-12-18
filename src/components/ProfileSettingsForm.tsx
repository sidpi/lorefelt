"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  API_ROUTES,
  type AccountSettings,
  type ApiError,
  type UpdateAccountRequest,
} from "@/lib/types";
import { parseApiError } from "@/components/api-client";
import { PendingSubmitButton } from "@/components/PendingSubmitButton";
import { RateLimitBanner } from "@/components/RateLimitBanner";

interface ProfileSettingsFormProps {
  settings: AccountSettings;
  refreshAction: () => Promise<void>;
}

const MAX_DISPLAY_NAME = 40;
const MAX_BIO = 280;

export function ProfileSettingsForm({
  settings,
  refreshAction,
}: ProfileSettingsFormProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(settings.displayName);
  const [bio, setBio] = useState(settings.bio ?? "");
  const [displayNameCustomized, setDisplayNameCustomized] = useState(
    settings.displayNameCustomized,
  );
  const [hideSpoilers, setHideSpoilers] = useState(settings.hideSpoilers);

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingSpoilers, setSavingSpoilers] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  const trimmedName = displayName.trim();
  const trimmedBio = bio.trim();

  async function submitAccountPatch(
    payload: UpdateAccountRequest,
    successText: string,
  ) {
    setSavingProfile(true);
    setError(null);
    setStatusMessage(null);

    try {
      const response = await fetch(API_ROUTES.account, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        setError(await parseApiError(response));
        return;
      }

      const updated = (await response.json()) as AccountSettings;
      setDisplayName(updated.displayName);
      setBio(updated.bio ?? "");
      setDisplayNameCustomized(updated.displayNameCustomized);
      setHideSpoilers(updated.hideSpoilers);
      setStatusMessage(successText);
      router.refresh();
    } catch {
      setError({
        error: "Could not update your profile settings right now.",
        code: "server_error",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleProfileSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (savingProfile || trimmedName.length < 2 || trimmedName.length > MAX_DISPLAY_NAME) {
      return;
    }
    if (trimmedBio.length > MAX_BIO) return;

    await submitAccountPatch(
      {
        displayName: trimmedName,
        bio: trimmedBio ? trimmedBio : null,
      },
      "Profile details saved.",
    );
  }

  async function handleResetDisplayName() {
    if (savingProfile) return;
    await submitAccountPatch(
      { resetDisplayName: true },
      "Display name reset to your Discord name.",
    );
  }

  async function handleSpoilerPreference(nextHide: boolean) {
    if (savingSpoilers || nextHide === hideSpoilers) return;
    const previousHide = hideSpoilers;
    setHideSpoilers(nextHide);
    setSavingSpoilers(true);
    setError(null);
    setStatusMessage(null);

    try {
      const response = await fetch(API_ROUTES.spoilerPreference, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spoilers: nextHide ? "hide" : "show" }),
      });

      if (!response.ok) {
        setHideSpoilers(previousHide);
        setError(await parseApiError(response));
        return;
      }

      setStatusMessage(
        nextHide
          ? "Late-game spoilers will stay hidden by default."
          : "Late-game spoilers will show by default.",
      );
      router.refresh();
    } catch {
      setHideSpoilers(previousHide);
      setError({
        error: "Could not save your spoiler preference right now.",
        code: "server_error",
      });
    } finally {
      setSavingSpoilers(false);
    }
  }

  async function handleDeleteAccount() {
    if (deleting) return;
    setDeleting(true);
    setError(null);
    setStatusMessage(null);

    try {
      const response = await fetch(API_ROUTES.account, {
        method: "DELETE",
      });

      if (!response.ok) {
        setError(await parseApiError(response));
        setDeleting(false);
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError({
        error: "Could not delete your account right now.",
        code: "server_error",
      });
      setDeleting(false);
    }
  }

  return (
    <div>
      <div aria-live="polite">
        {(error || statusMessage) ? (
          <div className="animate-lore-enter space-y-2 pb-6">
            <RateLimitBanner error={error} />
            {statusMessage ? (
              <p role="status" className="text-xs text-accent">
                {statusMessage}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="divide-y divide-hairline">
        <section aria-labelledby="settings-identity-heading" className="py-7 first:pt-2">
        <div className="space-y-1">
          <h2 id="settings-identity-heading" className="font-serif text-xl text-ink">
            Contributor profile
          </h2>
          <p className="text-xs text-ink-muted">
            Shown on your public archive and beside lines you share.
          </p>
        </div>

        <form onSubmit={handleProfileSubmit} className="mt-5 max-w-[540px] space-y-5">
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor="settings-display-name" className="text-[13px] font-medium text-ink">
                Display name
              </label>
              {displayNameCustomized ? (
                <button
                  type="button"
                  disabled={savingProfile}
                  onClick={handleResetDisplayName}
                  className="text-xs text-ink-muted underline-offset-4 transition-editorial hover:text-ink hover:underline active:scale-[0.97] disabled:opacity-40"
                >
                  Reset to Discord name
                </button>
              ) : null}
            </div>
            <input
              id="settings-display-name"
              name="displayName"
              type="text"
              required
              minLength={2}
              maxLength={MAX_DISPLAY_NAME}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-md border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink transition-editorial placeholder:text-ink-muted focus:border-accent"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor="settings-bio" className="text-[13px] font-medium text-ink">
                Short bio <span className="font-normal text-ink-muted">(optional)</span>
              </label>
              <span
                className={`font-mono text-xs tabular ${
                  bio.length > MAX_BIO ? "text-danger" : "text-ink-muted"
                }`}
              >
                {bio.length} / {MAX_BIO}
              </span>
            </div>
            <textarea
              id="settings-bio"
              name="bio"
              rows={2}
              maxLength={MAX_BIO}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="A brief note about the worlds or writing you return to."
              className="w-full resize-none rounded-md border border-hairline bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-ink transition-editorial placeholder:text-ink-muted focus:border-accent"
            />
          </div>

          <div>
            <button
              type="submit"
              disabled={savingProfile || trimmedName.length < 2 || bio.length > MAX_BIO}
              className="inline-flex h-9 items-center rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink transition-editorial hover:opacity-90 active:scale-[0.97] disabled:opacity-40"
            >
              {savingProfile ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </section>

      <section aria-labelledby="settings-discord-heading" className="py-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 id="settings-discord-heading" className="font-serif text-xl text-ink">
              Discord profile sync
            </h2>
            <p className="text-xs text-ink-muted">
              Signed in as <span className="font-mono text-ink-body">@{settings.username}</span>.
              Refresh to pull your latest Discord handle and avatar.
            </p>
          </div>

          <form action={refreshAction} className="shrink-0">
            <PendingSubmitButton
              type="submit"
              pendingText="Refreshing…"
              className="inline-flex h-9 items-center whitespace-nowrap rounded-md border border-hairline px-3.5 text-xs font-medium text-ink-body hover:bg-surface hover:text-ink"
            >
              Refresh Discord name &amp; avatar
            </PendingSubmitButton>
          </form>
        </div>
      </section>

      <section aria-labelledby="settings-spoilers-heading" className="py-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 id="settings-spoilers-heading" className="font-serif text-xl text-ink">
              Default spoiler behavior
            </h2>
            <p className="text-xs text-ink-muted">
              Applies across feeds, game pages, and contributor archives unless overridden.
            </p>
          </div>

          <div
            role="group"
            aria-label="Default spoiler behavior"
            className="inline-flex shrink-0 divide-x divide-hairline overflow-hidden rounded-md border border-hairline bg-canvas"
          >
            <button
              type="button"
              disabled={savingSpoilers}
              aria-pressed={hideSpoilers}
              onClick={() => handleSpoilerPreference(true)}
              className={`px-3 py-2 text-xs font-medium transition-editorial active:scale-[0.98] ${
                hideSpoilers
                  ? "bg-surface-raised text-ink"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Hide late-game spoilers
            </button>
            <button
              type="button"
              disabled={savingSpoilers}
              aria-pressed={!hideSpoilers}
              onClick={() => handleSpoilerPreference(false)}
              className={`px-3 py-2 text-xs font-medium transition-editorial active:scale-[0.98] ${
                !hideSpoilers
                  ? "bg-surface-raised text-ink"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Show all
            </button>
          </div>
        </div>
      </section>

      <section aria-labelledby="settings-privacy-heading" className="py-7">
        <div className="space-y-4">
          <div className="space-y-1">
            <h2 id="settings-privacy-heading" className="font-serif text-xl text-ink">
              Archive &amp; privacy
            </h2>
            <p className="text-xs text-ink-muted">
              Download your lines, reflections, and bookmarks as JSON, or permanently delete your
              account.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={API_ROUTES.accountExport}
              download
              className="inline-flex h-9 items-center rounded-md border border-hairline px-3.5 text-xs font-medium text-ink-body transition-editorial hover:bg-surface hover:text-ink active:scale-[0.97]"
            >
              Export archive (.json)
            </a>

            {!confirmingDelete ? (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="inline-flex h-9 items-center rounded-md border border-danger/40 px-3.5 text-xs font-medium text-danger transition-editorial hover:bg-surface active:scale-[0.97]"
              >
                Delete account
              </button>
            ) : null}
          </div>

          {confirmingDelete ? (
            <div className="animate-lore-enter max-w-[540px] space-y-3 rounded-md border border-danger/40 bg-surface p-4">
              <p className="text-xs leading-relaxed text-ink-body">
                This permanently removes your account, shared quotes, reflections, votes, and
                bookmarks. This action cannot be undone.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteAccount}
                  className="inline-flex h-9 items-center rounded-md border border-danger bg-surface-raised px-3.5 text-xs font-semibold text-danger transition-editorial hover:opacity-90 active:scale-[0.97] disabled:opacity-40"
                >
                  {deleting ? "Deleting…" : "Confirm permanent deletion"}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmingDelete(false)}
                  className="inline-flex h-9 items-center rounded-md border border-hairline px-3 text-xs font-medium text-ink-muted transition-editorial hover:text-ink active:scale-[0.97] disabled:opacity-40"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </section>
      </div>
    </div>
  );
}
