import { afterEach, expect, it, vi } from "vitest";
import { bundledAPI, isBundledIOS } from "./bundled-ios";

afterEach(() => vi.unstubAllGlobals());

it("leaves hosted login and offline web recovery under server control", () => {
  expect(isBundledIOS(new URL("https://localhost"))).toBe(false);
  expect(isBundledIOS(new URL("capacitor://example.invalid"))).toBe(false);
  expect(bundledAPI("/api/auth/me")).toBe(false);
});

it("rejects missing account and voice routes in a static device bundle without sending requests", async () => {
  const raw = vi.fn();
  const origin = new URL("capacitor://localhost/command-center");
  vi.stubGlobal("window", {location: origin, fetch: raw});
  vi.resetModules();
  const { installCsrfFetch } = await import("./csrf-fetch");
  installCsrfFetch();
  expect(isBundledIOS(origin)).toBe(true);
  expect(bundledAPI("/home-scene/morning.webp")).toBe(false);
  expect(bundledAPI("https://example.invalid/api/me")).toBe(false);
  for (const [input, method] of [
    ["/api/auth/me", "GET"], ["/api/realtime/session", "POST"],
    ["/api/csrf-token", "GET"], ["capacitor://localhost/api/tasks?scope=day", "PATCH"]
  ]) {
    const res = await window.fetch(input, {method});
    expect(res.status).toBe(503);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect((await res.json()).message).toContain("device tools");
  }
  expect(raw).not.toHaveBeenCalled();
});
