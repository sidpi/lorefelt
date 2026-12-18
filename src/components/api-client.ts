import type { ApiError } from "@/lib/types";

export function igdbCoverUrl(coverImageId: string | null): string | null {
  if (!coverImageId) return null;
  return `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/${encodeURIComponent(coverImageId)}.jpg`;
}

export function formatCurlyQuote(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const stripped = trimmed.replace(/^[“"']+|[”"']+$/g, "").trim();
  return `“${stripped || trimmed}”`;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// Pure string parser so SSR/prerendering never calls Date.now() or new Date().
export function formatIsoDateStatic(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return "";
  const year = match[1];
  const monthIdx = Number.parseInt(match[2], 10) - 1;
  const day = Number.parseInt(match[3], 10);
  const month = MONTHS[monthIdx];
  if (!month || Number.isNaN(day)) return "";
  return `${month} ${day}, ${year}`;
}

export async function parseApiError(response: Response): Promise<ApiError> {
  try {
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const data = (await response.json()) as Partial<ApiError>;
      if (data && typeof data.error === "string" && typeof data.code === "string") {
        return {
          error: data.error,
          code: data.code,
          retryAfterSeconds:
            typeof data.retryAfterSeconds === "number" ? data.retryAfterSeconds : undefined,
        };
      }
    }
  } catch {
    // Fall through to status-based fallback when response is not JSON.
  }

  if (response.status === 429) {
    const retryHeader = response.headers.get("retry-after");
    const parsedRetry = retryHeader ? Number.parseInt(retryHeader, 10) : Number.NaN;
    return {
      error: "Too many requests. Please wait a moment before trying again.",
      code: "rate_limited",
      retryAfterSeconds: Number.isFinite(parsedRetry) ? parsedRetry : 30,
    };
  }

  if (response.status === 401) {
    return {
      error: "Sign in with Discord or enter as a guest to continue.",
      code: "unauthorized",
    };
  }

  if (response.status === 404) {
    return {
      error: "The requested item could not be found.",
      code: "not_found",
    };
  }

  return {
    error: "Something went wrong while contacting the server.",
    code: "server_error",
  };
}
