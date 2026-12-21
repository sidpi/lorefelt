import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Inter, JetBrains_Mono, Newsreader } from "next/font/google";
import { HeaderAuth } from "@/components/HeaderAuth";
import { HeaderNav } from "@/components/HeaderNav";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const newsreader = Newsreader({ subsets: ["latin"], variable: "--font-newsreader", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://lore.sidcandev.in"),
  title: { default: "Lorefelt", template: "%s — Lorefelt" },
  description: "The video game lines that stayed with you.",
  alternates: {
    canonical: "./",
  },
  openGraph: {
    type: "website",
    siteName: "Lorefelt",
    title: "Lorefelt",
    description: "The video game lines that stayed with you.",
    url: "https://lore.sidcandev.in",
    images: [{ url: "/logo.png", alt: "Lorefelt" }],
  },
  twitter: {
    card: "summary",
    title: "Lorefelt",
    description: "The video game lines that stayed with you.",
    images: ["/logo.png"],
  },
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Lorefelt",
  url: "https://lore.sidcandev.in",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${newsreader.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-canvas text-ink">
        <header className="hairline-b sticky top-0 z-10 bg-canvas/95 backdrop-blur">
          <div className="mx-auto max-w-5xl px-4 sm:px-5">
            <div className="flex h-14 items-center justify-between gap-3">
              <h1 className="whitespace-nowrap">
                <Link
                  href="/"
                  className="inline-flex items-center transition-editorial hover:opacity-85 active:scale-[0.98]"
                >
                  <img
                    src="/logo.png"
                    alt="Lorefelt"
                    width={143}
                    height={30}
                    decoding="async"
                    className="h-[26px] w-auto sm:h-[30px]"
                  />
                </Link>
              </h1>

              <HeaderNav variant="desktop" />

              <div className="flex shrink-0 items-center gap-2">
                <Suspense
                  fallback={
                    <span
                      aria-hidden="true"
                      className="inline-flex h-9 w-20 rounded-full border border-hairline bg-surface motion-safe:animate-pulse sm:w-32"
                    />
                  }
                >
                  <HeaderAuth />
                </Suspense>
                <Link
                  href="/submit"
                  className="inline-flex h-9 items-center whitespace-nowrap rounded-full bg-accent px-3 text-sm font-medium text-accent-ink transition-editorial hover:opacity-90 active:scale-[0.97]"
                >
                  Post a line
                </Link>
              </div>
            </div>

            <HeaderNav variant="mobile" />
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-5 sm:py-8">{children}</main>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />

        <footer className="hairline-t">
          <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 text-xs text-ink-muted sm:flex-row sm:items-end sm:justify-between sm:px-5">
            <div className="flex flex-col gap-1">
              <p>Game data and cover art provided by IGDB.</p>
              <p>Lorefelt is a fan archive. All dialogue belongs to its respective game and studio.</p>
            </div>
            <nav aria-label="Legal" className="flex items-center gap-4">
              <Link href="/terms" className="transition-editorial hover:text-ink">
                Terms of Service
              </Link>
              <Link href="/privacy" className="transition-editorial hover:text-ink">
                Privacy Policy
              </Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
