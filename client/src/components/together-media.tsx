import { isMovementStop } from "@shared/movement-stop";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Move } from "@shared/guided-workout";
import { supportsPose } from "@/lib/local-pose";
import { cameraLabels, useWorkoutCamera } from "@/hooks/use-workout-camera";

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
  const { listen, L, error: micError, clear } = useActivityCommands(onCommand);
  const [read, R] = useState(false),
    [error, E] = useState("");
  const [coachedMove, setCoachedMove] = useState<Move>();
  const coaching = supportsPose(move) && coachedMove === move;
  const video = useRef<HTMLVideoElement>(null);
  const camera = useWorkoutCamera(video);
  useEffect(() => setCoachedMove(undefined), [move, camera.facing]);

  useEffect(() => {
    const stop = () => {
      L(false);
      R(false);
    };
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    window.addEventListener("dwai:interrupt-media", stop);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("dwai:interrupt-media", stop);
    };
  }, []);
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
  return (
    <div className="space-y-2">
      {micError && <p role="status">{micError}</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          className="min-h-11"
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
          className="min-h-11"
          aria-pressed={listen}
          onClick={() => {
            E("");
            clear();
            L(!listen);
          }}
        >
          {listen ? "Stop listening" : "Enable voice commands"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="min-h-11"
          aria-pressed={camera.requested}
          onClick={() => {
            if (camera.requested) camera.closeCamera();
            else camera.openCamera();
          }}
        >
          {camera.requested ? "Close camera" : "Open camera mirror"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Device support varies. Say “DW, pause” or “DW, done.” Audio and video stay on this device.
      </p>
      {camera.message && (
        <p role="status" className="text-sm">
          {camera.message}
        </p>
      )}
      {camera.requested && (
        <div className="space-y-2 rounded-lg border p-2">
          <video
            aria-label="Local mirror"
            className={`aspect-[4/3] max-h-[45dvh] w-full rounded-md bg-black object-contain ${camera.facing === "user" ? "-scale-x-100" : ""}`}
            autoPlay
            playsInline
            muted
            ref={video}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            {camera.facing ? (
              <p className="text-sm text-muted-foreground">{cameraLabels[camera.facing]}</p>
            ) : (
              <p role="status" className="text-sm text-muted-foreground">
                Opening camera…
              </p>
            )}
            {camera.canSwitch && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="min-h-11"
                aria-disabled={!camera.facing}
                onClick={camera.switchCamera}
              >
                {camera.switchFrom === "user" ? "Switch to rear camera" : "Switch to front camera"}
              </Button>
            )}
          </div>
        </div>
      )}
      {camera.facing && supportsPose(move) && (
        <>
          <Button
            size="sm"
            variant="outline"
            className="min-h-11"
            aria-pressed={coaching}
            onClick={() => setCoachedMove(coaching ? undefined : move)}
          >
            {coaching ? "Turn off camera coach" : "Use camera coach for this move"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Camera coaching estimates reps on your device. Check counts before logging.
          </p>
          {coaching && (
            <Suspense fallback={<p role="status">Loading the on-device coach…</p>}>
              <LocalPoseCoach video={video} move={move} />
            </Suspense>
          )}
        </>
      )}
      {error && <p role="status">{error}</p>}
    </div>
  );
}

export function useActivityCommands(onCommand: (value: string) => void) {
  const [listen, L] = useState(false),
    [error, E] = useState("");
  const handler = useRef(onCommand);
  handler.current = onCommand;
  useEffect(() => {
    const off = () => L(false);
    const change = () => {
      if (document.hidden) off();
    };
    window.addEventListener("pagehide", off);
    window.addEventListener("dwai:interrupt-media", off);
    document.addEventListener("visibilitychange", change);
    return () => {
      window.removeEventListener("pagehide", off);
      window.removeEventListener("dwai:interrupt-media", off);
      document.removeEventListener("visibilitychange", change);
    };
  }, []);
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
          (!window.speechSynthesis?.speaking || isMovementStop(r[0].transcript))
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
      try {
        rec?.abort();
      } catch {
        /* Already released by browser */
      }
    };
  }, [listen]);
  return { listen, L, error, clear: () => E("") };
}
