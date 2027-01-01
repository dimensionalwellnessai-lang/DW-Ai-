import { completedAudioMessage } from "@shared/realtime-output";
import { isBundledIOS } from "@/lib/bundled-ios";
import { useState, useRef, useEffect } from "react";
import { Mic, MicOff, X } from "lucide-react";
import { DW_MODES, type DWMode } from "@shared/dw-persona";
import { Brand } from "@/features/lake/Brand";

interface DWVoiceConversationProps {
  messages: { role: string; content: string }[];
  onSend: (text: string) => void;
  onAssistantTranscript?: (text: string) => void;
  userContextSummary?: string;
  initialMode?: DWMode;
  ownerId?: string;
  live?: boolean;
  onClose: () => void;
}

type State = "ready" | "connecting" | "connected" | "error";

export function DWVoiceConversation(props: DWVoiceConversationProps) {
  const shell = useRef<HTMLDialogElement>(null);
  const [state, show] = useState<State>("ready");
  const [status, say] = useState("Voice is off");
  const [muted, mute] = useState(false);
  const [context, share] = useState(false);
  const [mode, choose] = useState<DWMode>(props.initialMode ?? "companion");
  const [reason, explain] = useState("");
  const [why, toggle] = useState(false);
  const [userText, user] = useState("");
  const [answer, reply] = useState("");
  const [problem, warn] = useState("");
  const current = useRef(props);
  current.current = props;
  const session = useRef<{ end: () => void; toggle: () => void }>();
  const live = !!props.ownerId && props.live === true;
  const active = state === "connected" || state === "connecting";
  const close = () => {
    session.current?.end();
    props.onClose();
  };
  useEffect(() => {
    const node = shell.current!;
    node.showModal();
    return () => {
      session.current?.end();
      node.close();
    };
  }, []);
  useEffect(() => {
    if (!live && session.current) {
      session.current.end();
      show("ready");
      say("Voice is off");
    }
  }, [live]);

  async function start() {
    if (!live || session.current || document.hidden) return;
    let pc: RTCPeerConnection | undefined,
      dc: RTCDataChannel | undefined,
      stream: MediaStream | undefined;
    let audio: HTMLAudioElement | undefined;
    const abort = new AbortController();
    let stopped = false,
      mutedNow = false,
      buffer = "",
      responseId = "",
      previewItem: string | undefined,
      previewDone = "",
      activeMode = mode,
      turn = 0;
    const transcripts = new Set<string>();
    const online = () => !stopped && !abort.signal.aborted;
    const timer = setTimeout(
      () => fail("Voice took too long to connect. Check your connection."),
      30000
    );
    function end() {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer);
      abort.abort();
      stream?.getTracks().forEach((t) => t.stop());
      if (audio) {
        audio.pause();
        audio.srcObject = null;
      }
      dc?.close();
      pc?.close();
      session.current = undefined;
    }
    function fail(message: string) {
      if (!online()) return;
      end();
      if (responseId) reply("");
      show("error");
      say("Microphone off");
      warn(message);
      mute(false);
    }
    function send(event: object) {
      if (!online() || dc?.readyState !== "open") return;
      try {
        dc.send(JSON.stringify(event));
      } catch {
        fail("The voice connection ended.");
      }
    }
    function speakStatus(text: string) {
      if (online() && !mutedNow) say(text);
    }
    async function adapt(message: string) {
      const token = ++turn;
      try {
        const res = await fetch("/api/realtime/pick-mode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: abort.signal,
          body: JSON.stringify({
            message,
            previousMode: activeMode,
            expectedOwner: props.ownerId,
            includeContext: context,
          }),
        });
        if (!online() || turn !== token) return;
        if (res.status === 409 || res.status === 401)
          return fail("Your account changed. Reopen voice.");
        if (!res.ok) return;
        const next = await res.json();
        const def = DW_MODES.find((m) => m.id === next.mode);
        if (!online() || turn !== token || !def || next.locked || !next.applied) return;
        explain(next.reason || "");
        if (def.id === activeMode) return;
        activeMode = def.id;
        choose(activeMode);
        send({
          type: "conversation.item.create",
          item: {
            type: "message",
            role: "system",
            content: [{ type: "input_text", text: def.systemAddendum }],
          },
        });
      } catch {
        /* A role update is optional. */
      }
    }
    function receive(raw: string) {
      if (!online()) return;
      let event;
      try {
        event = JSON.parse(raw);
      } catch {
        return;
      }
      const text = typeof event?.transcript === "string" ? event.transcript.trim() : "";
      const id = event?.item_id || event?.response_id;
      switch (event?.type) {
        case "input_audio_buffer.speech_started":
          speakStatus("Listening…");
          break;
        case "input_audio_buffer.speech_stopped":
          speakStatus("Thinking…");
          break;
        case "conversation.item.input_audio_transcription.failed":
          speakStatus("I missed that. Try again.");
          break;
        case "conversation.item.input_audio_transcription.completed":
          if (text && (!id || !transcripts.has("u" + id))) {
            if (id) transcripts.add("u" + id);
            user(text);
            current.current.onSend(text);
            void adapt(text);
          }
          break;
        case "response.created": {
          const next = event.response?.id;
          if (typeof next !== "string" || !next.trim() || transcripts.has("r:" + next)) break;
          transcripts.add("r:" + next);
          responseId = next;
          previewItem = undefined;
          previewDone = buffer = "";
          reply("");
          speakStatus("Thinking…");
          break;
        }
        case "response.output_audio.delta":
        case "response.audio.delta":
          if (responseId && event.response_id === responseId) speakStatus("DW is speaking");
          break;
        case "response.output_audio_transcript.delta":
        case "response.audio_transcript.delta":
        case "response.output_audio_transcript.done":
        case "response.audio_transcript.done": {
          // Transcript completion can also accompany a cancelled response.
          // Preview captions now. Commit only the matching completed turn below.
          if (
            !responseId ||
            event.response_id !== responseId ||
            typeof event.item_id !== "string" ||
            !event.item_id.trim() ||
            (previewItem !== undefined && event.item_id !== previewItem) ||
            event.output_index !== 0 ||
            event.content_index !== 0 ||
            previewDone
          )
            break;
          previewItem = event.item_id;
          if (event.type.endsWith(".done")) {
            previewDone = text;
            if (text) reply(text.slice(-600));
          } else if (typeof event.delta === "string") {
            buffer = (buffer + event.delta).slice(-600);
            reply(buffer);
          }
          break;
        }
        case "response.done": {
          const r = event.response;
          if (!responseId || r?.id !== responseId) break;
          const final = completedAudioMessage(r, responseId, previewItem);
          responseId = "";
          if (!final || (previewDone && final.transcript !== previewDone)) {
            reply("");
            if (r.status === "failed") return fail("Voice could not finish that reply.");
            speakStatus(r.status === "cancelled" ? "Listening…" : "Reply incomplete. Please try again.");
            break;
          }
          if (!transcripts.has("a:" + final.id)) {
            transcripts.add("a:" + final.id);
            reply(final.transcript.slice(-600));
            current.current.onAssistantTranscript?.(final.transcript);
          }
          speakStatus("Your turn");
          break;
        }
        case "error":
          fail("Voice stopped. Your chat is still here.");
          break;
      }
    }
    session.current = {
      end,
      toggle: () => {
        if (!stream || !online()) return;
        mutedNow = !mutedNow;
        stream.getAudioTracks().forEach((track) => (track.enabled = !mutedNow));
        mute(mutedNow);
        say(mutedNow ? "Microphone muted" : "Listening…");
      },
    };
    const interrupt = () => fail("Voice paused. Tap Retry voice when you’re ready.");
    window.addEventListener("offline", interrupt, { signal: abort.signal });
    window.addEventListener("pagehide", interrupt, { signal: abort.signal });
    window.addEventListener("dwai:interrupt-media", interrupt, { signal: abort.signal });
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) interrupt();
      },
      { signal: abort.signal }
    );
    show("connecting");
    say("Connecting…");
    warn("");
    mute(false);
    try {
      if (
        !navigator.onLine ||
        !navigator.mediaDevices?.getUserMedia ||
        typeof RTCPeerConnection === "undefined"
      )
        return fail("Live voice needs an internet connection and a supported microphone.");
      const mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      if (!online()) {
        mic.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = mic;
      const track = mic.getAudioTracks()[0];
      if (!track || track.readyState === "ended") return fail("Microphone unavailable.");
      track.addEventListener("ended", () => fail("Microphone disconnected."), {
        signal: abort.signal,
      });
      const response = await fetch("/api/realtime/session", {
        method: "POST",
        signal: abort.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedOwner: props.ownerId,
          mode: activeMode,
          includeContext: context,
          userContextSummary: context ? props.userContextSummary : undefined,
        }),
      });
      if (!online()) return;
      if (!response.ok)
        return fail(
          response.status === 429
            ? "Voice limit reached. Continue in chat."
            : response.status === 401 || response.status === 409
              ? "Sign in again to start voice."
              : "Live voice is unavailable. Continue in chat or try again."
        );
      const data = await response.json();
      if (!online()) return;
      if (!data.clientSecret) return fail("Couldn’t authorize voice.");
      if (data.modeReason) explain(data.modeReason);
      pc = new RTCPeerConnection();
      audio = new Audio();
      audio.autoplay = true;
      pc.ontrack = (e) => {
        if (!online() || !audio) return;
        audio.srcObject = e.streams[0] ?? new MediaStream([e.track]);
        void audio.play().catch(() => fail("Audio playback was blocked. Check audio permissions."));
      };
      pc.addTrack(track, stream);
      pc.onconnectionstatechange = () => {
        if (pc && ["failed", "disconnected", "closed"].includes(pc.connectionState))
          fail("Voice disconnected. Your microphone is off.");
      };
      dc = pc.createDataChannel("oai-events");
      dc.onopen = () => {
        if (!online()) return;
        clearTimeout(timer);
        show("connected");
        speakStatus("Listening…");
        send({
          type: "response.create",
          response: {
            output_modalities: ["audio"],
            instructions: "Greet the user briefly. Then listen.",
          },
        });
      };
      dc.onerror = dc.onclose = () => fail("The voice connection ended.");
      dc.onmessage = (e) => receive(e.data);
      const offer = await pc.createOffer();
      if (!online()) return;
      await pc.setLocalDescription(offer);
      if (!online()) return;
      const result = await fetch("https://api.openai.com/v1/realtime/calls", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + data.clientSecret,
          "Content-Type": "application/sdp",
        },
        body: offer.sdp,
        signal: abort.signal,
      });
      if (!result.ok) return fail("Couldn’t establish the voice connection.");
      const sdp = await result.text();
      if (online()) await pc.setRemoteDescription({ type: "answer", sdp });
    } catch (e) {
      fail(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Microphone access is off. Allow access in your browser or use chat."
          : "Couldn’t start voice. Check your microphone and connection."
      );
    }
  }
  return (
    <dialog
      ref={shell}
      data-testid="voice-conversation"
      className="dw-voice"
      aria-labelledby="dw-call-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="dw-voice-sheet">
        <header>
          <button
            type="button"
            autoFocus
            aria-label="Close voice"
            data-testid="button-voice-close"
            onClick={close}
          >
            <X />
          </button>
          <Brand />
          {active ? (
            <button
              data-testid="button-voice-mute"
              aria-label={muted ? "Unmute" : "Mute"}
              aria-pressed={muted}
              disabled={state !== "connected"}
              onClick={() => session.current?.toggle()}
            >
              {muted ? <MicOff /> : <Mic />}
            </button>
          ) : (
            <span />
          )}
        </header>
        <div className="dw-voice-body">
          <h1 id="dw-call-title">Talk with DW</h1>
          <p role="status" data-testid="text-voice-status">
            {status}
          </p>
          {!live ? (
            <p data-testid="voice-unavailable">
              {isBundledIOS()
                ? "Live voice needs a connected service. Close this window to return to device tools."
                : !props.ownerId
                ? "Sign in for live voice. You can keep typing as a guest."
                : props.live === undefined
                  ? "Live voice hasn’t been confirmed. You can continue typing."
                  : "Live voice is unavailable here. You can still type to DW."}
            </p>
          ) : (
            <>
              {problem && (
                <p role="alert" data-testid="text-voice-error">
                  {problem}
                </p>
              )}
              {!active && (
                <>
                  <p>
                    DW’s voice is AI-generated. Starting a call sends microphone audio to the voice service. Transcripts appear
                    in this chat.
                  </p>
                  <label>
                    <input
                      type="checkbox"
                      checked={context}
                      onChange={(e) => share(e.target.checked)}
                    />{" "}
                    Include my profile, wellness context and recent chat
                  </label>
                  <button className="dw-primary" onClick={start}>
                    {state === "error" ? "Retry voice" : "Start voice"}
                  </button>
                </>
              )}
              {state === "connected" && (
                <>
                  <button
                    data-testid="button-voice-mode-label"
                    onClick={() => toggle(!why)}
                    aria-expanded={why}
                  >
                    DW · {DW_MODES.find((m) => m.id === mode)?.label}
                  </button>
                  {why && (
                    <p data-testid="text-voice-mode-reason">
                      {reason || "DW starts in companion mode and can adapt to what you say."}
                    </p>
                  )}
                </>
              )}
              {userText && <p data-testid="text-voice-user-transcript">You · {userText}</p>}
              {answer && <p data-testid="text-voice-dw-transcript">{answer}</p>}
            </>
          )}
          <button onClick={close}>
            {active ? "End call and return to chat" : "Continue typing"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
