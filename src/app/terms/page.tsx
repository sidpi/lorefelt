import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms of Service for using Lorefelt.",
};

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-8 py-2">
      <header className="space-y-2 hairline-b pb-6">
        <h1 className="font-serif text-3xl tracking-tight text-ink sm:text-[36px] sm:leading-[44px]">
          Terms of Service
        </h1>
        <p className="text-sm text-ink-muted">Last updated: December 18, 2026</p>
      </header>

      <div className="space-y-7 text-[15px] leading-relaxed text-ink-body">
        <section className="space-y-2">
          <h2 className="font-serif text-xl font-medium text-ink">1. About Lorefelt</h2>
          <p>
            Lorefelt (available at{" "}
            <Link href="/" className="text-ink underline decoration-hairline underline-offset-4 hover:text-accent">
              lore.sidcandev.in
            </Link>
            ) is a community archive for sharing memorable video game dialogue lines and personal
            reflections. By accessing or contributing to Lorefelt, you agree to these Terms of
            Service and our{" "}
            <Link
              href="/privacy"
              className="text-ink underline decoration-hairline underline-offset-4 hover:text-accent"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-medium text-ink">2. Accounts and Guest Access</h2>
          <p>
            You may browse Lorefelt without an account, sign in using Discord OAuth, or create a
            temporary guest session using a display handle. You are responsible for activity under
            your session and must not impersonate other people, evade rate limits, bypass
            human-verification checks, or submit automated spam.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-medium text-ink">3. Community Contributions</h2>
          <p>
            When you submit a dialogue quote, context note, tag, or reflection, you grant Lorefelt a
            non-exclusive, worldwide, royalty-free license to host, display, format, and index that
            submission as part of the archive.
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Mark late-game or major story reveals as spoilers before posting.</li>
            <li>Keep submissions relevant to video games and respectful toward other contributors.</li>
            <li>Do not post harassment, hate speech, doxxing, malware links, or illegal content.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-medium text-ink">4. Intellectual Property</h2>
          <p>
            All quoted video game dialogue, character names, titles, and cover artwork belong to
            their respective studios, publishers, and rights holders and are referenced for
            commentary, appreciation, and archival discussion. Game metadata and cover art are
            provided by IGDB.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-medium text-ink">5. Moderation and Availability</h2>
          <p>
            We may moderate, hide, re-tag, or remove any submission, and suspend or block accounts or
            guest sessions that violate these terms or abuse platform resources. Lorefelt is
            provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis without
            warranties of uninterrupted availability.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-medium text-ink">6. Changes and Contact</h2>
          <p>
            We may update these terms as Lorefelt evolves; continued use after updates constitutes
            acceptance. For moderation inquiries, copyright concerns, or questions, please open an
            issue on the{" "}
            <a
              href="https://github.com/sidpi/lorefelt/issues"
              target="_blank"
              rel="noreferrer"
              className="text-ink underline decoration-hairline underline-offset-4 hover:text-accent"
            >
              Lorefelt GitHub repository
            </a>
            .
          </p>
        </section>
      </div>
    </article>
  );
}
