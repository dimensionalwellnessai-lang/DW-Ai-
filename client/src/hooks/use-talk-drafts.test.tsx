import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useTalkDrafts } from "./use-talk-drafts";
import { prepareTalkHandoff, writeHomeDraft } from "@/lib/talk-draft-storage";
import { talkDeviceKey } from "@/lib/talk-device-storage";

afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear(); });

it("keeps two edited unsent drafts separately through a remount, switch and replay", () => {
  sessionStorage.setItem(talkDeviceKey("draft", "reviewer"), "Unsent message from Talk");
  const first = renderHook(() => useTalkDrafts("reviewer"));
  expect(first.result.current.input).toBe("Unsent message from Talk");
  expect(sessionStorage.getItem(talkDeviceKey("draft", "reviewer"))).toBeNull();
  expect(localStorage.getItem(talkDeviceKey("composer", "reviewer"))).toContain("Unsent message from Talk");

  writeHomeDraft("reviewer", "Different message from Home");
  const handoff = prepareTalkHandoff("reviewer")!;
  act(() => first.result.current.acceptHandoff(handoff));
  expect(first.result.current.input).toBe("Different message from Home");
  act(() => first.result.current.setInput("Edited Home message"));
  first.unmount();

  const second = renderHook(({ owner }) => useTalkDrafts(owner), { initialProps: { owner: "reviewer" } });
  expect(second.result.current.input).toBe("Edited Home message");
  act(() => second.result.current.acceptHandoff(handoff));
  expect(second.result.current.input).toBe("Edited Home message");
  act(() => second.result.current.restoreDraft(second.result.current.recoverable[0].id));
  expect(second.result.current.input).toBe("Unsent message from Talk");
  expect(second.result.current.recoverable.map(draft => draft.text)).toEqual(["Edited Home message"]);

  second.rerender({ owner: "another-account" });
  expect(second.result.current.input).toBe("");
  expect(second.result.current.recoverable).toEqual([]);
  act(() => second.result.current.setInput("Other account's draft"));
  second.rerender({ owner: "reviewer" });
  expect(second.result.current.input).toBe("Unsent message from Talk");
  expect(second.result.current.recoverable.map(draft => draft.text)).toEqual(["Edited Home message"]);
});

it("keeps unsent text in memory and identifies when both device stores are blocked", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("Disabled", "SecurityError"); });
  const first = renderHook(() => useTalkDrafts("storage-blocked-reviewer"));
  act(() => first.result.current.setInput("Draft with device storage blocked"));
  expect(first.result.current.volatile).toBe(true);
  first.unmount();

  const next = renderHook(() => useTalkDrafts("storage-blocked-reviewer"));
  expect(next.result.current.input).toBe("Draft with device storage blocked");
  expect(next.result.current.volatile).toBe(true);
  expect(localStorage.getItem(talkDeviceKey("composer", "storage-blocked-reviewer"))).toBeNull();
  expect(sessionStorage.getItem(talkDeviceKey("composer", "storage-blocked-reviewer"))).toBeNull();
});
