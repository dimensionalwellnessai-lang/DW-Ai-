import { act, renderHook } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { useSplashScreen } from "@/components/splash-screen";

describe("cold-start splash continuity", () => {
  it("does not unmount the running app after an idle period", () => {
    vi.useFakeTimers();
    try {
      const { result, unmount } = renderHook(() => useSplashScreen());
      expect(result.current.showSplash).toBe(true);
      act(() => result.current.handleSplashComplete());
      expect(result.current.showSplash).toBe(false);
      act(() => vi.advanceTimersByTime(6 * 60 * 1000));
      expect(result.current.showSplash).toBe(false);
      unmount();
    } finally {
      vi.useRealTimers();
    }
  });
});
