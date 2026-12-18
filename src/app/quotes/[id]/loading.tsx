export default function QuoteDetailLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading dialogue">
      <section aria-hidden="true" className="hairline-b pb-8">
        <div className="flex flex-col items-start gap-7 sm:flex-row sm:gap-10">
          <div className="h-[160px] w-[120px] shrink-0 rounded border border-hairline bg-surface motion-safe:animate-pulse" />

          <div className="min-w-0 flex-1 space-y-4">
            <div className="h-4 w-44 rounded bg-surface motion-safe:animate-pulse" />

            <div className="space-y-2.5">
              <div className="h-8 w-full max-w-[46ch] rounded bg-surface motion-safe:animate-pulse" />
              <div className="h-8 w-4/5 max-w-[36ch] rounded bg-surface motion-safe:animate-pulse" />
            </div>

            <div className="h-4 w-52 rounded bg-surface motion-safe:animate-pulse" />

            <div className="space-y-2">
              <div className="h-4 w-full max-w-[54ch] rounded bg-surface motion-safe:animate-pulse" />
              <div className="h-4 w-3/4 max-w-[40ch] rounded bg-surface motion-safe:animate-pulse" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="h-3.5 w-60 max-w-full rounded bg-surface motion-safe:animate-pulse" />
              <div className="flex items-center gap-2">
                <div className="h-7 w-16 rounded-[5px] border border-hairline bg-surface motion-safe:animate-pulse" />
                <div className="h-7 w-14 rounded-[5px] border border-hairline bg-surface motion-safe:animate-pulse" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-hidden="true" className="space-y-6">
        <div className="h-5 w-32 rounded bg-surface motion-safe:animate-pulse" />

        <div className="divide-y divide-hairline">
          {[0, 1, 2].map((item) => (
            <div key={item} className="space-y-2.5 py-5 first:pt-0">
              <div className="h-4 w-full max-w-[56ch] rounded bg-surface motion-safe:animate-pulse" />
              <div className="h-4 w-2/3 max-w-[40ch] rounded bg-surface motion-safe:animate-pulse" />
              <div className="h-3.5 w-40 rounded bg-surface motion-safe:animate-pulse" />
            </div>
          ))}
        </div>
      </section>

      <section aria-hidden="true" className="hairline-t space-y-4 pt-6">
        <div className="h-4 w-36 rounded bg-surface motion-safe:animate-pulse" />
        <div className="h-28 w-full max-w-[62ch] rounded-md border border-hairline bg-surface motion-safe:animate-pulse" />
        <div className="h-9 w-32 rounded-md border border-hairline bg-surface motion-safe:animate-pulse" />
      </section>
    </div>
  );
}
