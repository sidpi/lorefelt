import { Suspense } from "react";
import type { Metadata } from "next";
import { API_ROUTES, type GameDetail } from "@/lib/types";
import { fetchServerApi } from "@/components/server-api";
import { SubmitComposer } from "@/components/SubmitComposer";

export const metadata: Metadata = {
  title: "Post a line",
  description: "Share a memorable video game line and why it stayed with you.",
  robots: { index: false, follow: false },
};

interface SubmitPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function SubmitContent({ searchParams }: SubmitPageProps) {
  const resolved = await searchParams;
  const gameParam = Array.isArray(resolved.game) ? resolved.game[0] : resolved.game;

  let initialGame = null;
  if (gameParam) {
    const gameRes = await fetchServerApi<GameDetail>(API_ROUTES.game(gameParam));
    if (gameRes.data) {
      initialGame = gameRes.data;
    }
  }

  return (
    <div className="mx-auto max-w-[720px] space-y-7">
      <header className="space-y-2">
        <h1 className="font-serif text-3xl tracking-[-0.5px] text-ink sm:text-[34px] sm:leading-[40px]">
          Share a line that stayed with you
        </h1>
        <p className="text-sm text-ink-muted">
          Choose a game, enter the exact quote, and optionally write why it mattered.
        </p>
      </header>

      <SubmitComposer initialGame={initialGame} />
    </div>
  );
}

export default function SubmitPage(props: SubmitPageProps) {
  return (
    <Suspense fallback={<div className="py-12 text-sm text-ink-muted">Loading composer…</div>}>
      <SubmitContent searchParams={props.searchParams} />
    </Suspense>
  );
}
