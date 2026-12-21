import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { API_ROUTES, type DialogueDetail } from "@/lib/types";
import { resolveSpoilerDefault } from "@/lib/session";
import { fetchServerApi } from "@/components/server-api";
import { igdbCoverUrl } from "@/components/api-client";
import { DialogueDetailView } from "@/components/DialogueDetailView";
import { RateLimitBanner } from "@/components/RateLimitBanner";
import { ReflectionComposer } from "@/components/ReflectionComposer";

export const dynamic = "force-dynamic";

interface QuoteDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: QuoteDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const canonical = `/quotes/${encodeURIComponent(id)}`;
  const { data: dialogue } = await fetchServerApi<DialogueDetail>(API_ROUTES.dialogue(id));

  if (!dialogue) {
    return {
      title: "Dialogue",
      alternates: { canonical },
      robots: { index: false, follow: false },
    };
  }

  const title = dialogue.characterName
    ? `${dialogue.characterName} — ${dialogue.game.name}`
    : `${dialogue.game.name} quote`;

  const trimmedQuote = dialogue.quoteText.trim();
  const snippet =
    trimmedQuote.length > 150 ? `${trimmedQuote.slice(0, 149)}…` : trimmedQuote;
  const description = dialogue.isSpoiler
    ? `A spoiler-marked line from ${dialogue.game.name} on Lorefelt.`
    : `"${snippet}"${dialogue.characterName ? ` — ${dialogue.characterName}` : ""} (${dialogue.game.name})`;

  const coverUrl = igdbCoverUrl(dialogue.game.coverImageId);

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      type: "article",
      url: canonical,
      ...(coverUrl ? { images: [{ url: coverUrl, alt: `${dialogue.game.name} cover art` }] } : {}),
    },
    twitter: {
      card: coverUrl ? "summary_large_image" : "summary",
      title,
      description,
      ...(coverUrl ? { images: [coverUrl] } : {}),
    },
  };
}

async function QuoteDetailContent({ params }: QuoteDetailPageProps) {
  const { id } = await params;
  const [result, spoilers] = await Promise.all([
    fetchServerApi<DialogueDetail>(API_ROUTES.dialogue(id)),
    resolveSpoilerDefault(),
  ]);
  const dialogue = result.data;

  if (!dialogue) {
    return (
      <div className="space-y-6 py-8">
        <p className="text-xs text-ink-muted">
          <Link href="/" className="hover:text-ink">
            Feed
          </Link>{" "}
          / Line
        </p>
        <h1 className="font-serif text-3xl text-ink">Line not available</h1>
        <RateLimitBanner error={result.error} />
        <p className="max-w-[52ch] text-sm text-ink-muted">
          This quote could not be loaded right now. It may have been removed, or the data
          service may still be starting up.
        </p>
        <div>
          <Link
            href="/"
            className="inline-flex rounded-md border border-hairline px-4 py-2 text-xs font-medium text-ink-body hover:text-ink"
          >
            Return to feed
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <DialogueDetailView dialogue={dialogue} defaultRevealSpoilers={spoilers === "show"} />
      <ReflectionComposer
        dialogueId={dialogue.id}
        initialReflections={dialogue.reflections}
      />
    </div>
  );
}

export default function QuoteDetailPage(props: QuoteDetailPageProps) {
  return (
    <Suspense fallback={<div className="py-12 text-sm text-ink-muted">Loading line…</div>}>
      <QuoteDetailContent params={props.params} />
    </Suspense>
  );
}
