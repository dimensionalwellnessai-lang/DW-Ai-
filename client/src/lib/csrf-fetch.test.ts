import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json" },
});
const write = () => window.fetch("/api/chat/smart", { method: "POST", body: '{"message":"A fictional question"}' });

describe("CSRF interceptor mutation retries", () => {
  const requested = vi.fn();

  beforeEach(async () => {
    vi.resetModules();
    requested.mockReset();
    vi.stubGlobal("fetch", requested);
    const { installCsrfFetch } = await import("./csrf-fetch");
    installCsrfFetch();
  });

  afterEach(() => vi.unstubAllGlobals());

  it("does not replay a mutation after a network error", async () => {
    requested.mockResolvedValueOnce(reply({ token: "test-token" })).mockRejectedValueOnce(new TypeError("Offline"));
    await expect(write()).rejects.toThrow("Offline");
    expect(requested.mock.calls.map(([url]) => url)).toEqual(["/api/csrf-token", "/api/chat/smart"]);
  });

  it("does not send an unprotected mutation when the token cannot be read", async () => {
    requested.mockResolvedValueOnce(reply({}, 503));
    await expect(write()).rejects.toThrow("Failed to fetch CSRF token");
    expect(requested.mock.calls.map(([url]) => url)).toEqual(["/api/csrf-token"]);
  });

  it("recovers from a confirmed pre-action rejection with a new token", async () => {
    requested
      .mockResolvedValueOnce(reply({ token: "old" }))
      .mockResolvedValueOnce(reply({ message: "invalid csrf token" }, 403))
      .mockResolvedValueOnce(reply({ token: "new" }))
      .mockResolvedValueOnce(reply({ response: "Recovered" }));
    expect((await write()).ok).toBe(true);
    expect(requested.mock.calls[1][1].headers.get("x-csrf-token")).toBe("old");
    expect(requested.mock.calls[3][1].headers.get("x-csrf-token")).toBe("new");
    expect(requested).toHaveBeenCalledTimes(4);
  });

  it("returns other permission failures directly", async () => {
    requested.mockResolvedValueOnce(reply({ token: "test-token" })).mockResolvedValueOnce(reply({ message: "Access denied" }, 403));
    expect((await write()).status).toBe(403);
    expect(requested).toHaveBeenCalledTimes(2);
  });
  it("keeps API reads, token minting and writes on the original origin", async () => {
    requested.mockResolvedValueOnce(reply({})).mockResolvedValueOnce(reply({ token: "test" })).mockResolvedValueOnce(reply({}));
    await window.fetch("/api/user", { redirect: "follow" });
    await write();
    expect(requested.mock.calls).toHaveLength(3);
    for (const [,init] of requested.mock.calls) {
      expect(init).toMatchObject({ mode:"same-origin", redirect:"error" });
    }
  });
});
