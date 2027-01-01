import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { lifeProjectionKeys } from "./life-cache";

/**
 * Tracks the last redirect time so a burst of failing requests doesn't bounce
 * the user repeatedly. We only redirect to /upgrade once every 5s.
 */
let lastQuotaRedirect = 0;
function maybeRedirectToUpgrade(body: string) {
  if (typeof window === "undefined") return;
  if (window.location.pathname === "/upgrade") return;
  const now = Date.now();
  if (now - lastQuotaRedirect < 5000) return;
  lastQuotaRedirect = now;
  let reason = "quota";
  try {
    const parsed = JSON.parse(body) as Record<string, unknown>;
    if (typeof parsed?.kind === "string") reason = parsed.kind;
  } catch {
    /* ignore */
  }
  window.location.assign(`/upgrade?reason=${encodeURIComponent(reason)}`);
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    if (res.status === 402) {
      maybeRedirectToUpgrade(text);
    }
    throw new Error(`${res.status}: ${text}`);
  }
}

// CSRF handling lives in ./csrf-fetch: a global fetch interceptor (installed
// in main.tsx) attaches x-csrf-token to every mutating same-origin /api
// request, so apiRequest needs no token logic of its own.
export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const headers: Record<string, string> = data
    ? { "Content-Type": "application/json" }
    : {};

  const res = await fetch(url, {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  for (const key of lifeProjectionKeys(method, url)) {
    void queryClient.invalidateQueries({queryKey:[key]});
  }
  if(res.headers?.get?.("X-DW-Support-Changed")==="1" || (method==="PUT"&&url==="/api/recovery/support")){
    void queryClient.invalidateQueries({queryKey:["/api/recovery/support"]});
    void queryClient.invalidateQueries({queryKey:["/api/recovery"]});
    void queryClient.invalidateQueries({queryKey:["/api/transitions"]});
  }
  return res;
}

/**
 * Extracts a human-readable message from an API error thrown by `apiRequest`.
 *
 * `apiRequest` throws `Error` with messages like `"503: {"error":"..."}"`.
 * This helper unwraps the JSON body's `error` field when present, or falls
 * back to the raw message text, so `onError` handlers can show something
 * meaningful instead of the generic "Connection issue" toast.
 */
export function parseApiError(error: unknown): string {
  if (error instanceof Error) {
    // Message format from throwIfResNotOk: "<status>: <body>"
    const colonIdx = error.message.indexOf(": ");
    if (colonIdx !== -1) {
      const body = error.message.slice(colonIdx + 2).trim();
      try {
        const parsed = JSON.parse(body) as Record<string, unknown>;
        if (typeof parsed?.error === "string") return parsed.error;
        if (typeof parsed?.message === "string") return parsed.message;
      } catch {
        // JSON parse failed — fall through to return the raw body text
        if (body) return body;
      }
    }
    return error.message;
  }
  return "An unexpected error occurred. Please try again.";
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await fetch(queryKey.join("/") as string, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

/**
 * Shared staleTime constants for consistent cache TTLs across hooks.
 * Using named constants avoids magic numbers and makes cache policy explicit.
 */
export const STALE_TIME = {
  /** Data that should never re-fetch automatically (e.g. static config). */
  FOREVER: Infinity,
  /**
   * Auth/identity data TTL (30 s).
   *
   * This is only a staleness threshold — it does NOT enable focus-based
   * refetches. The global `refetchOnWindowFocus` default is `false`.
   * Queries that need focus refetch must opt in explicitly, e.g.:
   *   `refetchOnWindowFocus: true`  (as `useAuth` does).
   */
  AUTH: 30 * 1000,
  /** Plans, follow-ups, and learning profile TTL (5 min). */
  MEDIUM: 5 * 60 * 1000,
  /** Frequently changing data TTL (1 min). */
  SHORT: 60 * 1000,
} as const;

/**
 * How long inactive query data is kept in memory before being garbage-collected.
 * 10 minutes gives enough time for a user to navigate away and come back without
 * triggering a refetch on every route change.
 */
const DEFAULT_GC_TIME = 10 * 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      gcTime: DEFAULT_GC_TIME,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
