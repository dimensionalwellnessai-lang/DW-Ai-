import { renderHook, act } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useDevice } from "./data";

let id: string | undefined;
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: id ? { id } : null }) }));
afterEach(() => {
  id = undefined;
  localStorage.clear();
  sessionStorage.clear();
});

it.each(["kitchen", "meal.recipe", "practice", "products", "savings.talk_shared.2"])(
  "doesn't mix guest or signed-in %s drafts when an existing component changes owners",
  (name) => {
    const { result, rerender, unmount } = renderHook(() => useDevice(name, "empty"));
    const guestUpdate = result.current[1];
    act(() => {
      guestUpdate("guest-only");
    });
    id = "account-a";
    rerender();
    expect(result.current[0]).toBe("empty");
    const first = result.current[1];
    act(() => {
      first("a private record");
    });
    id = "account-b";
    rerender();
    expect(result.current[0]).toBe("empty");
    act(() => {
      result.current[1]("b private record");
    });
    act(() => {
      expect(first("delayed")).toBe(false);
      expect(guestUpdate("delayed")).toBe(false);
    });
    expect(result.current[0]).toBe("b private record");
    id = "account-a";
    rerender();
    expect(result.current[0]).toBe("a private record");
    id = undefined;
    rerender();
    expect(result.current[0]).toBe("guest-only");
    id = "account-b";
    rerender();
    expect(result.current[0]).toBe("b private record");
    unmount();
  }
);
