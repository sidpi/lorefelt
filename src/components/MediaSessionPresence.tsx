"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { buildMediaSessionPresence, presenceDataAttributes } from "@/lib/media-session";

export function MediaSessionPresence() {
  const pathname = usePathname();

  useEffect(() => {
    const presence = buildMediaSessionPresence(pathname, window.location.origin);
    const root = document.documentElement;
    const attributes = presenceDataAttributes(presence);

    for (const [name, value] of Object.entries(attributes)) {
      root.setAttribute(name, value);
    }

    if ("mediaSession" in navigator && typeof MediaMetadata !== "undefined") {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: presence.title,
        artist: presence.artist,
        album: presence.album,
        artwork: presence.artwork,
      });
    }

    return () => {
      for (const name of Object.keys(attributes)) {
        root.removeAttribute(name);
      }
      if ("mediaSession" in navigator) {
        navigator.mediaSession.metadata = null;
      }
    };
  }, [pathname]);

  return null;
}
