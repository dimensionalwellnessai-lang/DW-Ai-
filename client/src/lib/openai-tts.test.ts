import { expect, it, vi, afterEach, beforeEach } from "vitest";
import { speakOpenAI, isSpeaking, stop } from "./openai-tts";
const play = vi.fn(async () => {}),
  pause = vi.fn(),
  cancel = vi.fn(),
  speak = vi.fn(),
  revoke = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  vi.stubGlobal("speechSynthesis", { cancel, speak });
  vi.stubGlobal("SpeechSynthesisUtterance", class {});
  vi.stubGlobal(
    "Audio",
    class {
      play = play;
      pause = pause;
    }
  );
  vi.stubGlobal("URL", { createObjectURL: () => "blob:fixture", revokeObjectURL: revoke });
});
afterEach(() => {
  stop();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
it("cancels a pending request without starting the fallback", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (_u, { signal }) =>
        new Promise((_r, j) => signal.addEventListener("abort", () => j(Error("cancelled"))))
    )
  );
  const done = speakOpenAI("walk");
  stop();
  await done;
  expect(speak).not.toHaveBeenCalled();
  expect(play).not.toHaveBeenCalled();
});
it("releases audio and resolves on exit", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, blob: async () => new Blob() }))
  );
  const done = speakOpenAI("walk");
  await vi.waitFor(() => expect(isSpeaking()).toBe(true));
  window.dispatchEvent(new Event("pagehide"));
  await done;
  expect(revoke).toHaveBeenCalledOnce();
  expect(pause).toHaveBeenCalled();
  expect(isSpeaking()).toBe(false);
});
it("stops fallback speech too", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: false }))
  );
  const done = speakOpenAI("walk");
  await vi.waitFor(() => expect(speak).toHaveBeenCalledOnce());
  stop();
  await done;
  expect(cancel).toHaveBeenCalledOnce();
});
