import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { GuestLoginForm } from "@/components/GuestLoginForm";
import { PendingSubmitButton } from "@/components/PendingSubmitButton";
import { resolveServerActor } from "@/lib/session";
import { signInWithDiscord, signOutAction } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in with Discord or continue as a guest on Lorefelt.",
  robots: { index: false, follow: false },
};

async function LoginContent() {
  const actor = await resolveServerActor();

  if (actor?.tier === "discord") {
    const initial = (actor.handle.trim().slice(0, 1) || "?").toUpperCase();

    return (
      <div className="mx-auto max-w-[640px] space-y-6 py-4">
        <header className="space-y-2">
          <h1 className="font-serif text-3xl tracking-[-0.5px] text-ink sm:text-[36px] sm:leading-[44px]">
            Signed in with Discord
          </h1>
          <p className="text-[15px] leading-relaxed text-ink-muted">
            Your account is active across feeds, bookmarks, and reflections.
          </p>
        </header>

        <section
          aria-label="Current Discord session"
          className="flex flex-col gap-6 rounded-md border border-hairline bg-surface p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-4 min-w-0">
            {actor.avatarUrl ? (
              <img
                src={actor.avatarUrl}
                alt=""
                width={48}
                height={48}
                decoding="async"
                className="h-12 w-12 shrink-0 rounded-full border border-hairline object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface-raised font-serif text-xl text-ink"
              >
                {initial}
              </span>
            )}

            <div className="min-w-0 space-y-0.5">
              <p className="truncate font-serif text-2xl text-ink">{actor.handle}</p>
              <p className="truncate font-mono text-xs text-ink-muted">
                {actor.username ? `@${actor.username}` : "Verified Discord member"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Link
              href="/profile"
              className="inline-flex h-9 items-center rounded-md border border-hairline px-3.5 text-sm font-medium text-ink-body transition-editorial hover:bg-surface-raised hover:text-ink active:scale-[0.98]"
            >
              Profile
            </Link>
            <Link
              href="/submit"
              className="inline-flex h-9 items-center rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink transition-editorial hover:opacity-90 active:scale-[0.98]"
            >
              Post a line
            </Link>
            <form action={signOutAction}>
              <PendingSubmitButton
                type="submit"
                pendingText="Signing out…"
                className="inline-flex h-9 items-center rounded-md border border-hairline px-3.5 text-sm font-medium text-ink-muted hover:bg-surface-raised hover:text-ink"
              >
                Sign out
              </PendingSubmitButton>
            </form>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[920px] space-y-10 py-4">
      <header className="space-y-2">
        <h1 className="font-serif text-3xl tracking-[-0.5px] text-ink sm:text-[36px] sm:leading-[44px]">
          Choose how you want to contribute
        </h1>
        <p className="max-w-[62ch] text-[15px] leading-relaxed text-ink-muted">
          Discord members get full library access, saved bookmarks, and stronger visibility in Top
          feeds. Guests can still share lines quickly with a display handle.
        </p>
      </header>

      {actor?.tier === "guest" ? (
        <section
          aria-label="Active guest pass"
          className="flex flex-col gap-4 rounded-md border border-hairline bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1">
            <p className="text-sm font-medium text-ink">
              Signed in as {actor.handle} (Guest)
            </p>
            <p className="text-xs text-ink-muted">
              Continue with Discord below anytime to upgrade your pass and save bookmarks.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Link
              href="/profile"
              className="inline-flex h-9 items-center rounded-md border border-hairline px-3.5 text-xs font-medium text-ink-body transition-editorial hover:bg-surface-raised hover:text-ink active:scale-[0.98]"
            >
              View profile
            </Link>
            <form action={signOutAction}>
              <PendingSubmitButton
                type="submit"
                pendingText="Signing out…"
                className="inline-flex h-9 items-center rounded-md border border-hairline px-3.5 text-xs font-medium text-ink-muted hover:bg-surface-raised hover:text-ink"
              >
                End guest pass
              </PendingSubmitButton>
            </form>
          </div>
        </section>
      ) : null}

      <div className="grid gap-10 md:grid-cols-[1fr_1px_1fr] md:gap-14">
        <section aria-label="Sign in with Discord" className="space-y-4">
          <h2 className="font-serif text-[26px] font-medium leading-[32px] text-ink">
            Sign in with Discord
          </h2>
          <p className="text-sm text-accent">Recommended for regular contributors.</p>

          <ul className="space-y-2.5 text-sm leading-relaxed text-ink-body">
            <li>• Verified handle beside every quote and reflection</li>
            <li>• Stronger standing in Top and Trending feeds</li>
            <li>• Persistent bookmarks and personal quote archive</li>
            <li>• Search the live game catalog for missing titles</li>
          </ul>

          <div className="pt-2">
            <form action={signInWithDiscord}>
              <PendingSubmitButton
                type="submit"
                pendingText="Connecting…"
                className="inline-flex items-center gap-2.5 rounded-md bg-accent px-5 py-3 text-sm font-semibold text-accent-ink hover:opacity-90"
              >
                Continue with Discord
              </PendingSubmitButton>
            </form>
          </div>
        </section>

        <div aria-hidden="true" className="hidden bg-hairline md:block" />

        <section aria-label="Continue as a guest" className="space-y-4">
          <h2 className="font-serif text-[26px] font-medium leading-[32px] text-ink">
            Continue as a guest
          </h2>
          <p className="text-sm leading-relaxed text-ink-muted">
            Pick a handle to publish right away. Guest posts have daily posting limits to prevent
            spam, and votes from Discord members count more heavily in Top.
          </p>

          <GuestLoginForm />
        </section>
      </div>

      <p className="hairline-t pt-6 text-xs leading-relaxed text-ink-muted">
        By continuing, you agree to the{" "}
        <Link
          href="/terms"
          className="text-ink underline decoration-hairline underline-offset-4 transition-editorial hover:text-accent focus-visible:text-accent"
        >
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link
          href="/privacy"
          className="text-ink underline decoration-hairline underline-offset-4 transition-editorial hover:text-accent focus-visible:text-accent"
        >
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="py-12 text-sm text-ink-muted">Loading sign-in…</div>}>
      <LoginContent />
    </Suspense>
  );
}
