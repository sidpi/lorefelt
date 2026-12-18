"use client";

import { useEffect, useState } from "react";
import { formatIsoDateStatic } from "@/components/api-client";

interface RelativeDateProps {
  iso: string;
}

export function RelativeDate({ iso }: RelativeDateProps) {
  const staticLabel = formatIsoDateStatic(iso);
  const [label, setLabel] = useState(staticLabel);

  useEffect(() => {
    const time = Date.parse(iso);
    if (Number.isNaN(time)) return;

    const diffSeconds = Math.floor((Date.now() - time) / 1000);
    if (diffSeconds < 60) {
      setLabel("just now");
      return;
    }
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) {
      setLabel(`${diffMinutes}m ago`);
      return;
    }
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) {
      setLabel(`${diffHours}h ago`);
      return;
    }
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 14) {
      setLabel(`${diffDays}d ago`);
      return;
    }
    setLabel(staticLabel);
  }, [iso, staticLabel]);

  if (!label) return null;
  return <time dateTime={iso}>{label}</time>;
}
