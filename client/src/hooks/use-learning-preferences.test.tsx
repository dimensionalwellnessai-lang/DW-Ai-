// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultLearningPreferences } from "@shared/learning-preferences";
import { useLearningPreferences } from "./use-learning-preferences";

const session = vi.hoisted(() => ({ known: true, owner: undefined as string | undefined }));
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ hasKnownSession: session.known, user: session.owner ? { id: session.owner } : null }),
}));

beforeEach(() => {
  window.localStorage.clear();
  session.known = true;
  session.owner = undefined;
});

describe("shared learning preferences", () => {
  it("updates both surfaces immediately and persists independent choices across remounts", () => {
    session.owner = "fictional-a";
    const support = renderHook(useLearningPreferences);
    const discovery = renderHook(useLearningPreferences);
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

  it("isolates guest and signed-in settings and refuses changes while identity is unknown", () => {
    const hook = renderHook(useLearningPreferences);
    act(() => { hook.result.current.setPreferences({ format: "try", resetOffers: true }); });
    session.owner = "fictional-a";
    hook.rerender();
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
});
