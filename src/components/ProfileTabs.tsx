"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRouteTransition } from "@/components/RouteTransitionContext";
import { SlidingUnderline } from "@/components/SlidingUnderline";

export interface ProfileTabItem {
  id: string;
  label: string;
  href: string;
}

interface ProfileTabsProps {
  tabs: ProfileTabItem[];
  activeTab: string;
}

export function ProfileTabs({ tabs, activeTab }: ProfileTabsProps) {
  const navRef = useRef<HTMLElement>(null);
  const searchParams = useSearchParams();
  const { navigate } = useRouteTransition();

  const rawParamTab = searchParams.get("tab") ?? "posts";
  const syncedTab = tabs.some((tab) => tab.id === rawParamTab) ? rawParamTab : "posts";
  const [prevSyncedTab, setPrevSyncedTab] = useState(syncedTab);
  const [optimisticTab, setOptimisticTab] = useState(activeTab);

  if (syncedTab !== prevSyncedTab) {
    setPrevSyncedTab(syncedTab);
    setOptimisticTab(syncedTab);
  }

  return (
    <nav ref={navRef} aria-label="Profile sections" className="relative flex items-center gap-6">
      {tabs.map((tab) => {
        const isActive = optimisticTab === tab.id;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            data-tab-key={tab.id}
            aria-current={isActive ? "page" : undefined}
            onClick={(event) => {
              if (
                event.defaultPrevented ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey ||
                event.button !== 0
              ) {
                return;
              }
              event.preventDefault();
              setOptimisticTab(tab.id);
              navigate(tab.href, { scroll: false });
            }}
            className={`relative whitespace-nowrap pb-3 text-sm font-medium transition-editorial active:scale-[0.98] ${
              isActive ? "text-ink" : "text-ink-muted hover:text-ink"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
      <SlidingUnderline containerRef={navRef} activeKey={optimisticTab} />
    </nav>
  );
}
