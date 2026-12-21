export type SiteActivity = "browsing" | "posting";

export interface MediaSessionArtwork {
  src: string;
  sizes: string;
  type: string;
}

export interface MediaSessionPresence {
  activity: SiteActivity;
  title: string;
  artist: string;
  album: string;
  artwork: MediaSessionArtwork[];
}

export const MEDIA_SESSION_ALBUM = "The video game lines that stayed with you.";
const LOGO_PATH = "/logo-mark.png";

export function activityForPath(pathname: string | null | undefined): SiteActivity {
  const path = (pathname ?? "/").split(/[?#]/, 1)[0] || "/";
  return path === "/submit" || path.startsWith("/submit/") ? "posting" : "browsing";
}

export function buildMediaSessionPresence(
  pathname: string | null | undefined,
  origin: string,
): MediaSessionPresence {
  const activity = activityForPath(pathname);
  return {
    activity,
    title: activity === "posting" ? "Posting a line" : "Browsing Lorefelt",
    artist: "Lorefelt",
    album: MEDIA_SESSION_ALBUM,
    artwork: [
      {
        src: `${origin.replace(/\/+$/, "")}${LOGO_PATH}`,
        sizes: "150x150",
        type: "image/png",
      },
    ],
  };
}

export function presenceDataAttributes(presence: MediaSessionPresence): Record<string, string> {
  return {
    "data-lorefelt-activity": presence.activity,
    "data-lorefelt-details": presence.title,
    "data-lorefelt-state": presence.album,
    "data-lorefelt-artwork": presence.artwork[0]?.src ?? "",
  };
}
