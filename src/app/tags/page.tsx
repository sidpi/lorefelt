import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { API_ROUTES, type Tag } from "@/lib/types";
import { fetchServerApi } from "@/components/server-api";
import { RateLimitBanner } from "@/components/RateLimitBanner";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tags",
  description: "Browse moods and moments across Lorefelt.",
};

interface TagWithCount extends Tag {
  quoteCount?: number;
}

interface TagsIndexResponse {
  items: TagWithCount[];
}

async function TagsIndexContent() {
  const result = await fetchServerApi<TagsIndexResponse>(API_ROUTES.tags);
  const tags = result.data?.items ?? [];

  return (
    <div className="space-y-8">
      <header className="space-y-2 hairline-b pb-6">
        <h1 className="font-serif text-3xl tracking-tight text-ink">Moods &amp; moments</h1>
        <p className="max-w-[62ch] text-sm text-ink-muted">
          Filter the dialogue stream by tone, scene type, or feeling.
        </p>
      </header>

      {result.error ? <RateLimitBanner error={result.error} /> : null}

      {tags.length === 0 ? (
        <div className="py-8">
          <p className="font-serif text-xl text-ink">No tags indexed yet.</p>
          <p className="mt-2 max-w-[52ch] text-sm text-ink-muted">
            {result.error
              ? "Tags will appear here once the catalog service is available."
              : "Tags are created as contributors annotate lines."}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-hairline max-w-xl">
          {tags.map((tag) => (
            <li key={tag.slug}>
              <Link
                href={`/?tag=${encodeURIComponent(tag.slug)}`}
                className="group flex items-baseline justify-between gap-4 py-3.5 transition-editorial duration-150 hover:bg-surface/60 active:bg-surface-raised"
              >
                <div>
                  <span className="text-sm font-medium text-ink transition-editorial group-hover:text-ink-body">
                    {tag.name}
                  </span>
                  {tag.slug && tag.name.toLowerCase() !== tag.slug.toLowerCase() ? (
                    <span className="ml-2 text-xs text-ink-muted">{tag.slug}</span>
                  ) : null}
                </div>
                {typeof tag.quoteCount === "number" ? (
                  <span className="font-mono text-xs text-ink-muted tabular transition-editorial group-hover:text-ink-body">
                    {tag.quoteCount} {tag.quoteCount === 1 ? "line" : "lines"}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function TagsPage() {
  return (
    <Suspense fallback={<div className="py-12 text-sm text-ink-muted">Loading tags…</div>}>
      <TagsIndexContent />
    </Suspense>
  );
}
