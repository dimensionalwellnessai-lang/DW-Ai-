/**
 * OpenAI TTS client — calls the server-side /api/tts endpoint
 * which returns a generated WAV reading (Alloy voice by default).
 * Falls back to browser speech synthesis if the server is unavailable.
 */

type OAIVoice = "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer";

interface TTSOptions {
  voice?: OAIVoice;
  speed?: number;
}

let active: AbortController | undefined;
let playing = false;
export async function speakOpenAI(text: string, opts: TTSOptions = {}): Promise<void> {
  stop();
  if (!text.trim() || document.hidden) return;
  const speed = Number.isFinite(opts.speed) ? Math.max(0.25, Math.min(4, opts.speed!)) : 1;
  const controller = new AbortController();
  active = controller;
  const { signal } = controller;
  const finish = () => controller.abort();
  const hide = () => {
    if (document.hidden) finish();
  };
  window.addEventListener("pagehide", finish);
  window.addEventListener("dwai:interrupt-media", finish);
  document.addEventListener("visibilitychange", hide);
  let url: string | undefined;
  let timeout = setTimeout(finish, 15000);
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice: opts.voice ?? "alloy" }),
      signal,
    });
    if (!res.ok) throw Error("Audio unavailable");
    const blob = await res.blob();
    if (signal.aborted) return;
    clearTimeout(timeout);
    url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.playbackRate = speed;
    try {
      await new Promise<void>((resolve, reject) => {
        audio.onended = () => resolve();
        audio.onerror = () => reject(Error("Playback failed"));
        signal.addEventListener(
          "abort",
          () => {
            audio.pause();
            resolve();
          },
          { once: true }
        );
        playing = true;
        void audio.play().catch(reject);
      });
    } finally {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
    }
  } catch {
    if (
      signal.aborted ||
      !window.speechSynthesis ||
      typeof SpeechSynthesisUtterance === "undefined"
    )
      return;
    clearTimeout(timeout);
    await new Promise<void>((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.rate = speed;
      u.onend = u.onerror = () => resolve();
      signal.addEventListener(
        "abort",
        () => {
          window.speechSynthesis.cancel();
          resolve();
        },
        { once: true }
      );
      playing = true;
      try {
        window.speechSynthesis.speak(u);
      } catch {
        resolve();
      }
    });
  } finally {
    clearTimeout(timeout);
    if (url) URL.revokeObjectURL(url);
    window.removeEventListener("pagehide", finish);
    window.removeEventListener("dwai:interrupt-media", finish);
    document.removeEventListener("visibilitychange", hide);
    if (active === controller) {
      active = undefined;
      playing = false;
    }
  }
}
export function stop() {
  active?.abort();
  active = undefined;
  playing = false;
}
export function isSpeaking() {
  return playing && !!active && !active.signal.aborted;
}
