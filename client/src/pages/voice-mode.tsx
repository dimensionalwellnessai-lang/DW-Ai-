import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation, useSearch } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, Keyboard, Send, Settings, Volume2, VolumeX, ChevronLeft, Heart } from "lucide-react";
import { TriggerProtocolSheet } from "@/components/triggers/trigger-protocol-sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useSupportExperience } from "@/hooks/use-support-experience";
import { useLearningPreferences } from "@/hooks/use-learning-preferences";
import { learningChoices } from "@shared/learning-preferences";
import { ttsService } from "@/lib/tts-service";
import { useAssistantLaunch, getVoicePreferences, saveVoicePreferences } from "@/hooks/use-assistant-launch";
import { usePageMeta } from "@/hooks/use-page-meta";
import { useToast } from "@/hooks/use-toast";
import { logAssistantAction } from "@/lib/assistant-analytics";

type VoiceState = "idle" | "listening" | "processing" | "speaking" | "error";
type InputMode = "voice" | "text";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  suggestion?: { kind: "trigger_protocol"; reason?: string } | { kind: string; [k: string]: unknown };
  triggeredByUserMessage?: string;
}

import type { SpeechRecognitionEvent, SpeechRecognitionErrorEvent, SpeechRecognitionInstance, SpeechRecognitionConstructor } from "@/lib/speech-recognition";


function getSpeechRecognition(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

function MicOrb({ voiceState, onClick }: { voiceState: VoiceState; onClick: () => void }) {
  const isListening = voiceState === "listening";
  const isProcessing = voiceState === "processing" || voiceState === "speaking";
  const isError = voiceState === "error";

  return (
    <div className="relative flex items-center justify-center w-40 h-40">
      {isListening && (
        <>
          <span className="absolute w-40 h-40 rounded-full bg-primary/8 animate-ping" style={{ animationDuration: "2s" }} />
          <span className="absolute w-32 h-32 rounded-full bg-primary/12 animate-ping" style={{ animationDuration: "1.5s", animationDelay: "0.2s" }} />
          <span className="absolute w-24 h-24 rounded-full bg-primary/18 animate-ping" style={{ animationDuration: "1.2s", animationDelay: "0.1s" }} />
        </>
      )}
      <motion.button
        type="button"
        onClick={onClick}
        disabled={isProcessing}
        aria-label={isListening ? "Stop listening" : "Start listening"}
        className={cn(
          "w-24 h-24 rounded-full flex items-center justify-center transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isListening
            ? "bg-primary shadow-2xl shadow-primary/40"
            : isError
              ? "bg-rose-500/20 border-2 border-rose-500/40"
              : "bg-primary/15 border-2 border-primary/20 hover:bg-primary/25",
        )}
        whileTap={{ scale: 0.93 }}
        data-testid="button-mic-orb"
      >
        {isProcessing ? (
          <motion.div
            className="w-8 h-8 rounded-full border-3 border-primary border-t-transparent animate-spin"
            style={{ borderWidth: 3 }}
          />
        ) : isListening ? (
          <MicOff className="w-10 h-10 text-primary-foreground" />
        ) : (
          <Mic className={cn("w-10 h-10", isError ? "text-rose-500" : "text-primary")} />
        )}
      </motion.button>
    </div>
  );
}

export default function VoiceModePage() {
  usePageMeta("Voice Mode — DW");
  const { user, isLoading, sessionUnavailable, refetch } = useAuth();
  if (isLoading) return <p role="status" className="p-5">Checking your account…</p>;
  if (sessionUnavailable) return <p role="alert" className="p-5">Reconnect before starting voice. <Button onClick={() => void refetch()}>Retry</Button></p>;
  return <VoiceSession key={user?.id ?? "guest"} owner={user?.id} />;
}

function VoiceSession({ owner }: { owner?: string }) {
  const support = useSupportExperience(owner);
  const learning = useLearningPreferences();
  const service = useQuery<{conversationLocalOnly?: boolean; openai?: {configured?: boolean}}>({
    queryKey:["/api/ai/status"], staleTime:30_000, retry:false,
  });
  const localOnly = service.data?.conversationLocalOnly;
  const speechAllowed = !service.isError && localOnly === false && service.data?.openai?.configured === true;
  const quiet = !!owner && (!support.verified || support.quiet);
  const [handsFree, setHandsFree] = useState(false);
  const handsFreeRef = useRef(false);
  const requestRef = useRef<AbortController | null>(null);
  const [, nav] = useLocation();
  const fromDayStart = new URLSearchParams(useSearch()).get("from") === "day-start";
  const { toast } = useToast();
  const context = useAssistantLaunch();
  const prefs = getVoicePreferences();

  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [selectedMode, setInputMode] = useState<InputMode>(() => getSpeechRecognition() ? "voice" : "text");
  const [messages, setMessages] = useState<Message[]>([]);
  const [textInput, setTextInput] = useState("");
  const [interim, setInterim] = useState("");
  const [speakAloud, setSpeakAloud] = useState(prefs.speakResponsesAloud);
  const micSupported = speechAllowed && !!getSpeechRecognition();
  const inputMode = micSupported ? selectedMode : "text";
  const [micNotice, setMicNotice] = useState("");
  const [triggerSheetOpen, setTriggerSheetOpen] = useState(false);
  const [triggerSheetSeed, setTriggerSheetSeed] = useState<{ feeling: string; assumption: string }>({ feeling: "", assumption: "" });

  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const transcriptRef = useRef("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const handsFreeTimer = useRef<number>();
  const startMicRef = useRef<() => void>(() => {});
  const mounted = useRef(true);
  const playbackVersion = useRef(0);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => { scrollToBottom(); }, [messages]);

  const stopMic = useCallback(() => {
    const recording = recRef.current;
    recRef.current = null;
    if (recording) {
      recording.onstart = recording.onresult = recording.onerror = recording.onend = null;
      try { recording.abort(); } catch { /* Already released */ }
    }
    window.clearTimeout(handsFreeTimer.current);
    transcriptRef.current = "";
    playbackVersion.current++;
    setInterim("");
    setVoiceState("idle");
  }, []);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || requestRef.current || document.hidden || !mounted.current) return;
    const controller = new AbortController();
    requestRef.current = controller;
    const startedPlayback = playbackVersion.current;
    const userMsg: Message = { id: crypto.randomUUID(), role: "user", content: text.trim() };
    setMessages(prev => [...prev, userMsg]);
    setVoiceState("processing");
    transcriptRef.current = "";
    setInterim("");

    try {
      const res = await fetch("/api/chat/smart", {
        method:"POST",credentials:"include",signal:controller.signal,
        headers:{ "Content-Type":"application/json", ...(owner ? {"X-DWAI-Owner":owner} : {}) },
        body:JSON.stringify({
          message: text.trim(),
          context: "talk-it-out",
          conversationHistory: messages.slice(-10).map(({role,content}) => ({role,content})),
          ...(localOnly ? { learningSupport:{enabled:learning.ready, ...learningChoices(learning.preferences)} } : {}),
        }),
      });
      if (!res.ok) throw new Error("DW-VOICE-REPLY");
      const json = await res.json() as { supportModes?: unknown; response?: string; suggestion?: { kind: string; reason?: string } };
      if (!mounted.current || controller.signal.aborted) return;
      const reply = json.response?.trim();
      if (!reply) throw new Error("Missing response");
      void logAssistantAction({
        source: context?.source ?? "internal",
        action: "voice",
        parameters: {},
        success: true,
      });

      const suggestion = json.suggestion && typeof json.suggestion === "object" && json.suggestion.kind
        ? json.suggestion
        : undefined;
      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: reply,
        ...(suggestion ? { suggestion, triggeredByUserMessage: text.trim() } : {}),
      };
      setMessages(prev => [...prev, assistantMsg]);

      const givingSpace = Array.isArray(json.supportModes) && json.supportModes.includes("space");
      if (givingSpace) {
        handsFreeRef.current = false;
        setHandsFree(false);
      }
      if (!givingSpace && speechAllowed && !quiet && !document.hidden && speakAloud && startedPlayback === playbackVersion.current && ttsService.isAvailable()) {
        setVoiceState("speaking");
        await ttsService.speak(reply);
        if (!mounted.current || startedPlayback !== playbackVersion.current) return;
        setVoiceState("idle");
        if (handsFreeRef.current && micSupported && inputMode === "voice") {
          handsFreeTimer.current = window.setTimeout(() => {
            if (handsFreeRef.current && startedPlayback === playbackVersion.current && !document.hidden) startMicRef.current();
          }, 600);
        }
      } else {
        setVoiceState("idle");
      }
    } catch {
      if (!mounted.current || controller.signal.aborted) return;
      handsFreeRef.current = false;
      setHandsFree(false);
      setVoiceState("error");
      toast({ title: "Couldn't reach DW", description: "Check your connection and try again.", variant: "destructive" });
      setMicNotice("DW couldn’t confirm a reply. Check your connection before retrying.");
    } finally {
      if (requestRef.current === controller) requestRef.current = null;
    }
  }, [messages, speakAloud, micSupported, inputMode, context, quiet, localOnly, learning, speechAllowed, owner, toast]);

  const startListening = useCallback(() => {
    if (!mounted.current || document.hidden || requestRef.current || !speechAllowed || inputMode !== "voice") return;
    const SR = getSpeechRecognition();
    if (!SR) {
      setInputMode("text");
      return;
    }
    stopMic();
    ttsService.stop();
    setMicNotice("");

    let rec: SpeechRecognitionInstance;
    try {
      rec = new SR();
    } catch {
      setInputMode("text");
      setMicNotice("Voice input couldn’t start. You can type your message here.");
      return;
    }
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onstart = () => { if (recRef.current === rec) setVoiceState("listening"); };
    rec.onresult = (e: SpeechRecognitionEvent) => {
      if (recRef.current !== rec || document.hidden) return;
      let interim = "";
      let final = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) final += r[0].transcript;
        else interim += r[0].transcript;
      }
      // An explicit stop is a local control, never a chat turn. Only act on a
      // final utterance, not a partial match inside a longer request.
      if (/^(?:(?:hey )?dw[, ]+)?(?:please )?(?:stop listening|stop recording|turn (?:the )?(?:mic|microphone) off|mute (?:the )?(?:mic|microphone))[.!?]*$/i.test(final.trim())) {
        handsFreeRef.current = false;
        setHandsFree(false);
        stopMic();
        setMicNotice("Listening stopped. Tap when you want to speak again.");
        return;
      }
      transcriptRef.current = final || transcriptRef.current;
      setInterim(interim);
    };
    rec.onerror = (e: SpeechRecognitionErrorEvent) => {
      if (recRef.current !== rec) return;
      stopMic();
      handsFreeRef.current = false;
      setHandsFree(false);
      if (e.error === "aborted") return;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setInputMode("text");
        setMicNotice("Microphone access is unavailable. You can type here or check permissions on your device.");
      } else {
        setVoiceState("error");
        setMicNotice("Voice input didn’t come through. Try again or switch to text.");
      }
    };
    rec.onend = () => {
      if (recRef.current !== rec) return;
      recRef.current = null;
      const transcript = transcriptRef.current.trim();
      if (transcript) {
        sendMessage(transcript);
      } else {
        setVoiceState("idle");
        setInterim("");
      }
    };
    recRef.current = rec;
    try {
      setVoiceState("listening");
      rec.start();
    } catch {
      stopMic();
      setInputMode("text");
      setMicNotice("Voice input couldn’t start. You can type your message here.");
    }
  }, [stopMic, sendMessage, speechAllowed, inputMode]);
  useEffect(() => { startMicRef.current = startListening; }, [startListening]);

  const toggleMic = useCallback(() => {
    if (voiceState === "listening") {
      handsFreeRef.current = false;
      setHandsFree(false);
      stopMic();
    } else if (voiceState === "idle" || voiceState === "error") {
      startListening();
    }
  }, [voiceState, stopMic, startListening]);

  const handleTextSend = () => {
    if (!textInput.trim() || requestRef.current) return;
    setMicNotice("");
    sendMessage(textInput);
    setTextInput("");
  };

  // Opening a link can never grant consent. Hands-free lasts for one active
  // session and needs an explicit Start even when a shortcut requested audio.
  const interrupt = useCallback(() => {
    handsFreeRef.current = false;
    setHandsFree(false);
    requestRef.current?.abort();
    requestRef.current = null;
    stopMic();
    ttsService.stop();
  }, [stopMic]);

  useEffect(() => {
    if (!speechAllowed || quiet) {
      handsFreeRef.current = false;
      setHandsFree(false);
      window.clearTimeout(handsFreeTimer.current);
      playbackVersion.current++;
      if (recRef.current) stopMic();
      ttsService.stop();
      setVoiceState(current => current === "speaking" ? "idle" : current);
    }
  }, [speechAllowed, quiet, stopMic]);

  useEffect(() => {
    mounted.current = true;
    const pauseInBackground = () => { if (document.hidden) interrupt(); };
    document.addEventListener("visibilitychange", pauseInBackground);
    window.addEventListener("pagehide", interrupt);
    window.addEventListener("dwai:interrupt-media", interrupt);
    return () => {
      mounted.current = false;
      document.removeEventListener("visibilitychange", pauseInBackground);
      window.removeEventListener("pagehide", interrupt);
      window.removeEventListener("dwai:interrupt-media", interrupt);
      interrupt();
    };
  }, [interrupt]);

  const statusText: Record<VoiceState, string> = {
    idle: micSupported ? "Tap to speak" : "Type your message",
    listening: "Listening…",
    processing: "Thinking…",
    speaking: "DW is speaking…",
    error: "Didn't catch that — tap to try again",
  };

  return (
    <div className="fixed inset-x-0 top-[var(--header-top)] bottom-[var(--active-bottom-nav-height,var(--sab))] flex min-h-0 flex-col bg-background" data-testid="page-voice-mode">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-border/60 px-4 py-1">
        <button
          type="button"
          className="-ml-2 flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
          onClick={() => nav(fromDayStart ? "/day/start" : "/talk", { replace: true })}
          data-testid="button-voice-back"
          aria-label={fromDayStart ? "Back to Start your day" : "Back to DW"}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="text-center">
          <h1 className="text-lg font-serif text-foreground">DW voice</h1>
        </div>
        <div className="flex items-center gap-1">
          <button
            className="flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
            onClick={() => {
              const next = !speakAloud;
              if (!next) {
                handsFreeRef.current = false;
                setHandsFree(false);
                window.clearTimeout(handsFreeTimer.current);
                playbackVersion.current++;
                ttsService.stop();
                if (voiceState === "speaking") setVoiceState("idle");
              }
              setSpeakAloud(next);
              try { saveVoicePreferences({ speakResponsesAloud: next }); }
              catch { setMicNotice("Your choice applies here. This device couldn’t save it."); }
            }}
            data-testid="button-toggle-tts"
            aria-label="Read responses aloud"
            disabled={!speechAllowed || quiet}
            aria-pressed={speechAllowed && !quiet && speakAloud}
          >
            {speechAllowed && !quiet && speakAloud ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
          <button
            className="flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
            onClick={() => {
              if (inputMode === "voice") {
                interrupt();
                setInputMode("text");
              } else if (micSupported) {
                setMicNotice("");
                setInputMode("voice");
              }
            }}
            disabled={!micSupported || voiceState === "processing"}
            data-testid="button-toggle-input-mode"
            aria-label={inputMode === "voice" ? "Switch to text" : "Switch to voice"}
          >
            {inputMode === "voice" ? <Keyboard className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>
          <button
            className="flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
            onClick={() => nav("/settings?section=voice")}
            data-testid="button-voice-settings"
            aria-label="Voice settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Conversation transcript */}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4" aria-label="Conversation transcript">
        {messages.length === 0 && (
          <div className="text-center py-8 space-y-2">
            <p className="text-base font-medium text-foreground">Hey, I'm DW.</p>
            <p className="text-sm text-muted-foreground">
              {inputMode === "voice" ? "Tap to speak. Your browser may process speech online. DW sends your words when you pause."
              : localOnly ? "Local replies only. Live voice is off. You can type here."
              : micSupported ? "Type your message or switch to voice." : "Voice input is unavailable here. You can type your message below."}
            </p>
          </div>
        )}
        <AnimatePresence initial={false}>
          {messages.map(msg => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn("max-w-[85%]", msg.role === "user" ? "ml-auto text-right" : "mr-auto")}
            >
              <p className={cn(
                "text-[10px] font-semibold uppercase tracking-wider mb-1",
                msg.role === "user" ? "text-primary/60" : "text-muted-foreground"
              )}>
                {msg.role === "user" ? "You" : "DW"}
              </p>
              <div className={cn(
                "rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                msg.role === "user"
                  ? "bg-primary text-primary-foreground rounded-tr-sm"
                  : "bg-muted/60 text-foreground rounded-tl-sm"
              )}>
                {msg.content}
              </div>
              {msg.role === "assistant" && msg.suggestion?.kind === "trigger_protocol" && (
                <div className="mt-2">
                  {typeof (msg.suggestion as { reason?: string }).reason === "string" && (
                    <p className="text-xs text-muted-foreground mb-1.5 italic">
                      {(msg.suggestion as { reason?: string }).reason}
                    </p>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1.5 border-primary/30 text-primary hover:bg-primary/5"
                    onClick={() => {
                      setTriggerSheetSeed({
                        feeling: msg.triggeredByUserMessage ?? "",
                        assumption: msg.triggeredByUserMessage ?? "",
                      });
                      setTriggerSheetOpen(true);
                    }}
                    data-testid={`button-start-trigger-reset-${msg.id}`}
                  >
                    <Heart className="h-3.5 w-3.5" />
                    Start trigger reset
                  </Button>
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {interim && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="max-w-[85%] ml-auto text-right"
          >
            <p className="text-[10px] font-semibold uppercase tracking-wider mb-1 text-primary/60">You</p>
            <div className="rounded-2xl rounded-tr-sm px-4 py-2.5 text-sm bg-primary/20 text-foreground/60 italic">
              {interim}
            </div>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>
      {localOnly && messages.length > 0 && <p className="px-5 pb-2 text-sm">Local replies only · Live voice is off</p>}
      {inputMode === "voice" && !quiet && speakAloud && <label className="flex items-center justify-center gap-2 min-h-11 text-sm">
        <input type="checkbox" checked={handsFree} onChange={e=>{
          handsFreeRef.current = e.target.checked;
          setHandsFree(e.target.checked);
          if (!e.target.checked) window.clearTimeout(handsFreeTimer.current);
        }}/> Listen again after each reply
      </label>}
      {micNotice && <p role="status" className="px-5 py-2 text-sm text-muted-foreground">{micNotice}</p>}

      {/* Center orb — only in voice mode */}
      {inputMode === "voice" && (
        <div className="flex flex-col items-center gap-3 py-4 border-t border-border/10">
          <MicOrb voiceState={voiceState} onClick={toggleMic} />
          <AnimatePresence mode="wait">
            <motion.p
              key={voiceState}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className={cn(
                "text-sm font-medium",
                voiceState === "listening" ? "text-primary" :
                voiceState === "error" ? "text-rose-500" :
                "text-muted-foreground"
              )}
            >
              {statusText[voiceState]}
            </motion.p>
          </AnimatePresence>
        </div>
      )}

      {/* Text input fallback */}
      {inputMode === "text" && (
        <div className="px-4 pb-safe-bottom pb-4 pt-3 border-t border-border/20">
          <div className="flex items-end gap-2">
            <Textarea
              value={textInput}
              onChange={e => setTextInput(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleTextSend(); } }}
              placeholder="Ask DW…"
              aria-label="Message to DW"
              className="min-h-[44px] max-h-[120px] resize-none flex-1 text-sm"
              rows={1}
              disabled={voiceState === "processing"}
              data-testid="input-voice-text"
            />
            <Button
              size="icon"
              onClick={handleTextSend}
              disabled={!textInput.trim() || voiceState === "processing"}
              data-testid="button-voice-send"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {inputMode === "text" && micSupported && (
        <div className="pb-safe-bottom pb-3 flex justify-center">
          <button
            className="min-h-11 text-sm text-muted-foreground"
            disabled={voiceState === "processing"}
            onClick={() => {setMicNotice("");setInputMode("voice");}}
          >
            Back to voice
          </button>
        </div>
      )}

      <TriggerProtocolSheet
        open={triggerSheetOpen}
        onOpenChange={setTriggerSheetOpen}
        initialFeeling={triggerSheetSeed.feeling}
        initialAssumption={triggerSheetSeed.assumption}
      />
    </div>
  );
}
