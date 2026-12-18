export default function HomeLoading() {
  return (
    <div className="space-y-9" aria-busy="true" aria-label="Loading dialogue stream">
      <section
        aria-hidden="true"
        className="flex flex-col-reverse items-start justify-between gap-8 hairline-b pb-9 sm:flex-row sm:items-center sm:gap-14"
      >
        <div className="min-w-0 flex-1 space-y-4">
          <div className="h-4 w-48 rounded bg-surface motion-safe:animate-pulse" />
          <div className="space-y-2.5">
            <div className="h-9 w-full max-w-[36ch] rounded bg-surface motion-safe:animate-pulse" />
            <div className="h-9 w-4/5 max-w-[28ch] rounded bg-surface motion-safe:animate-pulse" />
          </div>
          <div className="h-4 w-56 rounded bg-surface motion-safe:animate-pulse" />
          <div className="space-y-2">
            <div className="h-4 w-full max-w-[54ch] rounded bg-surface motion-safe:animate-pulse" />
            <div className="h-4 w-4/5 max-w-[42ch] rounded bg-surface motion-safe:animate-pulse" />
          </div>
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <div className="h-7 w-14 rounded-[5px] border border-hairline bg-surface motion-safe:animate-pulse" />
            <div className="h-4 w-44 rounded bg-surface motion-safe:animate-pulse" />
            <div className="h-4 w-28 rounded bg-surface motion-safe:animate-pulse" />
          </div>
        </div>

        <div className="shrink-0 space-y-2">
          <div className="h-[260px] w-[195px] rounded border border-hairline bg-surface motion-safe:animate-pulse" />
          <div className="h-3.5 w-28 rounded bg-surface motion-safe:animate-pulse" />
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

      <div
        aria-hidden="true"
        className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-20"
      >
        <div>
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="hairline-b py-7 first:pt-2">
              <div className="flex items-start gap-[22px]">
                <div className="h-[88px] w-[66px] shrink-0 rounded border border-hairline bg-surface motion-safe:animate-pulse" />
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="space-y-2">
                    <div className="h-6 w-full max-w-[46ch] rounded bg-surface motion-safe:animate-pulse" />
                    <div className="h-6 w-3/4 max-w-[34ch] rounded bg-surface motion-safe:animate-pulse" />
                  </div>
                  <div className="h-4 w-52 rounded bg-surface motion-safe:animate-pulse" />
                  <div className="h-4 w-full max-w-[50ch] rounded bg-surface motion-safe:animate-pulse" />
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="h-3.5 w-48 rounded bg-surface motion-safe:animate-pulse" />
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-16 rounded-[5px] border border-hairline bg-surface motion-safe:animate-pulse" />
                      <div className="h-7 w-14 rounded-[5px] border border-hairline bg-surface motion-safe:animate-pulse" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <aside className="space-y-7">
          <div className="space-y-3">
            <div className="flex items-baseline justify-between">
              <div className="h-4 w-36 rounded bg-surface motion-safe:animate-pulse" />
              <div className="h-3.5 w-16 rounded bg-surface motion-safe:animate-pulse" />
            </div>
            <div className="space-y-2.5">
              {[0, 1, 2, 3, 4].map((item) => (
                <div key={item} className="flex items-baseline justify-between gap-3">
                  <div className="h-3.5 w-36 rounded bg-surface motion-safe:animate-pulse" />
                  <div className="h-3.5 w-6 rounded bg-surface motion-safe:animate-pulse" />
                </div>
              ))}
            </div>
          </div>

          <div className="hairline-t" />

          <div className="space-y-3">
            <div className="flex items-baseline justify-between">
              <div className="h-4 w-32 rounded bg-surface motion-safe:animate-pulse" />
              <div className="h-3.5 w-14 rounded bg-surface motion-safe:animate-pulse" />
            </div>
            <div className="space-y-2">
              <div className="h-3.5 w-full rounded bg-surface motion-safe:animate-pulse" />
              <div className="h-3.5 w-4/5 rounded bg-surface motion-safe:animate-pulse" />
            </div>
          </div>

          <div className="hairline-t" />

          <div className="space-y-2">
            <div className="h-4 w-32 rounded bg-surface motion-safe:animate-pulse" />
            <div className="h-3.5 w-full rounded bg-surface motion-safe:animate-pulse" />
            <div className="h-3.5 w-5/6 rounded bg-surface motion-safe:animate-pulse" />
          </div>
        </aside>
      </div>
    </div>
  );
}
