import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Mic, MicOff, Loader2, Square } from "lucide-react";
import { cn } from "@/lib/utils";

type VoiceState = "idle" | "recording" | "processing" | "error";

interface VoiceModeButtonProps {
  onTranscript: (text: string) => void;
  onError?: (error: string) => void;
  onStateChange?: (state: VoiceState) => void;
  disabled?: boolean;
  className?: string;
  size?: "default" | "sm" | "lg" | "icon";
  variant?: "default" | "ghost" | "outline";
  autoListenTrigger?: number;
}

export function VoiceModeButton({
  onTranscript,
  onError,
  onStateChange,
  disabled = false,
  className,
  size = "icon",
  variant = "ghost",
  autoListenTrigger,
}: VoiceModeButtonProps) {
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const autoTriggerRef = useRef(0);
  const current = useRef<AbortController>();
  const latest = useRef(onTranscript);
  latest.current = onTranscript;
  function cancelCapture() {
    current.current?.abort();
    current.current = undefined;
    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    if (recorder) {
      recorder.onstop = null;
      recorder.ondataavailable = null;
      if (recorder.state !== "inactive") recorder.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    chunksRef.current = [];
  }

  const setVS = useCallback(
    (s: VoiceState) => {
      setVoiceState(s);
      onStateChange?.(s);
    },
    [onStateChange]
  );

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const startRecording = useCallback(async () => {
    if (current.current || document.hidden || disabled) return;
    const controller = new AbortController();
    const signal = controller.signal;
    current.current = controller;
    const fail = (message: string) => {
      if (signal.aborted) return;
      cancelCapture();
      setVS("idle");
      onError?.(message);
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (signal.aborted) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((m) =>
        MediaRecorder.isTypeSupported(m)
      );
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (!signal.aborted && e.data.size) chunks.push(e.data);
      };
      recorder.onerror = () => fail("Recording stopped. Try again or type.");
      stream
        .getAudioTracks()
        .forEach((t) =>
          t.addEventListener("ended", () => fail("Microphone disconnected."), { signal })
        );
      recorder.onstop = async () => {
        if (signal.aborted) return;
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setVS("processing");
        const type = recorder.mimeType || mime || "audio/webm";
        const blob = new Blob(chunks, { type });
        if (!blob.size) return fail("No sound was recorded. Try again.");
        const form = new FormData();
        form.append(
          "audio",
          blob,
          "recording." + (type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm")
        );
        const timeout = setTimeout(
          () => fail("Transcription timed out. Type instead or try again."),
          20000
        );
        try {
          const res = await fetch("/api/transcribe", { method: "POST", body: form, signal });
          if (!res.ok) throw Error();
          const { text } = await res.json();
          if (signal.aborted) return;
          if (typeof text !== "string" || !text.trim())
            return fail("No words detected. Please try again.");
          cancelCapture();
          setVS("idle");
          latest.current(text.trim());
        } catch {
          fail("Transcription unavailable. Your typed draft is still here.");
        } finally {
          clearTimeout(timeout);
        }
      };
      recorder.start();
      setVS("recording");
      const stopTimer = setTimeout(() => {
        if (!signal.aborted && recorder.state === "recording") recorder.stop();
      }, 30000);
      signal.addEventListener("abort", () => clearTimeout(stopTimer), { once: true });
    } catch (e) {
      fail(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Microphone access is off. Allow access or type instead."
          : "Could not start the microphone."
      );
    }
  }, [disabled, onError, setVS]);

  const handleClick = useCallback(() => {
    if (voiceState === "recording") {
      stopRecording();
    } else if (voiceState === "idle" || voiceState === "error") {
      startRecording();
    }
  }, [voiceState, startRecording, stopRecording]);

  // Auto-listen trigger (after DW finishes speaking)
  useEffect(() => {
    if (!autoListenTrigger || autoListenTrigger === autoTriggerRef.current) return;
    autoTriggerRef.current = autoListenTrigger;
    const timer = setTimeout(() => startRecording(), 400);
    return () => clearTimeout(timer);
  }, [autoListenTrigger, startRecording]);

  useEffect(() => {
    function dismiss() {
      if (current.current) {
        cancelCapture();
        setVS("idle");
      }
    }
    function hide() {
      if (document.hidden) dismiss();
    }
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", dismiss);
    window.addEventListener("dwai:interrupt-media", dismiss);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", dismiss);
      window.removeEventListener("dwai:interrupt-media", dismiss);
      cancelCapture();
    };
  }, []);

  if (voiceState === "error") {
    return (
      <Button
        size={size}
        variant="ghost"
        onClick={handleClick}
        disabled={disabled}
        className={cn("text-destructive gap-1.5 transition-all duration-200", className)}
        data-testid="button-voice-mode"
        aria-label="Try again"
      >
        <MicOff className="w-4 h-4" />
        <span className="text-xs">Try again</span>
      </Button>
    );
  }

  return (
    <Button
      size={size}
      variant={variant}
      onClick={handleClick}
      disabled={disabled || voiceState === "processing"}
      className={cn(
        "relative transition-all duration-200",
        voiceState === "recording" && "text-red-500 bg-red-50 dark:bg-red-950/30",
        className
      )}
      data-testid="button-voice-mode"
      aria-label={
        voiceState === "recording"
          ? "Stop recording"
          : voiceState === "processing"
            ? "Transcribing..."
            : "Start voice input"
      }
    >
      {voiceState === "recording" && (
        <span className="absolute inset-0 rounded-full animate-pulse bg-red-400/20" />
      )}

      {voiceState === "processing" ? (
        <Loader2 className="w-4 h-4 animate-spin text-foreground" />
      ) : voiceState === "recording" ? (
        <Square className="w-4 h-4 fill-red-500 text-red-500" />
      ) : (
        <Mic className="w-4 h-4 text-foreground" />
      )}
    </Button>
  );
}
