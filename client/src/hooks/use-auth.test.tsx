import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "./use-auth";

const session = (id: string) => ({ user: { id, email: `${id}@example.test` } });

function mountAuth() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = renderHook(useAuth, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  return { ...view, client };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe("session recovery", () => {
  it("does not treat an initial outage as a confirmed guest", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(Response.json(session("returning"))));
    const { result } = mountAuth();
    await waitFor(() => expect(result.current.sessionUnavailable).toBe(true));
    expect(result.current.hasKnownSession).toBe(false);
    await act(async () => { await result.current.refetch(); });
    await waitFor(() => expect(result.current.user?.id).toBe("returning"));
    expect(result.current.sessionUnavailable).toBe(false);
  });

  it("keeps the current view through an outage and clears it on a confirmed account switch", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json(session("first")))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json(session("second"))));
    const { result, client } = mountAuth();
    await waitFor(() => expect(result.current.user?.id).toBe("first"));
    client.setQueryData(["/api/calendar"], ["private first account"]);
    await act(async () => { await result.current.refetch(); });
    await waitFor(() => expect(result.current.sessionUnavailable).toBe(true));
    expect(result.current.user?.id).toBe("first");
    await act(async () => { await result.current.refetch(); });
    await waitFor(() => expect(result.current.user?.id).toBe("second"));
    expect(client.getQueryData(["/api/calendar"])).toBeUndefined();
  });

  it("recognizes the server's unauthenticated response as a verified guest", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
    const { result } = mountAuth();
    await waitFor(() => expect(result.current.hasKnownSession).toBe(true));
    expect(result.current.sessionUnavailable).toBe(false);
    expect(result.current.user).toBeNull();
  });
});
