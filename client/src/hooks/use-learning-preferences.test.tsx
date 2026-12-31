// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act, renderHook as render, waitFor } from "@testing-library/react";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultLearningPreferences, learningPreferenceSyncPath } from "@shared/learning-preferences";
import { useLearningPreferences } from "./use-learning-preferences";

const session = vi.hoisted(() => ({ known: true, owner: undefined as string | undefined, request: vi.fn() }));
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ hasKnownSession: session.known, user: session.owner ? { id: session.owner } : null }),
}));
vi.mock("@/lib/queryClient", () => ({ apiRequest: session.request }));

function renderHook(hook: typeof useLearningPreferences, client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(hook, { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
}

beforeEach(() => {
  window.localStorage.clear();
  session.known = true;
  session.owner = undefined;
  session.request.mockReset().mockImplementation(async () => Response.json({ ownerId: session.owner, revision: 0, choices: null }));
});

describe("shared learning preferences", () => {
  it("updates both surfaces immediately and persists independent choices across remounts", async () => {
    session.owner = "fictional-a";
    const support = renderHook(useLearningPreferences);
    const discovery = renderHook(useLearningPreferences);
    await waitFor(() => expect(support.result.current.sync.ready && discovery.result.current.sync.ready).toBe(true));
    expect(support.result.current.preferences).toEqual(defaultLearningPreferences);
    act(() => { support.result.current.setPreferences({ format: "listen", pace: "one-step", resetOffers: true }); });
    expect(discovery.result.current.preferences).toEqual({ format: "listen", pace: "one-step", depth: "flexible", resetOffers: true });
    act(() => { discovery.result.current.setPreferences({ depth: "detailed" }); });
    expect(support.result.current.preferences).toEqual({ format: "listen", pace: "one-step", depth: "detailed", resetOffers: true });
    support.unmount();
    discovery.unmount();
    expect(renderHook(useLearningPreferences).result.current.preferences).toEqual({
      format: "listen", pace: "one-step", depth: "detailed", resetOffers: true,
    });
  });

  it("isolates guest and signed-in settings and refuses changes while identity is unknown", async () => {
    const hook = renderHook(useLearningPreferences);
    act(() => { hook.result.current.setPreferences({ format: "try", resetOffers: true }); });
    session.owner = "fictional-a";
    hook.rerender();
    await waitFor(() => expect(hook.result.current.sync.ready).toBe(true));
    expect(hook.result.current.preferences).toEqual(defaultLearningPreferences);
    act(() => { hook.result.current.setPreferences({ format: "chat", pace: "steady" }); });

    session.known = false;
    hook.rerender();
    expect(hook.result.current.ready).toBe(false);
    expect(hook.result.current.preferences).toEqual(defaultLearningPreferences);
    expect(hook.result.current.setPreferences({ format: "watch" })).toBe(false);

    session.known = true;
    session.owner = "fictional-b";
    hook.rerender();
    expect(hook.result.current.preferences).toEqual(defaultLearningPreferences);
    session.owner = "fictional-a";
    hook.rerender();
    expect(hook.result.current.preferences).toEqual({ ...defaultLearningPreferences, format: "chat", pace: "steady" });
    session.owner = undefined;
    hook.rerender();
    expect(hook.result.current.preferences).toEqual({ ...defaultLearningPreferences, format: "try", resetOffers: true });
  });

  it("reads older Discovery choices and can explicitly clear them without reviving the old choice", () => {
    window.localStorage.setItem("dw:home-discovery:v1:guest", JSON.stringify({ approach: "watch", focus: "outdoors" }));
    const hook = renderHook(useLearningPreferences);
    expect(hook.result.current.preferences).toEqual({ ...defaultLearningPreferences, format: "watch" });
    act(() => { hook.result.current.reset(); });
    hook.unmount();
    expect(renderHook(useLearningPreferences).result.current.preferences).toEqual(defaultLearningPreferences);
  });

  it("handles cross-tab updates and validates consent and preferences independently", () => {
    const hook = renderHook(useLearningPreferences);
    const key = "dw:learning-preferences:v1:guest";
    act(() => {
      window.localStorage.setItem(key, JSON.stringify({ format: "chat", pace: "learn rapidly", depth: "overview", resetOffers: "true" }));
      window.dispatchEvent(new StorageEvent("storage", { key }));
    });
    expect(hook.result.current.preferences).toEqual({ format: "chat", pace: "flexible", depth: "overview", resetOffers: false });
  });

  it("leaves the visible choice unchanged when durable storage is unavailable", () => {
    const hook = renderHook(useLearningPreferences);
    const save = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Blocked storage"); });
    try {
      act(() => { expect(hook.result.current.setPreferences({ format: "watch" })).toBe(false); });
      expect(hook.result.current.preferences).toEqual(defaultLearningPreferences);
      expect(hook.result.current.error).toMatch(/on this device/);
    } finally {
      save.mockRestore();
    }
  });

  it("shares only explicit learning choices, reads the receipt on another device, and preserves them locally when turning sync off", async () => {
    session.owner = "fictional-a";
    const sharedChoices = { format: "watch", pace: "one-step", depth: "overview" } as const;
    const localKey = "dw:learning-preferences:v1:owner:fictional-a";
    let saved = { ownerId: session.owner, revision: 0, choices: null } as { ownerId: string; revision: number; choices: unknown };
    session.request.mockImplementation(async (method: string, url: string, payload?: object) => {
      if (method === "GET") {
        expect(url).toBe(learningPreferenceSyncPath + "?expectedOwner=fictional-a");
      } else {
        const command = payload as { action: string; choices: unknown };
        expect(url).toBe(learningPreferenceSyncPath);
        saved = { ...saved, revision: saved.revision + 1, choices: command.action === "disable" ? null : command.choices };
      }
      return Response.json(saved);
    });

    const first = renderHook(useLearningPreferences);
    await waitFor(() => expect(first.result.current.sync.ready).toBe(true));
    expect(first.result.current.sync.enabled).toBe(false);
    act(() => { first.result.current.setPreferences({ ...sharedChoices, resetOffers: true }); });
    expect(session.request.mock.calls.every(([method]) => method === "GET")).toBe(true);

    act(() => { first.result.current.sync.enable(); });
    await waitFor(() => expect(first.result.current.sync.enabled).toBe(true));
    expect(session.request).toHaveBeenCalledWith("PUT", learningPreferenceSyncPath,
      { action: "enable", expectedOwner: session.owner, revision: 0, choices: sharedChoices });
    first.unmount();

    window.localStorage.removeItem(localKey);
    const next = renderHook(useLearningPreferences);
    await waitFor(() => expect(next.result.current.preferences).toEqual({ ...sharedChoices, resetOffers: false }));
    act(() => { next.result.current.setPreferences({ depth: "detailed", resetOffers: true }); });
    await waitFor(() => expect(next.result.current.preferences.depth).toBe("detailed"));
    expect(session.request).toHaveBeenCalledWith("PUT", learningPreferenceSyncPath,
      { action: "update", expectedOwner: session.owner, revision: 1, choices: { ...sharedChoices, depth: "detailed" } });

    act(() => { next.result.current.sync.disable(); });
    await waitFor(() => expect(next.result.current.sync.enabled).toBe(false));
    expect(session.request).toHaveBeenCalledWith("PUT", learningPreferenceSyncPath,
      { action: "disable", expectedOwner: session.owner, revision: 2 });
    expect(saved.choices).toBeNull();
    expect(JSON.parse(localStorage.getItem(localKey)!)).toEqual({ ...sharedChoices, depth: "detailed", resetOffers: true });
    expect(next.result.current.preferences).toEqual({ ...sharedChoices, depth: "detailed", resetOffers: true });
  });

  it("does not adopt stale or foreign write receipts and keeps local choices when sync is unavailable", async () => {
    session.owner = "fictional-a";
    const sharedChoices = { format: "chat", pace: "steady", depth: "flexible" } as const;
    session.request.mockImplementation(async (method: string) => {
      if (method === "GET") return Response.json({ ownerId: "fictional-a", revision: 3, choices: sharedChoices });
      return Response.json({ ownerId: "fictional-b", revision: 4, choices: { ...sharedChoices, format: "watch" } });
    });
    const { result, rerender } = renderHook(useLearningPreferences);
    await waitFor(() => expect(result.current.sync.enabled).toBe(true));
    act(() => { result.current.setPreferences({ format: "watch" }); });
    await waitFor(() => expect(result.current.sync.error).toMatch(/Couldn’t confirm/));
    expect(result.current.preferences.format).toBe("chat");

    session.owner = "fictional-b";
    session.request.mockRejectedValue(new Error("No connection"));
    rerender();
    await waitFor(() => expect(result.current.sync.error).toMatch(/Couldn’t check/));
    expect(result.current.sync.ready).toBe(false);
    expect(result.current.preferences.format).toBe("anything");
    expect(result.current.sync.enable()).toBe(false);
    act(() => { result.current.setPreferences({ format: "try" }); });
    expect(result.current.preferences.format).toBe("try");
    expect(session.request.mock.calls.filter(([method]) => method === "PUT")).toHaveLength(1);
  });

  it("protects edits while verifying account choices and permits device settings when offline", async () => {
    session.owner = "fictional-a";
    let confirm: (receipt: Response) => void = () => {};
    session.request.mockImplementation(() => new Promise<Response>(resolve => { confirm = resolve; }));
    const initial = renderHook(useLearningPreferences);
    expect(initial.result.current.sync.checking).toBe(true);
    act(() => { expect(initial.result.current.setPreferences({ pace: "quick", resetOffers: true })).toBe(false); });
    expect(initial.result.current.preferences).toEqual({ ...defaultLearningPreferences, resetOffers: true });
    confirm(Response.json({ ownerId: session.owner, revision: 1, choices: { format: "watch", pace: "steady", depth: "overview" } }));
    await waitFor(() => expect(initial.result.current.sync.checking).toBe(false));
    expect(initial.result.current.preferences.pace).toBe("steady");
    initial.unmount();

    session.owner = "fictional-offline";
    onlineManager.setOnline(false);
    try {
      const offline = renderHook(useLearningPreferences);
      expect(offline.result.current.sync.checking).toBe(false);
      act(() => { expect(offline.result.current.setPreferences({ pace: "quick" })).toBe(true); });
      expect(offline.result.current.preferences.pace).toBe("quick");
      offline.unmount();
    } finally {
      onlineManager.setOnline(true);
    }
  });
});
