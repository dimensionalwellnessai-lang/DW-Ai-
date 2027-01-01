/**
 * Global fetch interceptor that transparently attaches the CSRF token to
 * every mutating (non-GET/HEAD/OPTIONS) same-origin /api request.
 *
 * The server protects all mutating /api routes with a double-submit CSRF
 * cookie (see server/routes.ts). Dozens of call sites use raw `fetch`
 * directly instead of `apiRequest`, so instead of patching each one we
 * install this wrapper once at boot (imported from main.tsx).
 *
 * A confirmed CSRF rejection refreshes the token once before trying again.
 * A network failure can occur after processing, so it never replays a mutation.
 */

import { bundledAPI } from "./bundled-ios";

let csrfToken: string | null = null;
let tokenPromise: Promise<string> | null = null;

const transport = window.fetch.bind(window);

// Session requests, including token minting, must never follow a redirect
// with private payloads or treat a redirected HTML page as an API response.
function nativeFetch(input: RequestInfo | URL, init?: RequestInit) {
  const value = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const url = new URL(value, window.location.href);
  if (url.origin === window.location.origin && (url.pathname === "/api" || url.pathname.startsWith("/api/"))) {
    return transport(input, { ...init, mode: "same-origin", redirect: "error" });
  }
  return transport(input, init);
}

async function fetchToken(): Promise<string> {
  const res = await nativeFetch("/api/csrf-token", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch CSRF token");
  const data = (await res.json()) as { token?: unknown } | null;
  if (typeof data?.token !== "string" || !data.token) throw new Error("Failed to fetch CSRF token");
  csrfToken = data.token;
  return data.token;
}

async function getToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  // Deduplicate concurrent token fetches.
  if (!tokenPromise) {
    tokenPromise = fetchToken().finally(() => {
      tokenPromise = null;
    });
  }
  return tokenPromise;
}

/** Clear the cached token (e.g. after a 403 so the next call re-mints). */
export function invalidateCsrfToken(): void {
  csrfToken = null;
}

function isMutatingApiRequest(input: RequestInfo | URL, init?: RequestInit): boolean {
  const method = (
    init?.method ??
    (typeof Request !== "undefined" && input instanceof Request ? input.method : "GET")
  ).toUpperCase();
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return false;

  let url: string;
  if (typeof input === "string") url = input;
  else if (input instanceof URL) url = input.toString();
  else url = input.url;

  // Same-origin API calls only: relative "/api/..." or absolute on this origin.
  if (url.startsWith("/api/")) return true;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.origin === window.location.origin && parsed.pathname.startsWith("/api/");
  } catch {
    return false;
  }
}

// The token endpoint itself must never be intercepted (and never loops).
function isTokenEndpoint(input: RequestInfo | URL): boolean {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  return url.includes("/api/csrf-token");
}

export function installCsrfFetch(): void {
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    // WKWebView can otherwise return index.html with HTTP 200 for a missing
    // API, including writes that never leave this device.
    if (bundledAPI(input)) {
      const message = "This build has no account service. Only device tools are available.";
      return new Response(JSON.stringify({ message }), {
        status: 503, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
      });
    }
    if (!isMutatingApiRequest(input, init) || isTokenEndpoint(input)) {
      return nativeFetch(input, init);
    }

    const doFetch = async (token: string): Promise<Response> => {
      if (typeof Request !== "undefined" && input instanceof Request && !init) {
        const req = new Request(input);
        req.headers.set("x-csrf-token", token);
        return nativeFetch(req);
      }
      const headers = new Headers(
        init?.headers ??
          (typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined),
      );
      headers.set("x-csrf-token", token);
      return nativeFetch(input, { credentials: "include", ...init, headers });
    };

    const res = await doFetch(await getToken());

    // Stale/rotated token: re-mint once and retry — but only for actual CSRF
    // rejections, not other authorization 403s.
    if (res.status === 403) {
      let isCsrfFailure = false;
      try {
        const body = (await res.clone().json()) as { message?: string; error?: string };
        isCsrfFailure = body?.message === "invalid csrf token" || body?.error === "invalid csrf token";
      } catch {
        // non-JSON body — assume not a CSRF failure
      }
      if (isCsrfFailure) {
        invalidateCsrfToken();
        return doFetch(await getToken());
      }
    }
    return res;
  };
}
