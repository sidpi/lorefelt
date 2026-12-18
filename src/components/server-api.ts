import { headers } from "next/headers";
import type { ApiError } from "@/lib/types";

export interface ServerFetchResult<T> {
  data: T | null;
  error: ApiError | null;
  status: number;
}

async function resolveOrigin(): Promise<string> {
  try {
    const headerList = await headers();
    const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
    if (host) {
      const proto = headerList.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
      return `${proto}://${host}`;
    }
  } catch {
    // Ignore when headers() is unavailable outside a request context.
  }
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

export async function fetchServerApi<T>(path: string): Promise<ServerFetchResult<T>> {
  const origin = await resolveOrigin();
  const url = path.startsWith("http") ? path : `${origin}${path}`;

  try {
    const headerList = await headers();
    const cookie = headerList.get("cookie");
    const response = await fetch(url, {
      cache: "no-store",
      headers: cookie ? { cookie } : undefined,
    });

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      return {
        data: null,
        error: {
          error: "This view is waiting on the data service.",
          code: response.status === 404 ? "not_found" : "server_error",
        },
        status: response.status,
      };
    }

    const payload = (await response.json()) as T | ApiError;

    if (!response.ok) {
      const apiErr = payload as Partial<ApiError>;
      return {
        data: null,
        error: {
          error: apiErr.error ?? "Unable to load data right now.",
          code: apiErr.code ?? "server_error",
          retryAfterSeconds: apiErr.retryAfterSeconds,
        },
        status: response.status,
      };
    }

    return {
      data: payload as T,
      error: null,
      status: response.status,
    };
  } catch {
    return {
      data: null,
      error: {
        error: "Unable to reach the data service right now.",
        code: "server_error",
      },
      status: 503,
    };
  }
}
