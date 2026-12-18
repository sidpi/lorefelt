"use client";

import { useEffect, useState } from "react";
import { formatIsoDateStatic } from "@/components/api-client";

interface RelativeDateProps {
  iso: string;
}

function formatRelativeLabel(iso: string, nowMs: number, staticLabel: string): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return staticLabel;

  const diffSeconds = Math.floor((nowMs - time) / 1000);
  if (diffSeconds < 0) {
    const aheadSeconds = Math.abs(diffSeconds);
    const aheadMinutes = Math.floor(aheadSeconds / 60);
    if (aheadMinutes < 60) {
      return aheadMinutes <= 1 ? "in 1m" : `in ${aheadMinutes}m`;
    }
    const aheadHours = Math.floor(aheadMinutes / 60);
    if (aheadHours < 24) {
      return `in ${aheadHours}h`;
    }
    const aheadDays = Math.floor(aheadHours / 24);
    if (aheadDays <= 60) {
      return `in ${aheadDays}d`;
    }
    return staticLabel;
  }

  if (diffSeconds < 60) return "just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 14) return `${diffDays}d ago`;
  return staticLabel;
}

export function RelativeDate({ iso }: RelativeDateProps) {
  const staticLabel = formatIsoDateStatic(iso);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setNowMs(Date.now());
    }, 0);
    return () => window.clearTimeout(id);
  }, [iso]);

  const label = nowMs === null ? staticLabel : formatRelativeLabel(iso, nowMs, staticLabel);
  if (!label) return null;
  return <time dateTime={iso}>{label}</time>;
}
