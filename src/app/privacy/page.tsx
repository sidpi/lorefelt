import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Privacy Policy describing what data Lorefelt collects and how it is used.",
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-8 py-2">
      <header className="space-y-2 hairline-b pb-6">
        <h1 className="font-serif text-3xl tracking-tight text-ink sm:text-[36px] sm:leading-[44px]">
          Privacy Policy
        </h1>
        <p className="text-sm text-ink-muted">Last updated: December 18, 2026</p>
      </header>

      <div className="space-y-7 text-[15px] leading-relaxed text-ink-body">
        <section className="space-y-2">
          <h2 className="font-serif text-xl font-medium text-ink">1. Information We Collect</h2>
          <p>Lorefelt collects only the minimum information needed to run the community archive:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-medium text-ink">Discord Sign-In:</strong> We request only
              Discord&apos;s <code className="font-mono text-xs text-ink">identify</code> scope. We
              store your Discord user ID, username, display name, avatar URL, and sign-in
              timestamps. We do not request your email address or server list.
            </li>
            <li>
              <strong className="font-medium text-ink">Guest Sessions:</strong> When you post as a
              guest, we store your chosen display handle along with one-way salted cryptographic
              hashes of your IP address and browser user-agent string solely for rate limiting and
              spam prevention.
            </li>
            <li>
              <strong className="font-medium text-ink">Submitted Content:</strong> Quotes,
              character names, scene notes, spoiler flags, reflections, tags, votes, bookmarks, and
              reports you create are stored in our database. Published quotes and reflections appear
              publicly alongside your display handle.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-medium text-ink">2. Cookies</h2>
          <p>
            Lorefelt uses strictly necessary HTTP-only session cookies (for Discord authentication
            via Auth.js and the <code className="font-mono text-xs text-ink">lorefelt_guest</code>{" "}
            cookie for temporary guest sessions). We do not use advertising cookies or third-party
            analytics trackers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-medium text-ink">3. Infrastructure &amp; Third Parties</h2>
          <p>To operate the service safely and reliably, requests pass through:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-medium text-ink">Cloudflare Workers &amp; D1:</strong>{" "}
              Application hosting, edge routing, and primary database storage.
            </li>
            <li>
              <strong className="font-medium text-ink">Cloudflare Turnstile:</strong> Automated bot
              verification during guest session creation.
            </li>
            <li>
              <strong className="font-medium text-ink">Upstash Redis:</strong> Short-lived sliding
              rate-limit counters and game lookup caching.
            </li>
            <li>
              <strong className="font-medium text-ink">IGDB:</strong> Game titles, release years,
              genres, and cover artwork.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-medium text-ink">4. Data Retention &amp; Deletion</h2>
          <p>
            Guest sessions expire automatically, and rate-limit counters in Redis expire on short
            sliding windows. Discord profile records and community contributions remain while your
            submissions are part of the archive or until you request removal.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-medium text-ink">5. Contact &amp; Requests</h2>
          <p>
            To request account or submission removal, or if you have questions about this policy,
            please open an issue in the{" "}
            <a
              href="https://github.com/sidpi/lorefelt/issues"
              target="_blank"
              rel="noreferrer"
              className="text-ink underline decoration-hairline underline-offset-4 hover:text-accent"
            >
              Lorefelt GitHub repository
            </a>
            . See also our{" "}
            <Link
              href="/terms"
              className="text-ink underline decoration-hairline underline-offset-4 hover:text-accent"
            >
              Terms of Service
            </Link>
            .
          </p>
        </section>
      </div>
    </article>
  );
}
