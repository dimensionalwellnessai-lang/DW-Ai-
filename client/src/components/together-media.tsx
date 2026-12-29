import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Move } from "@shared/guided-workout";
import { supportsPose } from "@/lib/local-pose";

const LocalPoseCoach = lazy(() => import("./local-pose-coach"));
type Recognition = {
  processLocally: boolean;
  continuous: boolean;
  lang: string;
  start: () => void;
  abort: () => void;
  onresult: (e: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void;
  onerror: () => void;
  onend: () => void;
};
export function LocalControls({
  prompt,
  onCommand,
  move,
}: {
  prompt: string;
  onCommand: (message: string) => void;
  move?: Move;
}) {
  const [listen, L] = useState(false),
    [read, R] = useState(false),
    [mirror, M] = useState(false),
    [error, E] = useState("");
  const [coachedMove, setCoachedMove] = useState<Move>();
  const coaching = supportsPose(move) && coachedMove === move;
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!mirror) setCoachedMove(undefined);
  }, [mirror]);
  useEffect(() => setCoachedMove(undefined), [move]);
  const handler = useRef(onCommand);
  handler.current = onCommand;
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        L(false);
        R(false);
        M(false);
      }
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);
  useEffect(() => {
    if (!mirror) return;
    let closed = false,
      stream: MediaStream | undefined;
    async function preview() {
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
          audio: false,
        });
        if (closed || !video.current) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        video.current.srcObject = s;
      } catch {
        if (!closed) {
          M(false);
          E("Camera unavailable. You can continue without it.");
        }
      }
    }
    void preview();
    return () => {
      closed = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [mirror]);
  useEffect(() => {
    if (!read) return;
    const synth = window.speechSynthesis;
    const voice = synth?.getVoices().find((v) => v.localService && v.lang.startsWith("en"));
    if (!voice) {
      R(false);
      E("No local English voice is ready. Try again or use text.");
      return;
    }
    const line = new SpeechSynthesisUtterance(prompt);
    line.voice = voice;
    synth.speak(line);
    return () => synth.cancel();
  }, [read, prompt]);
  useEffect(() => {
    if (!listen) return;
    const w = window as unknown as {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    let closed = false,
      rec: Recognition | undefined;
    function failed() {
      if (!closed) {
        L(false);
        E("On-device speech recognition unavailable. Type or tap a command instead.");
      }
    }
    try {
      if (!C) throw Error();
      const mic = new C();
      if (!("processLocally" in mic)) throw Error();
      mic.processLocally = true;
      if (mic.processLocally !== true) throw Error();
      rec = mic;
      mic.continuous = true;
      mic.lang = "en-US";
      mic.onresult = (e) => {
        const r = e.results[e.resultIndex];
        if (
          !closed &&
          r.isFinal &&
          /^dw[, ]+/i.test(r[0].transcript.trim()) &&
          !window.speechSynthesis?.speaking
        )
          handler.current(r[0].transcript);
      };
      mic.onend = () => {
        if (!closed) L(false);
      };
      mic.onerror = failed;
      mic.start();
    } catch {
      failed();
    }
    return () => {
      closed = true;
      rec?.abort();
    };
  }, [listen]);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          aria-pressed={read}
          onClick={() => {
            E("");
            R(!read);
          }}
        >
          {read ? "Mute" : "Read aloud"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          aria-pressed={listen}
          onClick={() => {
            E("");
            L(!listen);
          }}
        >
          {listen ? "Stop listening" : "Enable voice commands"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          aria-pressed={mirror}
          onClick={() => {
            E("");
            M(!mirror);
          }}
        >
          {mirror ? "Close camera" : "Open camera mirror"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Device support varies. Say “DW, pause” or “DW, done.” Audio and video stay on this device.
      </p>
      {mirror && (
        <video
          aria-label="Local mirror"
          className="rounded-lg max-h-48 mx-auto -scale-x-100"
          autoPlay
          playsInline
          muted
          ref={video}
        />
      )}
      {mirror && supportsPose(move) && (
        <>
          <Button size="sm" variant="outline" aria-pressed={coaching} onClick={() => setCoachedMove(coaching ? undefined : move)}>
            {coaching ? "Turn off camera coach" : "Use camera coach for this move"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Camera coaching estimates reps on your device. The first use may download a public model from Google.
          </p>
          {coaching && <Suspense fallback={<p role="status">Loading the on-device coach…</p>}>
            <LocalPoseCoach video={video} move={move} />
          </Suspense>}
        </>
      )}
      {error && <p role="status">{error}</p>}
    </div>
  );
}
