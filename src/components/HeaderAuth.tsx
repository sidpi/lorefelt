import Link from "next/link";
import { resolveServerActor } from "@/lib/session";

export async function HeaderAuth() {
  const actor = await resolveServerActor();

  if (actor?.tier === "discord") {
    const initial = (actor.handle.trim().slice(0, 1) || "?").toUpperCase();
    return (
      <Link
        href="/profile"
        className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full border border-hairline px-3 text-sm text-ink-body transition-editorial hover:border-ink/30 hover:bg-surface-raised hover:text-ink active:scale-[0.98]"
      >
        {actor.avatarUrl ? (
          <img
            src={actor.avatarUrl}
            alt=""
            width={20}
            height={20}
            decoding="async"
            className="h-5 w-5 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface text-[11px] font-medium text-ink"
          >
            {initial}
          </span>
        )}
        <span className="max-w-[110px] truncate sm:max-w-[150px]">{actor.handle}</span>
      </Link>
    );
  }

  if (actor?.tier === "guest") {
    return (
      <Link
        href="/profile"
        className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full border border-hairline px-3 text-sm text-ink-body transition-editorial hover:border-ink/30 hover:bg-surface-raised hover:text-ink active:scale-[0.98]"
      >
        <span className="max-w-[110px] truncate">{actor.handle}</span>
        <span className="hidden text-xs text-ink-muted sm:inline">Guest</span>
      </Link>
    );
  }

  return (
    <Link
      href="/login"
      className="inline-flex h-9 items-center whitespace-nowrap rounded-full border border-hairline px-3 text-sm text-ink-body transition-editorial hover:border-ink/30 hover:bg-surface-raised hover:text-ink active:scale-[0.98]"
    >
      <span className="hidden sm:inline">Sign in with Discord</span>
      <span className="sm:hidden">Sign in</span>
    </Link>
  );
}
