export default function GamesLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading games">
      <header aria-hidden="true" className="space-y-2 hairline-b pb-6">
        <div className="h-9 w-32 rounded bg-surface motion-safe:animate-pulse" />
        <div className="h-4 w-72 max-w-full rounded bg-surface motion-safe:animate-pulse" />
      </header>

      <ul aria-hidden="true" className="divide-y divide-hairline">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((row) => (
          <li key={row} className="flex items-center justify-between gap-4 py-4">
            <div className="flex min-w-0 items-center gap-4">
              <div className="h-16 w-12 shrink-0 rounded border border-hairline bg-surface motion-safe:animate-pulse" />
              <div className="min-w-0 space-y-2">
                <div className="h-5 w-48 max-w-full rounded bg-surface motion-safe:animate-pulse" />
                <div className="h-3.5 w-20 rounded bg-surface motion-safe:animate-pulse" />
              </div>
            </div>
            <div className="h-4 w-16 shrink-0 rounded bg-surface motion-safe:animate-pulse" />
          </li>
        ))}
      </ul>
    </div>
  );
}
