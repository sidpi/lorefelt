export default function ProfileLoading() {
  return (
    <div className="mx-auto max-w-[820px] space-y-8 py-2" aria-busy="true" aria-label="Loading profile">
      <header
        aria-hidden="true"
        className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 items-center gap-4">
          <div className="h-14 w-14 shrink-0 rounded-full border border-hairline bg-surface motion-safe:animate-pulse" />
          <div className="min-w-0 space-y-2">
            <div className="h-8 w-44 rounded bg-surface motion-safe:animate-pulse" />
            <div className="h-4 w-52 max-w-full rounded bg-surface motion-safe:animate-pulse" />
            <div className="h-3.5 w-48 max-w-full rounded bg-surface motion-safe:animate-pulse" />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <div className="h-9 w-28 rounded-md border border-hairline bg-surface motion-safe:animate-pulse" />
          <div className="h-9 w-24 rounded-md border border-hairline bg-surface motion-safe:animate-pulse" />
        </div>
      </header>

      <div aria-hidden="true" className="hairline-b flex flex-wrap items-center gap-6 pb-3">
        <div className="h-5 w-24 rounded bg-surface motion-safe:animate-pulse" />
        <div className="h-5 w-14 rounded bg-surface motion-safe:animate-pulse" />
        <div className="h-5 w-20 rounded bg-surface motion-safe:animate-pulse" />
        <div className="h-5 w-16 rounded bg-surface motion-safe:animate-pulse" />
      </div>

      <section aria-hidden="true">
        {[0, 1, 2].map((row) => (
          <div key={row} className="hairline-b py-7 first:pt-2">
            <div className="flex items-start gap-[22px]">
              <div className="h-[88px] w-[66px] shrink-0 rounded border border-hairline bg-surface motion-safe:animate-pulse" />
              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="space-y-2">
                  <div className="h-6 w-full max-w-[44ch] rounded bg-surface motion-safe:animate-pulse" />
                  <div className="h-6 w-2/3 max-w-[30ch] rounded bg-surface motion-safe:animate-pulse" />
                </div>
                <div className="h-4 w-48 rounded bg-surface motion-safe:animate-pulse" />
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="h-3.5 w-40 rounded bg-surface motion-safe:animate-pulse" />
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-16 rounded-[5px] border border-hairline bg-surface motion-safe:animate-pulse" />
                    <div className="h-7 w-14 rounded-[5px] border border-hairline bg-surface motion-safe:animate-pulse" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
