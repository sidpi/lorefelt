import type { Metadata } from "next";
import { GuestLoginForm } from "@/components/GuestLoginForm";
import { signInWithDiscord } from "./actions";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in with Discord or continue as a guest on Lorefelt.",
};

export default function LoginPage() {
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

      <div className="grid gap-10 md:grid-cols-[1fr_1px_1fr] md:gap-14">
        <section aria-label="Sign in with Discord" className="space-y-4">
          <h2 className="font-serif text-[26px] font-medium leading-[32px] text-ink">Sign in with Discord</h2>
          <p className="text-sm text-accent">Recommended for regular contributors.</p>

          <ul className="space-y-2.5 text-sm leading-relaxed text-ink-body">
            <li>• Verified handle beside every quote and reflection</li>
            <li>• Stronger standing in Top and Trending feeds</li>
            <li>• Persistent bookmarks and personal quote archive</li>
            <li>• Search the live game catalog for missing titles</li>
          </ul>

          <div className="pt-2">
            <form action={signInWithDiscord}>
              <button
                type="submit"
                className="inline-flex items-center gap-2.5 rounded-md bg-accent px-5 py-3 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90"
              >
                Continue with Discord
              </button>
            </form>
          </div>
        </section>

        <div aria-hidden="true" className="hidden bg-hairline md:block" />

        <section aria-label="Continue as a guest" className="space-y-4">
          <h2 className="font-serif text-[26px] font-medium leading-[32px] text-ink">Continue as a guest</h2>
          <p className="text-sm leading-relaxed text-ink-muted">
            Pick a handle to publish right away. Guest posts have daily posting limits to prevent
            spam, and votes from Discord members count more heavily in Top.
          </p>

          <GuestLoginForm />
        </section>
      </div>
    </div>
  );
}
