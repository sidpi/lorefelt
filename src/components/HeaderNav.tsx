"use client";

import { useRef } from "react";
import { usePathname } from "next/navigation";
import { SlidingUnderline } from "@/components/SlidingUnderline";
import { TransitionLink } from "@/components/RouteTransitionContext";

const NAV_ITEMS = [
  { href: "/", label: "Feed" },
  { href: "/games", label: "Games" },
  { href: "/tags", label: "Tags" },
] as const;

interface HeaderNavProps {
  variant?: "desktop" | "mobile";
}

function getActiveHref(pathname: string | null): string | null {
  if (!pathname) return null;
  if (pathname === "/") return "/";
  if (pathname.startsWith("/games")) return "/games";
  if (pathname.startsWith("/tags")) return "/tags";
  return null;
}

export function HeaderNav({ variant = "desktop" }: HeaderNavProps) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const activeHref = getActiveHref(pathname);

  const navClassName =
    variant === "desktop"
      ? "relative hidden h-14 items-center gap-5 text-sm sm:flex"
      : "hairline-t relative flex items-center gap-5 py-2 text-sm sm:hidden";

  return (
    <nav ref={navRef} aria-label="Primary" className={navClassName}>
      {NAV_ITEMS.map((item) => {
        const isActive = activeHref === item.href;
        return (
          <TransitionLink
            key={item.href}
            href={item.href}
            scroll
            data-tab-key={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`font-medium transition-editorial ${
              variant === "desktop" ? "inline-flex h-full items-center" : "py-0.5"
            } ${isActive ? "text-ink" : "text-ink-muted hover:text-ink"}`}
          >
            {item.label}
          </TransitionLink>
        );
      })}
      <SlidingUnderline
        containerRef={navRef}
        activeKey={activeHref ?? ""}
        className={activeHref ? "opacity-100" : "opacity-0"}
      />
    </nav>
  );
}
