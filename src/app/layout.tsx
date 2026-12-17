import type { Metadata } from "next";
import Link from "next/link";
import { Inter, JetBrains_Mono, Newsreader } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const newsreader = Newsreader({ subsets: ["latin"], variable: "--font-newsreader", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Lorefelt", template: "%s — Lorefelt" },
  description: "The video game lines that stayed with you.",
};

const NAV = [
  { href: "/", label: "Feed" },
  { href: "/games", label: "Games" },
  { href: "/tags", label: "Tags" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${newsreader.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-canvas text-ink">
        <header className="hairline-b sticky top-0 z-10 bg-canvas/95 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center gap-6 px-5 py-4">
            <Link href="/" className="font-serif text-xl tracking-tight">
              Lorefelt
            </Link>
            <nav className="flex items-center gap-5 text-sm text-ink-muted">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} className="hover:text-ink">
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-3 text-sm">
              <Link
                href="/login"
                className="rounded-full border border-hairline px-3 py-1.5 text-ink-body hover:text-ink"
              >
                Sign in with Discord
              </Link>
              <Link
                href="/submit"
                className="rounded-full bg-accent px-3 py-1.5 font-medium text-accent-ink"
              >
                Post a line
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">{children}</main>

        <footer className="hairline-t">
          <div className="mx-auto flex max-w-5xl flex-col gap-1 px-5 py-6 text-xs text-ink-muted">
            <p>Game data and cover art provided by IGDB.</p>
            <p>Lorefelt is a fan archive. All dialogue belongs to its respective game and studio.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
