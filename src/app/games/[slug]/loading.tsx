export default function GameDetailLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading game">
      <section
        aria-hidden="true"
        className="flex flex-col items-start gap-7 hairline-b pb-8 sm:flex-row sm:items-center sm:gap-12"
      >
        <div className="h-[240px] w-[180px] shrink-0 rounded border border-hairline bg-surface motion-safe:animate-pulse" />

        <div className="min-w-0 flex-1 space-y-3.5">
          <div className="h-4 w-36 rounded bg-surface motion-safe:animate-pulse" />
          <div className="h-10 w-72 max-w-full rounded bg-surface motion-safe:animate-pulse" />
          <div className="h-4 w-56 max-w-full rounded bg-surface motion-safe:animate-pulse" />
          <div className="pt-1">
            <div className="h-9 w-44 rounded-md border border-hairline bg-surface motion-safe:animate-pulse" />
          </div>
        </div>
      </section>

      <div
        aria-hidden="true"
        className="flex flex-wrap items-center justify-between gap-4 hairline-b pb-3"
      >
        <div className="flex flex-wrap items-center gap-6">
          <div className="h-5 w-10 rounded bg-surface motion-safe:animate-pulse" />
          <div className="h-5 w-16 rounded bg-surface motion-safe:animate-pulse" />
          <div className="h-5 w-14 rounded bg-surface motion-safe:animate-pulse" />
          <div className="h-5 w-28 rounded bg-surface motion-safe:animate-pulse" />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="h-7 w-28 rounded border border-hairline bg-surface motion-safe:animate-pulse" />
          <div className="h-7 w-28 rounded border border-hairline bg-surface motion-safe:animate-pulse" />
          <div className="h-5 w-40 rounded bg-surface motion-safe:animate-pulse" />
        </div>
      </div>

      <section aria-hidden="true" className="max-w-[780px]">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="hairline-b py-7 first:pt-2">
            <div className="space-y-2.5">
              <div className="space-y-2">
                <div className="h-6 w-full max-w-[48ch] rounded bg-surface motion-safe:animate-pulse" />
                <div className="h-6 w-3/4 max-w-[36ch] rounded bg-surface motion-safe:animate-pulse" />
              </div>
              <div className="h-4 w-52 rounded bg-surface motion-safe:animate-pulse" />
              <div className="h-4 w-full max-w-[52ch] rounded bg-surface motion-safe:animate-pulse" />
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="h-3.5 w-44 rounded bg-surface motion-safe:animate-pulse" />
                <div className="flex items-center gap-2">
                  <div className="h-7 w-16 rounded-[5px] border border-hairline bg-surface motion-safe:animate-pulse" />
                  <div className="h-7 w-14 rounded-[5px] border border-hairline bg-surface motion-safe:animate-pulse" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
