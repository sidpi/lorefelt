import { describe, expect, it } from "vitest";
import {
  MEDIA_SESSION_ALBUM,
  activityForPath,
  buildMediaSessionPresence,
  presenceDataAttributes,
} from "../src/lib/media-session";

describe("activityForPath", () => {
  it("marks the submit route as posting", () => {
    expect(activityForPath("/submit")).toBe("posting");
    expect(activityForPath("/submit/")).toBe("posting");
    expect(activityForPath("/submit?game=celeste")).toBe("posting");
  });

  it("treats every other route as browsing", () => {
    expect(activityForPath("/")).toBe("browsing");
    expect(activityForPath("/quotes/abc")).toBe("browsing");
    expect(activityForPath("/profile")).toBe("browsing");
    expect(activityForPath("/submit-guide")).toBe("browsing");
    expect(activityForPath(null)).toBe("browsing");
  });
});

describe("buildMediaSessionPresence", () => {
  it("builds browsing metadata with absolute logo artwork", () => {
    const presence = buildMediaSessionPresence("/games/celeste", "https://lore.sidcandev.in/");

    expect(presence).toEqual({
      activity: "browsing",
      title: "Browsing Lorefelt",
      artist: "Lorefelt",
      album: MEDIA_SESSION_ALBUM,
      artwork: [
        {
          src: "https://lore.sidcandev.in/logo-mark.png",
          sizes: "150x150",
          type: "image/png",
        },
      ],
    });
  });

  it("builds posting metadata on /submit", () => {
    const presence = buildMediaSessionPresence("/submit", "http://localhost:3000");

    expect(presence.activity).toBe("posting");
    expect(presence.title).toBe("Posting a line");
    expect(presence.artist).toBe("Lorefelt");
  });

  it("exposes DOM data attributes for PreMiD", () => {
    const presence = buildMediaSessionPresence("/submit", "https://lore.sidcandev.in/");

    expect(presenceDataAttributes(presence)).toEqual({
      "data-lorefelt-activity": "posting",
      "data-lorefelt-details": "Posting a line",
      "data-lorefelt-state": MEDIA_SESSION_ALBUM,
      "data-lorefelt-artwork": "https://lore.sidcandev.in/logo-mark.png",
    });
  });
});
