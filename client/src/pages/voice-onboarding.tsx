import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useLocation, useSearch } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic,
  MicOff,
  Send,
  Keyboard,
  Loader2,
  ArrowRight,
  Pencil,
  Check,
  X,
  Sparkles,
  ChevronDown,
  Info,
} from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { VOICE_SCRIPTS } from "@/config/voiceScripts";
import { Brand } from "@/features/lake/Brand";
import { OnboardingValuePreview } from "@/components/onboarding-value-preview";
import { isFeatureEnabled } from "@/config/featureFlags";
import { usePageMeta } from "@/hooks/use-page-meta";
import { useAuth } from "@/hooks/use-auth";
import { getOnboardingReturnPath, markOnboardingComplete, ownerStorageKey } from "@/lib/onboarding";
import { EVENTS, trackEvent } from "@/lib/analytics";
import {
  ONBOARDING_INTENTS,
  ONBOARDING_LIFE_AREAS,
  ONBOARDING_REASON_OPTIONS,
  PRIORITIZATION_FORMULA,
  buildDefaultSignals,
  createFocusWindow,
  normalizeAssignments,
  normalizeSignals,
  recommendPriorityAssignments,
  type LifeAreaSignal,
  type OnboardingIntent,
  type OnboardingProfileContext,
  type OnboardingReasonId,
  type PrioritizationSnapshot,
  type PriorityAssignment,
} from "@shared/onboardingPrioritization";

// ─── Types ──────────────────────────────────────────────────────────────────

type InputMode = "voice" | "text";
type VoiceState = "idle" | "listening" | "processing" | "error";
type OnboardingPhase = "value-preview" | "intro" | "thread" | "summary";

interface ThreadMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
}

interface OnboardingSuggestion {
  id: string;
  type: "focus_point" | "path" | "system" | "plan" | "project";
  title: string;
  description: string;
  sourceReason: string;
  status: "pending" | "accepted" | "edited" | "deferred" | "removed";
  editedTitle?: string;
}

const SUGGESTION_TYPE_LABELS: Record<OnboardingSuggestion["type"], string> = {
  focus_point: "Focus Point",
  path: "Path",
  system: "System",
  plan: "Plan",
  project: "Project",
};

const SUGGESTION_TYPE_COLORS: Record<OnboardingSuggestion["type"], string> = {
  focus_point: "text-rose-500 bg-rose-500/10",
  path: "text-emerald-500 bg-emerald-500/10",
  system: "text-blue-500 bg-blue-500/10",
  plan: "text-violet-500 bg-violet-500/10",
  project: "text-amber-500 bg-amber-500/10",
};

// ─── Speech recognition shims ────────────────────────────────────────────────

import type { SpeechRecognitionEvent, SpeechRecognitionErrorEvent, SpeechRecognitionInstance, SpeechRecognitionConstructor } from "@/lib/speech-recognition";


// Synthetic message used to trigger the AI's opening greeting without any real
// user input. The backend treats it as a normal user turn; the system prompt
// instructs DW to begin with a welcoming question.
const START_ONBOARDING_TRIGGER = "[START_ONBOARDING]";

// How long (ms) to wait after an AI response before automatically restarting
// the microphone in voice mode. Gives the user a moment to read/hear the reply.
const VOICE_AUTO_RESTART_DELAY_MS = 600;

// Opening line DW shows when a returning user starts a "Full life refresh"
// (/voice-onboarding?refresh=1). It reframes the conversation as a re-sync
// rather than a first-time setup.
const REFRESH_OPENING_LINE = "Let's take stock — what's changed in your life lately?";

// localStorage keys for tracking onboarding completion state
const LS_VOICE_ONBOARDING_SKIPPED = "dw_voice_onboarding_skipped";
const LS_VOICE_ONBOARDING_COMPLETED = "dw_voice_onboarding_completed";
const LS_INPUT_MODE = "dw_voice_onboarding_input_mode";
const FOCUS_WINDOW_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Spec 13 — the 10 conversational onboarding stages surfaced to the user
// as a minimal progress strip at the top of the thread.
const ONBOARDING_STEPS = [
  "Connection",
  "Life story",
  "Direction",
  "Life areas",
  "Patterns",
  "Curiosity",
  "Pacing",
  "Summary",
  "Suggestions",
  "Launch",
] as const;

const DISPLAY_PHASES = [
  { label: "Getting to know you", start: 0, end: 3 },
  { label: "What matters", start: 4, end: 6 },
  { label: "Building your system", start: 7, end: 9 },
] as const;

// Infer the approximate current step (0-based) from the number of assistant turns.
// assistantTurnCount 0 → step 0 "Connection"; 9+ → step 9 "Launch".
// The StepProgressBar displays this as "1 of 10" through "10 of 10".
function inferStep(assistantTurnCount: number): number {
  return Math.min(assistantTurnCount, ONBOARDING_STEPS.length - 1);
}

// ─── Avatar component ─────────────────────────────────────────────────────────

function AvatarOrb({ voiceState, phase }: { voiceState: VoiceState; phase: OnboardingPhase }) {
  const isListening = voiceState === "listening";
  const isProcessing = voiceState === "processing";

  return (
    <div className="relative flex items-center justify-center">
      {/* Outer pulse rings */}
      {isListening && (
        <>
          <span className="absolute w-32 h-32 rounded-full bg-primary/10 animate-ping" />
          <span className="absolute w-24 h-24 rounded-full bg-primary/15 animate-ping [animation-delay:150ms]" />
        </>
      )}
      {/* Core orb */}
      <motion.div
        animate={{
          scale: isListening ? [1, 1.08, 1] : 1,
        }}
        transition={{ repeat: isListening ? Infinity : 0, duration: 1.4, ease: "easeInOut" }}
        className={cn(
          "w-20 h-20 rounded-full flex items-center justify-center transition-colors duration-300",
          isListening ? "bg-primary shadow-lg shadow-primary/30" : "bg-primary/10"
        )}
      >
        {isProcessing ? (
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        ) : isListening ? (
          <Mic className="w-8 h-8 text-primary-foreground" />
        ) : (
          <Mic className="w-8 h-8 text-primary" />
        )}
      </motion.div>
    </div>
  );
}

// ─── Step progress bar ────────────────────────────────────────────────────────

function StepProgressBar({ currentStep }: { currentStep: number }) {
  const total = ONBOARDING_STEPS.length;
  const stepLabel = ONBOARDING_STEPS[Math.min(currentStep, total - 1)];
  const currentPhase =
    DISPLAY_PHASES.find((phase) => currentStep >= phase.start && currentStep <= phase.end) ??
    DISPLAY_PHASES[DISPLAY_PHASES.length - 1];
  const currentPhaseNumber = DISPLAY_PHASES.indexOf(currentPhase) + 1;
  const pct = Math.round(((currentStep + 1) / total) * 100);

  return (
    <section
      role="region"
      aria-label="Onboarding progress"
      className="px-4 py-2 border-b bg-background/80"
    >
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
          {currentPhase.label}
        </span>
        <span className="text-[10px] text-muted-foreground" aria-live="polite">
          {currentPhaseNumber} of {DISPLAY_PHASES.length}
        </span>
      </div>
      <div
        className="h-1 rounded-full bg-muted overflow-hidden"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Phase ${currentPhaseNumber} of ${DISPLAY_PHASES.length}: ${currentPhase.label}. Step ${currentStep + 1} of ${total}: ${stepLabel}`}
      >
        <motion.div
          className="h-full bg-primary rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.4, ease: "easeOut" }}
        />
      </div>
    </section>
  );
}

// ─── Editable message row ─────────────────────────────────────────────────────

interface EditableUserMessageProps {
  message: ThreadMessage;
  onRegenerate: (id: string, newContent: string) => void;
  disabled?: boolean;
}

function EditableUserMessage({ message, onRegenerate, disabled }: EditableUserMessageProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editing) textareaRef.current?.focus();
  }, [editing]);

  const handleSave = () => {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== message.content) {
      onRegenerate(message.id, trimmed);
    }
    setEditing(false);
  };

  const handleCancel = () => {
    setDraft(message.content);
    setEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSave();
    }
    if (e.key === "Escape") handleCancel();
  };

  return (
    <div className="group relative border-l-4 border-primary/40 pl-4 py-2">
      <p className="text-xs uppercase tracking-wider font-medium text-muted-foreground mb-1">You</p>
      {editing ? (
        <div className="space-y-2">
          <Textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            className="min-h-[48px] max-h-[160px] resize-none text-sm"
            rows={2}
            data-testid="input-edit-message"
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={handleSave}
              disabled={!draft.trim() || disabled}
              data-testid="button-save-edit"
            >
              <Send className="w-3 h-3 mr-1" />
              Send
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleCancel}
              data-testid="button-cancel-edit"
            >
              <X className="w-3 h-3 mr-1" />
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-2">
          <p className="text-base leading-relaxed whitespace-pre-line break-words flex-1">
            {message.content}
          </p>
          {!disabled && (
            <button
              onClick={() => setEditing(true)}
              className="shrink-0 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-1 rounded hover:bg-muted"
              aria-label="Edit message"
              data-testid="button-edit-message"
            >
              <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Suggestion card ─────────────────────────────────────────────────────────

interface SuggestionCardProps {
  suggestion: OnboardingSuggestion;
  index: number;
  onUpdate: (id: string, patch: Partial<OnboardingSuggestion>) => void;
  disabled?: boolean;
}

function SuggestionCard({ suggestion: s, index, onUpdate, disabled }: SuggestionCardProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(s.editedTitle ?? s.title);
  const [showReason, setShowReason] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const isRemoved = s.status === "removed";
  const isDeferred = s.status === "deferred";
  const isAccepted = s.status === "accepted" || s.status === "edited";

  const colorClass = SUGGESTION_TYPE_COLORS[s.type];
  const typeLabel = SUGGESTION_TYPE_LABELS[s.type];

  const handleAccept = () => onUpdate(s.id, { status: "accepted" });
  const handleDefer = () => onUpdate(s.id, { status: "deferred" });
  const handleRemove = () => onUpdate(s.id, { status: "removed" });
  const handleRestore = () => onUpdate(s.id, { status: "pending" });

  const handleSaveEdit = () => {
    const trimmed = draft.trim();
    if (trimmed) {
      onUpdate(s.id, { status: "edited", editedTitle: trimmed });
    }
    setEditing(false);
  };

  const displayTitle = s.status === "edited" && s.editedTitle ? s.editedTitle : s.title;

  if (isRemoved) {
    return (
      <motion.div
        initial={{ opacity: 1 }}
        animate={{ opacity: 0.4 }}
        className="flex items-center justify-between px-4 py-3 rounded-xl border border-dashed border-border text-muted-foreground text-sm"
        data-testid={`suggestion-card-${s.id}`}
      >
        <span className="line-through">{displayTitle}</span>
        <button
          onClick={handleRestore}
          className="text-xs text-primary underline ml-2"
          disabled={disabled}
        >
          restore
        </button>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: isDeferred ? 0.55 : 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className={cn(
        "rounded-2xl border p-4 space-y-3 transition-all",
        isAccepted ? "border-primary/30 bg-primary/5" : "border-border bg-card",
        isDeferred && "border-dashed"
      )}
      data-testid={`suggestion-card-${s.id}`}
    >
      {/* Header row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 flex-1 min-w-0">
          <span
            className={cn(
              "text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 mt-0.5",
              colorClass
            )}
          >
            {typeLabel}
          </span>
          <div className="flex-1 min-w-0">
            {editing ? (
              <div className="flex gap-1">
                <input
                  ref={inputRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveEdit();
                    if (e.key === "Escape") {
                      setDraft(s.editedTitle ?? s.title);
                      setEditing(false);
                    }
                  }}
                  className="flex-1 text-sm font-medium bg-transparent border-b border-primary outline-none pb-0.5"
                  disabled={disabled}
                  data-testid={`input-suggestion-title-${s.id}`}
                />
                <button
                  onClick={handleSaveEdit}
                  className="text-primary"
                  disabled={disabled}
                  aria-label="Save"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    setDraft(s.editedTitle ?? s.title);
                    setEditing(false);
                  }}
                  className="text-muted-foreground"
                  aria-label="Cancel"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <p
                className={cn(
                  "text-sm font-medium leading-snug",
                  isDeferred && "text-muted-foreground"
                )}
              >
                {displayTitle}
                {s.status === "edited" && (
                  <span className="ml-1 text-[9px] text-primary uppercase tracking-wide">
                    edited
                  </span>
                )}
              </p>
            )}
            <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{s.description}</p>
          </div>
        </div>

        {/* Status indicator */}
        {isAccepted && (
          <div className="shrink-0 w-5 h-5 rounded-full bg-primary flex items-center justify-center mt-0.5">
            <Check className="w-3 h-3 text-primary-foreground" />
          </div>
        )}
      </div>

      {/* Source reason (collapsible) */}
      <button
        className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
        onClick={() => setShowReason((v) => !v)}
        aria-expanded={showReason}
        data-testid={`button-show-reason-${s.id}`}
      >
        <Info className="w-3 h-3" />
        Why suggested?
        <ChevronDown className={cn("w-3 h-3 transition-transform", showReason && "rotate-180")} />
      </button>
      {showReason && (
        <motion.p
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="text-xs text-muted-foreground italic leading-relaxed"
          data-testid={`reason-${s.id}`}
        >
          {s.sourceReason}
        </motion.p>
      )}

      {/* Action row */}
      <div className="flex gap-1.5 flex-wrap">
        {!isAccepted && !isDeferred && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs px-2.5 border-primary/40 text-primary hover:bg-primary/5"
            onClick={handleAccept}
            disabled={disabled}
            data-testid={`button-accept-${s.id}`}
          >
            <Check className="w-3 h-3 mr-1" />
            Accept
          </Button>
        )}
        {isAccepted && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs px-2.5"
            onClick={() => onUpdate(s.id, { status: "pending" })}
            disabled={disabled}
            data-testid={`button-undo-accept-${s.id}`}
          >
            Undo
          </Button>
        )}
        {!editing && (
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-xs px-2.5 text-muted-foreground"
            onClick={() => {
              setDraft(s.editedTitle ?? s.title);
              setEditing(true);
            }}
            disabled={disabled}
            data-testid={`button-rename-${s.id}`}
          >
            <Pencil className="w-3 h-3 mr-1" />
            Rename
          </Button>
        )}
        {!isDeferred && (
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-xs px-2.5 text-muted-foreground"
            onClick={handleDefer}
            disabled={disabled}
            data-testid={`button-defer-${s.id}`}
          >
            Not now
          </Button>
        )}
        {isDeferred && (
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-xs px-2.5 text-muted-foreground"
            onClick={handleRestore}
            disabled={disabled}
            data-testid={`button-restore-${s.id}`}
          >
            Restore
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs px-2.5 text-muted-foreground hover:text-destructive"
          onClick={handleRemove}
          disabled={disabled}
          data-testid={`button-remove-${s.id}`}
        >
          <X className="w-3 h-3 mr-1" />
          Remove
        </Button>
      </div>
    </motion.div>
  );
}

type PrioritizationMode = "manual" | "choose_for_me";

interface PrioritizationDraft {
  intents: OnboardingIntent[];
  selectedReasons: OnboardingReasonId[];
  reasonFreeText: string;
  mode: PrioritizationMode;
  signals: LifeAreaSignal[];
  assignments: PriorityAssignment[];
  focusWindow: PrioritizationSnapshot["focusWindow"] | null;
}

function bucketTitle(bucket: PriorityAssignment["bucket"]): string {
  if (bucket === "protect") return "Protect";
  if (bucket === "active_growth") return "Active Growth";
  return "Background / Maintain";
}

function formatFocusWindowDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date);
}

function isFutureDate(value: string | null | undefined): boolean {
  if (!value) return false;
  const time = new Date(value).getTime();
  return Number.isFinite(time) && time > Date.now();
}

function getCurrentFocusWindowAdjustmentCount(
  focusWindow: PrioritizationSnapshot["focusWindow"] | null
): number {
  if (!focusWindow?.startAt) return 0;
  const startAt = new Date(focusWindow.startAt).getTime();
  if (!Number.isFinite(startAt)) return 0;
  const weekIndex = Math.floor(Math.max(0, Date.now() - startAt) / FOCUS_WINDOW_WEEK_MS);
  return focusWindow.adjustments.find((entry) => entry.weekIndex === weekIndex)?.count ?? 0;
}

function createDefaultAssignments(signals: LifeAreaSignal[]): PriorityAssignment[] {
  return normalizeAssignments([], signals);
}

function orderAssignments(assignments: PriorityAssignment[]): PriorityAssignment[] {
  const bucketOrder: Record<PriorityAssignment["bucket"], number> = {
    protect: 0,
    active_growth: 1,
    background: 2,
  };
  return [...assignments].sort(
    (a, b) =>
      bucketOrder[a.bucket] - bucketOrder[b.bucket] ||
      b.score - a.score ||
      a.areaId.localeCompare(b.areaId)
  );
}

function createDraftFromProfile(
  profileContext?: OnboardingProfileContext | null,
  prioritySnapshot?: PrioritizationSnapshot | null
): PrioritizationDraft {
  const signals = normalizeSignals(prioritySnapshot?.signals);
  const assignments = prioritySnapshot?.assignments?.length
    ? normalizeAssignments(prioritySnapshot.assignments, signals)
    : createDefaultAssignments(signals);

  return {
    intents: profileContext?.intents ?? [],
    selectedReasons: profileContext?.selectedReasons ?? [],
    reasonFreeText: profileContext?.reasonFreeText ?? "",
    mode: prioritySnapshot?.mode ?? "manual",
    signals,
    assignments: orderAssignments(assignments),
    focusWindow: prioritySnapshot?.focusWindow ?? null,
  };
}

interface PrioritizationPanelProps {
  draft: PrioritizationDraft;
  onChange: (next: PrioritizationDraft) => void;
  disabled?: boolean;
}

function PrioritizationPanel({ draft, onChange, disabled }: PrioritizationPanelProps) {
  const groupedAssignments = useMemo(
    () => ({
      protect: draft.assignments.filter((assignment) => assignment.bucket === "protect"),
      active_growth: draft.assignments.filter(
        (assignment) => assignment.bucket === "active_growth"
      ),
      background: draft.assignments.filter((assignment) => assignment.bucket === "background"),
    }),
    [draft.assignments]
  );

  const updateDraft = useCallback(
    (patch: Partial<PrioritizationDraft>) => {
      onChange({ ...draft, ...patch });
    },
    [draft, onChange]
  );

  const toggleIntent = useCallback(
    (intent: OnboardingIntent) => {
      const nextIntents = draft.intents.includes(intent)
        ? draft.intents.filter((value) => value !== intent)
        : [...draft.intents, intent];
      updateDraft({ intents: nextIntents });
    },
    [draft.intents, updateDraft]
  );

  const toggleReason = useCallback(
    (reasonId: OnboardingReasonId) => {
      const nextReasons = draft.selectedReasons.includes(reasonId)
        ? draft.selectedReasons.filter((value) => value !== reasonId)
        : [...draft.selectedReasons, reasonId];
      updateDraft({ selectedReasons: nextReasons });
      trackEvent(EVENTS.ONBOARDING_MULTI_REASON_SELECTED, {
        selectedReasons: nextReasons,
        selectedReasonCount: nextReasons.length,
      });
    },
    [draft.selectedReasons, updateDraft]
  );

  const setBucket = useCallback(
    (areaId: PriorityAssignment["areaId"], bucket: PriorityAssignment["bucket"]) => {
      const nextAssignments = orderAssignments(
        draft.assignments.map((assignment) =>
          assignment.areaId === areaId ? { ...assignment, bucket, recommended: false } : assignment
        )
      );
      updateDraft({ assignments: nextAssignments, mode: "manual" });
    },
    [draft.assignments, updateDraft]
  );

  const updateSignal = useCallback(
    (areaId: LifeAreaSignal["areaId"], field: keyof LifeAreaSignal, value: number | boolean) => {
      const nextSignals = draft.signals.map((signal) =>
        signal.areaId === areaId ? { ...signal, [field]: value } : signal
      );
      updateDraft({ signals: nextSignals });
    },
    [draft.signals, updateDraft]
  );

  const applyRecommendations = useCallback(() => {
    const result = recommendPriorityAssignments(draft.signals);
    updateDraft({
      mode: "choose_for_me",
      assignments: orderAssignments(result.assignments),
    });
  }, [draft.signals, updateDraft]);

  const focusWindowEnd = formatFocusWindowDate(draft.focusWindow?.endAt);
  const hasActiveFocusWindow = isFutureDate(draft.focusWindow?.endAt);
  const thisWeekAdjustments = getCurrentFocusWindowAdjustmentCount(draft.focusWindow);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-card p-4 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-foreground">Why you're here right now</h2>
          <p className="text-xs text-muted-foreground">
            Pick more than one if you need to. This helps DW support resets, maintenance, and
            assistant-style help at the same time.
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Intent
          </p>
          <div className="flex flex-wrap gap-2">
            {ONBOARDING_INTENTS.map((intent) => {
              const active = draft.intents.includes(intent);
              const label =
                intent === "assistant_support"
                  ? "Assistant support"
                  : intent === "maintain"
                    ? "Maintain"
                    : "Reset";
              return (
                <button
                  key={intent}
                  type="button"
                  aria-pressed={active}
                  disabled={disabled}
                  onClick={() => toggleIntent(intent)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs transition-colors",
                    active
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border text-muted-foreground"
                  )}
                  data-testid={`intent-${intent}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Reasons
          </p>
          <div className="grid gap-2 md:grid-cols-2">
            {ONBOARDING_REASON_OPTIONS.map((reason) => {
              const active = draft.selectedReasons.includes(reason.id);
              return (
                <button
                  key={reason.id}
                  type="button"
                  aria-pressed={active}
                  disabled={disabled}
                  onClick={() => toggleReason(reason.id)}
                  className={cn(
                    "rounded-2xl border p-3 text-left text-sm transition-colors",
                    active
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border text-muted-foreground"
                  )}
                  data-testid={`reason-${reason.id}`}
                >
                  {reason.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            In your own words
          </p>
          <Textarea
            value={draft.reasonFreeText}
            onChange={(event) => updateDraft({ reasonFreeText: event.target.value.slice(0, 280) })}
            onBlur={() => {
              if (draft.reasonFreeText.trim()) {
                trackEvent(EVENTS.ONBOARDING_FREE_TEXT_REASON_SUBMITTED, {
                  textLength: draft.reasonFreeText.trim().length,
                });
              }
            }}
            disabled={disabled}
            placeholder="Tell DW what matters, what you're carrying, or what kind of help you want."
            rows={3}
            data-testid="textarea-reason-free-text"
          />
        </div>
      </div>

      <div className="rounded-2xl border bg-card p-4 space-y-4">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-foreground">Life Areas Map</h2>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={draft.mode === "manual" ? "default" : "outline"}
                disabled={disabled}
                onClick={() => updateDraft({ mode: "manual" })}
                data-testid="button-manual-prioritization"
              >
                Assign myself
              </Button>
              <Button
                type="button"
                size="sm"
                variant={draft.mode === "choose_for_me" ? "default" : "outline"}
                disabled={disabled}
                onClick={() => {
                  updateDraft({ mode: "choose_for_me" });
                  trackEvent(EVENTS.ONBOARDING_CHOOSE_FOR_ME_CLICKED, {
                    areaCount: ONBOARDING_LIFE_AREAS.length,
                  });
                }}
                data-testid="button-choose-for-me"
              >
                Choose for me
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Protect = keep stable. Active Growth = improve now. Background / Maintain = not the main
            focus this cycle.
          </p>
          {hasActiveFocusWindow && focusWindowEnd && (
            <p className="text-xs text-primary" data-testid="focus-window-banner">
              Focus window active until {focusWindowEnd}. Weekly micro-adjustments used:{" "}
              {thisWeekAdjustments}.
            </p>
          )}
        </div>

        {draft.mode === "choose_for_me" && (
          <div className="space-y-3 rounded-2xl border border-primary/15 bg-primary/5 p-4">
            <p className="text-xs text-muted-foreground">{PRIORITIZATION_FORMULA}</p>
            {draft.signals.map((signal) => {
              const area = ONBOARDING_LIFE_AREAS.find((entry) => entry.id === signal.areaId)!;
              return (
                <div
                  key={signal.areaId}
                  className="rounded-xl border bg-background/80 p-3 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-foreground">{area.label}</span>
                    <span className="text-[11px] text-muted-foreground">
                      state {signal.currentState}/10 · importance {signal.importance}/10
                    </span>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="space-y-1 text-xs text-muted-foreground">
                      <span>Current state</span>
                      <input
                        type="range"
                        min={1}
                        max={10}
                        value={signal.currentState}
                        disabled={disabled}
                        onChange={(event) =>
                          updateSignal(signal.areaId, "currentState", Number(event.target.value))
                        }
                        className="w-full"
                      />
                    </label>
                    <label className="space-y-1 text-xs text-muted-foreground">
                      <span>Importance</span>
                      <input
                        type="range"
                        min={1}
                        max={10}
                        value={signal.importance}
                        disabled={disabled}
                        onChange={(event) =>
                          updateSignal(signal.areaId, "importance", Number(event.target.value))
                        }
                        className="w-full"
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={signal.urgency}
                        disabled={disabled}
                        onChange={(event) =>
                          updateSignal(signal.areaId, "urgency", event.target.checked)
                        }
                      />
                      Urgent right now
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={signal.energyDrain}
                        disabled={disabled}
                        onChange={(event) =>
                          updateSignal(signal.areaId, "energyDrain", event.target.checked)
                        }
                      />
                      Drains energy
                    </label>
                  </div>
                </div>
              );
            })}
            <Button
              type="button"
              onClick={applyRecommendations}
              disabled={disabled}
              data-testid="button-generate-priorities"
            >
              Generate recommendations
            </Button>
          </div>
        )}

        {draft.mode === "manual" && (
          <div className="space-y-3">
            {draft.assignments.map((assignment) => {
              const area = ONBOARDING_LIFE_AREAS.find((entry) => entry.id === assignment.areaId)!;
              return (
                <div
                  key={assignment.areaId}
                  className="rounded-xl border bg-background/80 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-foreground">{area.label}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {bucketTitle(assignment.bucket)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(["protect", "active_growth", "background"] as const).map((bucket) => (
                      <Button
                        key={bucket}
                        type="button"
                        size="sm"
                        variant={assignment.bucket === bucket ? "default" : "outline"}
                        disabled={disabled}
                        onClick={() => setBucket(assignment.areaId, bucket)}
                        data-testid={`bucket-${assignment.areaId}-${bucket}`}
                      >
                        {bucketTitle(bucket)}
                      </Button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="grid gap-3 md:grid-cols-3">
          {(
            [
              ["protect", groupedAssignments.protect],
              ["active_growth", groupedAssignments.active_growth],
              ["background", groupedAssignments.background],
            ] as const
          ).map(([bucket, assignments]) => (
            <div key={bucket} className="rounded-2xl border bg-muted/20 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {bucketTitle(bucket)}
                </h3>
                <span className="text-[11px] text-muted-foreground">{assignments.length}</span>
              </div>
              <div className="space-y-2">
                {assignments.map((assignment) => {
                  const area = ONBOARDING_LIFE_AREAS.find(
                    (entry) => entry.id === assignment.areaId
                  )!;
                  return (
                    <div
                      key={assignment.areaId}
                      className="rounded-xl border bg-background p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-foreground">{area.label}</p>
                        <span className="text-[11px] text-muted-foreground">
                          {assignment.score.toFixed(2)}
                        </span>
                      </div>
                      {assignment.why ? (
                        <p
                          className="text-xs text-muted-foreground"
                          data-testid={`recommendation-why-${assignment.areaId}`}
                        >
                          {assignment.why}
                        </p>
                      ) : null}
                      <div className="flex flex-wrap gap-1.5">
                        {(["protect", "active_growth", "background"] as const).map((nextBucket) => (
                          <Button
                            key={nextBucket}
                            type="button"
                            size="sm"
                            variant={assignment.bucket === nextBucket ? "default" : "outline"}
                            disabled={disabled}
                            onClick={() => setBucket(assignment.areaId, nextBucket)}
                            className="h-7 px-2.5 text-[11px]"
                          >
                            {assignment.bucket === nextBucket ? "Keep" : bucketTitle(nextBucket)}
                          </Button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function VoiceOnboardingPage() {
  const { user } = useAuth();
  return <VoiceOnboardingFlow key={user ? `owner:${user.id}` : "guest"} ownerId={user?.id} />;
}

function VoiceOnboardingFlow({ ownerId }: { ownerId?: string }) {
  usePageMeta("Voice Onboarding", "Set up your voice-guided onboarding.");
  const [, setLocation] = useLocation();
  const search = useSearch();
  const returnAfterSetup = ownerId ? getOnboardingReturnPath(search) : null;
  const { toast } = useToast();
  const finishOnboarding = useCallback((fallback: string) => {
    markOnboardingComplete(ownerId);
    setLocation(returnAfterSetup ?? fallback, { replace: !!returnAfterSetup });
  }, [returnAfterSetup, setLocation, ownerId]);

  // Re-entry modes for the ongoing Life Check-in system (read once on mount):
  //  - resume=1  : a skipper returns to finish setting up their Life Blueprint.
  //  - refresh=1 : an established user runs a full "life refresh" conversation.
  // These reuse the normal conversation machinery; they only affect the seed
  // (opening message) and the localStorage flag cleanup on completion.
  const [entryMode] = useState<"resume" | "refresh" | null>(() => {
    if (typeof window === "undefined") return null;
    const params = new URLSearchParams(window.location.search);
    if (params.get("refresh") === "1") return "refresh";
    if (params.get("resume") === "1") return "resume";
    return null;
  });

  // Phase: "value-preview" = show DW value proposition; "intro" = full-screen avatar; "thread" = chat thread view
  // resume/refresh re-entries skip the value preview and land straight on the
  // intro (resume) or the seeded refresh conversation.
  const [phase, setPhase] = useState<OnboardingPhase>(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("resume") === "1" || params.get("refresh") === "1") {
        return "intro";
      }
    }
    return isFeatureEnabled("ONBOARDING_VALUE_PREVIEW") ? "value-preview" : "intro";
  });
  const [inputMode, setInputMode] = useState<InputMode>("voice");
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [liveTranscript, setLiveTranscript] = useState("");
  const draftKey = ownerStorageKey("dw:setup-draft:" + (entryMode === "refresh" ? "refresh" : "setup"), ownerId);
  const [textInput, setTextInput] = useState(() => {
    try { return sessionStorage.getItem(draftKey) ?? ""; } catch { return ""; }
  });
  const [draftBlocked,setDraftBlocked]=useState(false);
  useEffect(()=>{
    try {
      if(textInput) sessionStorage.setItem(draftKey,textInput);
      else sessionStorage.removeItem(draftKey);
      setDraftBlocked(false);
    } catch {setDraftBlocked(true);}
  },[draftKey,textInput]);
  const [thread, setThread] = useState<ThreadMessage[]>([]);
  const [isReplying, setIsReplying] = useState(false);
  const [setupSaveError, setSetupSaveError] = useState<string | null>(null);
  const [voiceSupported, setVoiceSupported] = useState(true);
  const [micPermissionDenied, setMicPermissionDenied] = useState(false);
  const [summaryText, setSummaryText] = useState<string | null>(null);
  const [directionText, setDirectionText] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<OnboardingSuggestion[]>([]);
  const [isSubmittingSuggestions, setIsSubmittingSuggestions] = useState(false);
  const [identityDirection, setIdentityDirection] = useState("");
  const [standardsText, setStandardsText] = useState("");
  const [anchorsText, setAnchorsText] = useState("");
  const [minimumDayText, setMinimumDayText] = useState("");
  const [prioritizationDraft, setPrioritizationDraft] = useState<PrioritizationDraft>(() =>
    createDraftFromProfile(null, null)
  );
  const [guardrailMessage, setGuardrailMessage] = useState<string | null>(null);
  const [guardrailNeedsOverride, setGuardrailNeedsOverride] = useState(false);

  const currentOnboardingVersion = useMemo(() => {
    if (typeof window === "undefined") return "v1";
    return new URLSearchParams(window.location.search).get("v") === "2" ? "v2" : "v1";
  }, []);
  const prioritizationEnabled =
    currentOnboardingVersion === "v2" && isFeatureEnabled("onboarding_prioritization_v2");

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voiceStateRef = useRef<VoiceState>("idle"); // Ref mirror to avoid stale closures in event handlers
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const activeRef = useRef(false);
  const savingSetupRef = useRef(false);

  useEffect(() => {
    activeRef.current = true;
    return () => { activeRef.current = false; };
  }, []);

  // Helper: keep both state and ref in sync
  const updateVoiceState = useCallback((next: VoiceState) => {
    voiceStateRef.current = next;
    setVoiceState(next);
  }, []);

  // Helper: set input mode and persist to localStorage
  const updateInputMode = useCallback((mode: InputMode) => {
    setInputMode(mode);
    try {
      localStorage.setItem(LS_INPUT_MODE, mode);
    } catch {
      // Ignore storage errors
    }
  }, []);

  // ── Hydrate summary phase from persisted profile ──
  // Allows returning to /voice-onboarding after closing and seeing pending suggestions.
  const { data: profileData } = useQuery<{
    profile: {
      suggestedStructure?: OnboardingSuggestion[];
      generatedSummary?: string | null;
      generatedDirection?: string | null;
      profileContext?: OnboardingProfileContext | null;
      prioritySnapshot?: PrioritizationSnapshot | null;
    } | null;
  }>({
    queryKey: ["/api/onboarding/profile"],
    enabled: !!ownerId,
    retry: false,
  });
  const { data: lifestylePreferences } = useQuery<Record<string, string>>({
    queryKey: ["/api/profile/lifestyle-preferences"],
    enabled: !!ownerId,
    retry: false,
  });
  useEffect(() => {
    if (!ownerId) return;
    if (phase !== "intro" && phase !== "thread") return;
    // resume/refresh re-entries run a fresh conversation — never hijack them into
    // the saved-summary view even if the user already has stored suggestions.
    if (entryMode) return;
    const profile = profileData?.profile;
    if (!profile) return;
    const isReview =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("review") === "1";
    const reviewable = (profile.suggestedStructure ?? []).filter(
      (s) =>
        s.status === "pending" || s.status === "accepted" || (isReview && s.status === "deferred")
    );
    if (reviewable.length > 0 && suggestions.length === 0) {
      setSummaryText(profile.generatedSummary ?? null);
      setDirectionText(profile.generatedDirection ?? null);
      setSuggestions(profile.suggestedStructure ?? []);
      setPhase("summary");
    }
  }, [ownerId, profileData, phase, suggestions.length, entryMode]);

  useEffect(() => {
    if (!prioritizationEnabled) return;
    const profile = profileData?.profile;
    if (!profile) return;
    setPrioritizationDraft(
      createDraftFromProfile(profile.profileContext ?? null, profile.prioritySnapshot ?? null)
    );
  }, [profileData, prioritizationEnabled]);

  useEffect(() => {
    if (!lifestylePreferences) return;
    setIdentityDirection((current) => current || lifestylePreferences.identityVision || "");
    setStandardsText((current) => current || lifestylePreferences.standards || "");
    setAnchorsText((current) => current || lifestylePreferences.anchors || "");
    setMinimumDayText((current) => current || lifestylePreferences.minimumDay || "");
  }, [lifestylePreferences]);

  // ── Check voice support ──
  useEffect(() => {
    const API = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!API) {
      setVoiceSupported(false);
      setInputMode("text");
    } else {
      // Restore persisted input mode preference
      try {
        const saved = localStorage.getItem(LS_INPUT_MODE);
        if (saved === "text") setInputMode("text");
        else if (saved === "voice") setInputMode("voice");
      } catch {
        // Ignore storage errors
      }
    }
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      recognitionRef.current?.abort();
    };
  }, []);

  // ── Scroll to latest message ──
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [thread, isReplying]);

  // Ref for startListening — declared here (before the auto-listen effect that
  // needs it) and assigned after useCallback initialises the real function below.
  // This avoids a temporal dead zone while keeping the effect's dep array clean.
  const startListeningRef = useRef<(() => void) | null>(null);

  // ── Auto-listen: restart mic automatically after each AI response in voice mode ──
  // This makes the voice flow feel continuous — the user doesn't need to tap the
  // mic button after every AI question; the app advances the conversation for them.
  useEffect(() => {
    if (isReplying || inputMode !== "voice" || phase !== "thread") return;
    const lastMsg = thread[thread.length - 1];
    if (lastMsg?.role !== "assistant") return;
    const timer = setTimeout(() => {
      if (voiceStateRef.current === "idle") {
        startListeningRef.current?.();
      }
    }, VOICE_AUTO_RESTART_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isReplying, inputMode, phase, thread]);

  // ── AI chat mutation ──
  // The server derives the onboarding system prompt from `context: "voice-onboarding"`,
  // so it is applied on every turn without needing to pass text from the client.
  const chatMutation = useMutation({
    networkMode:"always",
    mutationFn: async (history: ThreadMessage[]) => {
      const latestMessage = history[history.length - 1];

      if (!navigator.onLine) throw new Error("Offline");
      const response = await apiRequest("POST", "/api/chat/smart", {
        message: latestMessage.content,
        context: "voice-onboarding",
        conversationHistory: history.slice(0, -1).map((m) => ({
          role: m.role,
          content: m.content,
        })),
      });
      return response.json();
    },
    onSuccess: (data) => {
      const reply: ThreadMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: data.response,
      };
      setThread((prev) => [...prev, reply]);
      setIsReplying(false);
    },
    onError: (_error, history) => {
      const last = history.at(-1);
      if(last?.role === "user" && last.content !== START_ONBOARDING_TRIGGER) {
        setTextInput(current => current || last.content);
        setThread(previous => previous.filter(message => message.id !== last.id));
      }
      const fallback: ThreadMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content:
          "I couldn’t connect. You can retry your message or leave setup and come back later.",
      };
      setThread((prev) => [...prev, fallback]);
      setIsReplying(false);
    },
  });

  // ── Send a user message (adds to thread and triggers AI reply) ──
  const sendUserMessage = useCallback(
    (content: string, historyOverride?: ThreadMessage[]) => {
      const trimmed = content.trim();
      if (!trimmed) return;

      const userMsg: ThreadMessage = { id: `u-${Date.now()}`, role: "user", content: trimmed };
      const newThread = historyOverride ? [...historyOverride, userMsg] : [...thread, userMsg];
      setThread(newThread);
      setLiveTranscript("");
      setTextInput("");
      setIsReplying(true);

      // Transition to thread phase on first user message
      if (phase === "intro") setPhase("thread");

      chatMutation.mutate(newThread);
    },
    [thread, phase, chatMutation]
  );

  // Keep a ref to sendUserMessage so voice recognition handlers never hold a
  // stale closure — each utterance always uses the latest thread state.
  const sendUserMessageRef = useRef(sendUserMessage);
  sendUserMessageRef.current = sendUserMessage;

  // ── Voice recognition ──
  const startListening = useCallback(() => {
    const SpeechAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechAPI) return;

    try {
      const recognition = new SpeechAPI();
      recognitionRef.current = recognition;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = "en-US";
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setMicPermissionDenied(false);
        updateVoiceState("listening");
      };

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let interim = "";
        let final = "";
        for (let i = 0; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript + " ";
          } else {
            interim += event.results[i][0].transcript;
          }
        }
        setLiveTranscript(final || interim);
        if (final) {
          updateVoiceState("processing");
          if (timeoutRef.current) clearTimeout(timeoutRef.current);
          timeoutRef.current = setTimeout(() => {
            // Use ref so the handler always calls the latest sendUserMessage, even
            // if the component re-rendered since the recognition session started.
            sendUserMessageRef.current(final.trim());
            updateVoiceState("idle");
          }, 400);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        updateVoiceState("error");
        const isPermissionError =
          event.error === "not-allowed" || event.error === "permission-denied";
        if (isPermissionError) {
          setMicPermissionDenied(true);
          updateInputMode("text");
          toast({
            title: "Microphone access denied",
            description: VOICE_SCRIPTS.microphoneError,
            variant: "destructive",
          });
        } else {
          toast({
            title: "Voice input",
            description: VOICE_SCRIPTS.errorFallback,
            variant: "destructive",
          });
        }
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => updateVoiceState("idle"), 2000);
      };

      // Use voiceStateRef (not closed-over voiceState) to avoid reading a stale value
      recognition.onend = () => {
        if (voiceStateRef.current === "listening") updateVoiceState("idle");
      };

      recognition.start();
    } catch {
      updateVoiceState("error");
      toast({
        title: "Voice input",
        description: VOICE_SCRIPTS.microphoneError,
        variant: "destructive",
      });
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => updateVoiceState("idle"), 2000);
    }
    // sendUserMessage intentionally omitted — accessed via sendUserMessageRef to prevent stale closures
  }, [toast, updateVoiceState, updateInputMode]);

  // Keep startListeningRef in sync with the real callback so the auto-listen
  // effect (declared above, before this callback) can call it without a TDZ issue.
  startListeningRef.current = startListening;

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    updateVoiceState("idle");
  }, [updateVoiceState]);

  const handleMicClick = useCallback(() => {
    if (voiceState === "listening") {
      stopListening();
    } else if (voiceState === "idle") {
      startListening();
    }
  }, [voiceState, startListening, stopListening]);

  // ── Text send ──
  const handleTextSend = () => {
    if (!textInput.trim() || isReplying) return;
    sendUserMessage(textInput);
  };

  const handleTextKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleTextSend();
    }
  };

  // ── Regenerate: replace message at id with newContent, drop everything after, re-query ──
  const handleRegenerate = useCallback(
    (messageId: string, newContent: string) => {
      const idx = thread.findIndex((m) => m.id === messageId);
      if (idx === -1) return;
      const truncated = thread.slice(0, idx);
      setThread(truncated);
      setIsReplying(true);
      sendUserMessage(newContent, truncated);
    },
    [thread, sendUserMessage]
  );

  // ── Begin onboarding: trigger first AI greeting ──
  // In "refresh" mode we seed DW's opening turn locally (a re-sync prompt) so the
  // returning user immediately answers "what's changed", instead of the generic
  // first-time greeting the START_ONBOARDING_TRIGGER produces.
  const handleBegin = useCallback(() => {
    setPhase("thread");
    if (entryMode === "refresh") {
      setThread([
        {
          id: "refresh-open",
          role: "assistant",
          content: REFRESH_OPENING_LINE,
        },
      ]);
      return;
    }
    setIsReplying(true);
    chatMutation.mutate([
      {
        id: "init",
        role: "user",
        content: START_ONBOARDING_TRIGGER,
      },
    ]);
  }, [chatMutation, entryMode]);

  // ── Skip to app (persist skip flag so entry point isn't shown repeatedly) ──
  const handleSkip = useCallback(() => {
    try {
      localStorage.setItem(ownerStorageKey(LS_VOICE_ONBOARDING_SKIPPED, ownerId), "true");
    } catch {
      // Ignore storage errors to avoid blocking navigation
    }
    finishOnboarding("/");
  }, [finishOnboarding, ownerId]);

  // ── Mark the conversational onboarding fully complete ──
  // Sets the completed flag and clears any lingering "skipped" flag so the
  // persistent "Finish setup" nudge (Command Center) stops appearing once a
  // skipper has actually finished the flow (resume mode) or completed a refresh.
  const markConversationalComplete = useCallback(() => {
    try {
      localStorage.setItem(ownerStorageKey(LS_VOICE_ONBOARDING_COMPLETED, ownerId), "true");
      localStorage.removeItem(ownerStorageKey(LS_VOICE_ONBOARDING_SKIPPED, ownerId));
    } catch {
      // Ignore storage errors
    }
  }, [ownerId]);

  // ── Done: extract profile from conversation, then show summary ──
  const handleDone = useCallback(async () => {
    if (!ownerId) {
      handleSkip();
      return;
    }
    if (savingSetupRef.current) return;
    savingSetupRef.current = true;
    setSetupSaveError(null);
    setIsReplying(true);
    try {
      const response = await apiRequest("POST", "/api/onboarding/voice-complete", {
        expectedOwner: ownerId,
        messages: thread.map((m) => ({ role: m.role, content: m.content })),
        onboardingVersion: currentOnboardingVersion,
        // "refresh" tells the server to merge-preserve the existing profile
        // instead of overwriting it with a short conversation's extraction.
        ...(entryMode === "refresh" ? { mode: "refresh" } : {}),
      });
      const data = await response.json();
      if (!activeRef.current) return;
      if (data?.success !== true) throw new Error("Missing setup receipt");
      markConversationalComplete();
      // Keep Command Center's cached profile (staleness card) in sync.
      queryClient.invalidateQueries({ queryKey: ["/api/onboarding/profile"] });
      if ((data.suggestions && data.suggestions.length > 0) || prioritizationEnabled) {
        setSummaryText(data.summary ?? null);
        setDirectionText(data.direction ?? null);
        setSuggestions(data.suggestions ?? []);
        setPhase("summary");
      } else {
        finishOnboarding("/");
      }
    } catch {
      if (activeRef.current) setSetupSaveError("We couldn't confirm your setup was saved. Your conversation is still here. Tap Done to try again.");
    } finally {
      savingSetupRef.current = false;
      if (activeRef.current) setIsReplying(false);
    }
  }, [
    thread,
    finishOnboarding,
    markConversationalComplete,
    currentOnboardingVersion,
    entryMode,
    prioritizationEnabled,
    ownerId,
    handleSkip,
  ]);

  const persistFoundationSnapshot = useCallback(async () => {
    const payload = {
      ...(lifestylePreferences ?? {}),
      identityVision: identityDirection.trim(),
      standards: standardsText.trim(),
      anchors: anchorsText.trim(),
      minimumDay: minimumDayText.trim(),
    };

    if (!payload.identityVision && !payload.standards && !payload.anchors && !payload.minimumDay) {
      return;
    }

    await apiRequest("POST", "/api/profile/lifestyle-preferences", payload);
  }, [anchorsText, identityDirection, lifestylePreferences, minimumDayText, standardsText]);

  const persistPrioritization = useCallback(
    async (override = false) => {
      if (!prioritizationEnabled) return true;

      try {
        const response = await fetch("/api/onboarding/prioritization", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            intents: prioritizationDraft.intents,
            selectedReasons: prioritizationDraft.selectedReasons,
            reasonFreeText: prioritizationDraft.reasonFreeText,
            mode: prioritizationDraft.mode,
            signals: prioritizationDraft.signals,
            assignments: prioritizationDraft.assignments,
            override,
          }),
        });

        let payload: Record<string, unknown> = {};
        try {
          payload = (await response.json()) as Record<string, unknown>;
        } catch {
          payload = {};
        }

        if (!response.ok) {
          setGuardrailMessage(
            typeof payload.message === "string"
              ? payload.message
              : "Couldn't save your priority map yet."
          );
          setGuardrailNeedsOverride(Boolean(payload.requiresOverride));
          return false;
        }

        setGuardrailMessage(typeof payload.message === "string" ? payload.message : null);
        setGuardrailNeedsOverride(false);
        if (payload.prioritySnapshot) {
          setPrioritizationDraft(
            createDraftFromProfile(
              (payload.profileContext as OnboardingProfileContext | null | undefined) ?? null,
              (payload.prioritySnapshot as PrioritizationSnapshot | null | undefined) ?? null
            )
          );
        }
        trackEvent(EVENTS.ONBOARDING_RECOMMENDATIONS_SAVED, {
          mode: prioritizationDraft.mode,
          protectCount: prioritizationDraft.assignments.filter(
            (assignment) => assignment.bucket === "protect"
          ).length,
          activeGrowthCount: prioritizationDraft.assignments.filter(
            (assignment) => assignment.bucket === "active_growth"
          ).length,
          editedCount: prioritizationDraft.assignments.filter(
            (assignment) => !assignment.recommended
          ).length,
        });

        if (payload.focusWindowStatus === "created") {
          trackEvent(EVENTS.ONBOARDING_FOCUS_WINDOW_CREATED, {
            mode: prioritizationDraft.mode,
            changedAreaCount: Array.isArray(payload.changedAreaIds)
              ? payload.changedAreaIds.length
              : 0,
          });
        } else if (
          payload.focusWindowStatus === "adjusted" ||
          payload.focusWindowStatus === "override_applied"
        ) {
          trackEvent(EVENTS.ONBOARDING_FOCUS_WINDOW_ADJUSTED, {
            mode: prioritizationDraft.mode,
            changedAreaCount: Array.isArray(payload.changedAreaIds)
              ? payload.changedAreaIds.length
              : 0,
          });
        }

        return true;
      } catch {
        setGuardrailMessage(
          "Couldn't save your priority map right now. Check your connection and try again."
        );
        setGuardrailNeedsOverride(false);
        return false;
      }
    },
    [prioritizationDraft, prioritizationEnabled]
  );

  // ── Accept/defer suggestions and populate My Life ──
  const handleAcceptSuggestions = useCallback(async () => {
    setIsSubmittingSuggestions(true);
    try {
      await persistFoundationSnapshot();
    } catch {
      // Non-fatal
    }
    try {
      const saved = await persistPrioritization(false);
      if (!saved) {
        setIsSubmittingSuggestions(false);
        return;
      }
    } catch {
      setIsSubmittingSuggestions(false);
      return;
    }
    try {
      await apiRequest("POST", "/api/onboarding/accept-suggestions", {
        suggestions,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
    } catch {
      // Non-fatal
    }
    queryClient.invalidateQueries({ queryKey: ["/api/onboarding/profile"] });
    queryClient.invalidateQueries({ queryKey: ["/api/profile/lifestyle-preferences"] });
    queryClient.invalidateQueries({ queryKey: ["/api/calendar"] });
    queryClient.invalidateQueries({ queryKey: ["/api/schedule"] });
    queryClient.invalidateQueries({ queryKey: ["/api/routines"] });
    setIsSubmittingSuggestions(false);
    finishOnboarding("/command-center");
  }, [persistFoundationSnapshot, persistPrioritization, suggestions, finishOnboarding]);

  // ── Update a single suggestion status ──
  const updateSuggestion = useCallback((id: string, patch: Partial<OnboardingSuggestion>) => {
    setSuggestions((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }, []);

  // ── Defer all suggestions and persist to server ──
  const handleDeferAll = useCallback(async () => {
    const deferred = suggestions.map((s) => ({ ...s, status: "deferred" as const }));
    setSuggestions(deferred);
    setIsSubmittingSuggestions(true);
    try {
      await persistFoundationSnapshot();
    } catch {
      // Non-fatal
    }
    try {
      const saved = await persistPrioritization(false);
      if (!saved) {
        setSuggestions(suggestions);
        setIsSubmittingSuggestions(false);
        return;
      }
    } catch {
      setSuggestions(suggestions);
      setIsSubmittingSuggestions(false);
      return;
    }
    try {
      await apiRequest("POST", "/api/onboarding/accept-suggestions", {
        suggestions: deferred,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
    } catch {
      // Non-fatal — navigate home even if persist fails
    }
    queryClient.invalidateQueries({ queryKey: ["/api/onboarding/profile"] });
    queryClient.invalidateQueries({ queryKey: ["/api/profile/lifestyle-preferences"] });
    queryClient.invalidateQueries({ queryKey: ["/api/calendar"] });
    queryClient.invalidateQueries({ queryKey: ["/api/schedule"] });
    queryClient.invalidateQueries({ queryKey: ["/api/routines"] });
    setIsSubmittingSuggestions(false);
    finishOnboarding("/command-center");
  }, [persistFoundationSnapshot, persistPrioritization, suggestions, finishOnboarding]);

  // ─────────────────────────────────────────────────────────────────────────
  // Render: Summary phase — "What I'm hearing" + editable AI suggestions
  // ─────────────────────────────────────────────────────────────────────────
  if (phase === "summary") {
    return (
      <div
        className="flex flex-col min-h-screen bg-background"
        data-testid="voice-onboarding-summary"
      >
        <header className="flex items-center justify-between px-4 py-3 border-b bg-background/95 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-primary" />
            </div>
            <span className="font-medium text-sm">What I'm hearing</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              void persistFoundationSnapshot()
                .then(() => persistPrioritization(false))
                .then((saved) => {
                  if (saved === false) return;
                  finishOnboarding("/command-center");
                });
            }}
            className="text-muted-foreground text-xs"
            data-testid="button-skip-summary"
          >
            Skip for now
          </Button>
        </header>

        <div className="flex-1 overflow-auto">
          <div className="max-w-2xl mx-auto py-6 px-4 space-y-6">
            {/* Warm coach summary */}
            {summaryText && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl bg-primary/5 border border-primary/15 p-5 space-y-2"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  What I noticed
                </p>
                <p className="text-base leading-relaxed text-foreground">{summaryText}</p>
                {directionText && (
                  <p className="text-sm text-muted-foreground italic mt-2">{directionText}</p>
                )}
              </motion.div>
            )}

            {suggestions.length > 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.15 }}
                className="space-y-1"
              >
                <h2 className="text-sm font-semibold text-foreground">
                  Based on our conversation, I'd like to suggest a starting structure for your life.
                </h2>
                <p className="text-xs text-muted-foreground">
                  Accept, rename, or set aside anything that doesn't feel right. This is yours to
                  shape.
                </p>
              </motion.div>
            )}

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="rounded-2xl border bg-card p-4 space-y-4"
            >
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-foreground">
                  A few foundation notes to carry forward
                </h2>
                <p className="text-xs text-muted-foreground">
                  These can stay simple. You can refine them later.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Identity direction
                </p>
                <Textarea
                  value={identityDirection}
                  onChange={(event) => setIdentityDirection(event.target.value)}
                  placeholder="Who are you becoming in this season?"
                  rows={2}
                  className="min-h-[64px]"
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Standards
                  </p>
                  <Textarea
                    value={standardsText}
                    onChange={(event) => setStandardsText(event.target.value)}
                    placeholder="What are the ways you want to carry yourself?"
                    rows={4}
                  />
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Anchors
                  </p>
                  <Textarea
                    value={anchorsText}
                    onChange={(event) => setAnchorsText(event.target.value)}
                    placeholder="What rhythms help you stay steady?"
                    rows={4}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Minimum Day
                </p>
                <Textarea
                  value={minimumDayText}
                  onChange={(event) => setMinimumDayText(event.target.value)}
                  placeholder="What counts as enough on a hard day?"
                  rows={3}
                />
              </div>
            </motion.div>

            {prioritizationEnabled && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.24 }}
                className="space-y-3"
              >
                <PrioritizationPanel
                  draft={prioritizationDraft}
                  onChange={setPrioritizationDraft}
                  disabled={isSubmittingSuggestions}
                />
                {guardrailMessage ? (
                  <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 space-y-3">
                    <p className="text-sm text-foreground">{guardrailMessage}</p>
                    {guardrailNeedsOverride ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={async () => {
                          setIsSubmittingSuggestions(true);
                          const saved = await persistPrioritization(true);
                          setIsSubmittingSuggestions(false);
                          if (!saved) return;
                        }}
                        data-testid="button-priority-override"
                      >
                        Override focus window
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </motion.div>
            )}

            {/* Suggestion cards */}
            {suggestions.length > 0 && (
              <div className="space-y-3">
                {suggestions.map((s, i) => (
                  <SuggestionCard
                    key={s.id}
                    suggestion={s}
                    index={i}
                    onUpdate={updateSuggestion}
                    disabled={isSubmittingSuggestions}
                  />
                ))}
              </div>
            )}

            {/* Actions */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="space-y-3 pb-8"
            >
              <Button
                className="w-full"
                size="lg"
                onClick={handleAcceptSuggestions}
                disabled={isSubmittingSuggestions}
                data-testid="button-accept-suggestions"
              >
                {isSubmittingSuggestions ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Check className="w-4 h-4 mr-2" />
                )}
                Build my life system
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
              <Button
                variant="ghost"
                className="w-full text-muted-foreground"
                onClick={handleDeferAll}
                disabled={isSubmittingSuggestions}
                data-testid="button-defer-all"
              >
                Set all aside for now
              </Button>
            </motion.div>
          </div>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Render: Value preview phase — show DW capability cards
  // ─────────────────────────────────────────────────────────────────────────
  if (phase === "value-preview") {
    return <OnboardingValuePreview onBegin={() => setPhase("intro")} onSkip={handleSkip} />;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Render: Intro phase — full-screen avatar
  // ─────────────────────────────────────────────────────────────────────────
  if (phase === "intro") {
    return (
      <div
        className="min-h-screen bg-background flex flex-col items-center justify-center gap-8 px-6 relative"
        data-testid="voice-onboarding-intro"
      >
        <div className="dw-entry-sky"><nav><span/><Brand/><span/></nav></div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleSkip}
          className="absolute top-4 right-4 text-muted-foreground"
          data-testid="button-skip-onboarding"
        >
          Skip
        </Button>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center space-y-3"
        >
          <h1 className="text-2xl font-display font-semibold">
            {entryMode === "refresh"
              ? "Life refresh"
              : entryMode === "resume"
                ? "Finish your setup"
                : "Hey, I’m DW."}
          </h1>
          <p className="text-muted-foreground text-sm max-w-xs mx-auto">
            {entryMode === "refresh"
              ? "Let's take stock of what's changed and re-sync your Life Blueprint."
              : entryMode === "resume"
                ? "Pick up where you left off — a short conversation shapes your Life Blueprint."
                : "I’m here to help you understand yourself, take care of your life and become whoever you want to be."}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col items-center gap-4 w-full max-w-xs"
        >
          <p className="text-lg text-center">{entryMode ? "How would you like to continue?" : "Where would you like to begin?"}</p>
          <Button
            size="lg"
            className="w-full"
            onClick={handleBegin}
            data-testid="button-start-voice-onboarding"
          >
            Start talking
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() => {
              updateInputMode("text");
              handleBegin();
            }}
            data-testid="button-use-text-instead"
          >
            <Keyboard className="w-4 h-4 mr-1.5" />
            {textInput ? "Resume my text draft" : "Use text instead"}
          </Button>
          <Button variant="outline" className="w-full" onClick={()=>{markOnboardingComplete(ownerId);setLocation(returnAfterSetup ?? "/command-center",{replace:true});}}>{returnAfterSetup ? "Continue without setup" : "Let me look around"}</Button>
          {!ownerId && <Button variant="ghost" className="underline" onClick={()=>setLocation("/login")}>I already have an account</Button>}
        </motion.div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Render: Thread phase — chat thread + input
  // ─────────────────────────────────────────────────────────────────────────
  const assistantTurnCount = thread.filter((m) => m.role === "assistant").length;
  const currentStep = inferStep(assistantTurnCount);

  return (
    <div className="flex flex-col h-screen bg-background" data-testid="voice-onboarding-thread">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b bg-background/95 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
            <Mic className="w-4 h-4 text-primary" />
          </div>
          <span className="font-medium text-sm">First session</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDone}
          disabled={isReplying}
          className="text-muted-foreground text-xs"
          data-testid="button-finish-onboarding"
        >
          {isReplying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : ownerId ? "Done" : "Continue as guest"}
        </Button>
      </header>

      {/* Step progress */}
      <StepProgressBar currentStep={currentStep} />
      {setupSaveError && <p role="alert" className="px-4 py-2 text-sm text-destructive">{setupSaveError}</p>}
      {draftBlocked && <p role="status">Draft storage is unavailable. Keep this page open while you write.</p>}
      {!ownerId && <p className="px-4 py-2 text-sm text-muted-foreground">Sign in before starting to save this setup to your account.</p>}
      {/* Thread */}
      <div className="flex-1 overflow-auto">
        <div className="max-w-2xl mx-auto py-6 px-4 space-y-6">
          <AnimatePresence initial={false}>
            {thread.map((msg) => (
              <motion.article
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                data-testid={`thread-message-${msg.id}`}
              >
                {msg.role === "assistant" ? (
                  <div className="space-y-1">
                    <p className="text-xs uppercase tracking-wider font-medium text-muted-foreground">
                      DW
                    </p>
                    <p className="text-base leading-relaxed whitespace-pre-line">{msg.content}</p>
                  </div>
                ) : (
                  <EditableUserMessage
                    message={msg}
                    onRegenerate={handleRegenerate}
                    disabled={isReplying}
                  />
                )}
              </motion.article>
            ))}
          </AnimatePresence>

          {/* Typing indicator */}
          {isReplying && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2 py-2"
              aria-live="polite"
              role="status"
            >
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span className="text-sm text-muted-foreground">DW is thinking…</span>
            </motion.div>
          )}

          {/* Live transcript preview (voice mode) */}
          {liveTranscript && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="border-l-4 border-primary/30 pl-4 py-1 italic text-muted-foreground text-sm"
              data-testid="live-transcript-preview"
              aria-live="polite"
            >
              {liveTranscript}…
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input bar */}
      <div className="border-t bg-background/95 backdrop-blur-sm">
        <div className="max-w-2xl mx-auto p-4">
          {/* Mode toggle */}
          <div className="flex items-center gap-2 mb-3">
            <button
              onClick={() => updateInputMode("voice")}
              disabled={!voiceSupported}
              aria-disabled={!voiceSupported}
              aria-pressed={inputMode === "voice"}
              title={!voiceSupported ? VOICE_SCRIPTS.voiceNotSupported : undefined}
              className={cn(
                "flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border transition-colors",
                inputMode === "voice"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "text-muted-foreground border-border hover:border-primary/50",
                !voiceSupported && "opacity-50 cursor-not-allowed"
              )}
              data-testid="button-mode-voice"
            >
              <Mic className="w-3 h-3" />
              Voice
            </button>
            <button
              onClick={() => updateInputMode("text")}
              aria-pressed={inputMode === "text"}
              className={cn(
                "flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border transition-colors",
                inputMode === "text"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "text-muted-foreground border-border hover:border-primary/50"
              )}
              data-testid="button-mode-text"
            >
              <Keyboard className="w-3 h-3" />
              Text
            </button>
          </div>

          {/* Voice/mic status notices */}
          {!voiceSupported && (
            <p
              className="text-xs text-muted-foreground mb-3"
              role="note"
              data-testid="notice-voice-unsupported"
            >
              {VOICE_SCRIPTS.voiceNotSupported}
            </p>
          )}
          {micPermissionDenied && voiceSupported && (
            <p
              className="text-xs text-destructive mb-3"
              role="alert"
              data-testid="notice-mic-permission-denied"
            >
              {VOICE_SCRIPTS.microphoneError} Tap Voice to retry once you've updated your browser
              settings.
            </p>
          )}

          {/* Voice input */}
          {inputMode === "voice" && (
            <div className="flex flex-col items-center gap-3 py-2">
              <button
                onClick={handleMicClick}
                disabled={isReplying || voiceState === "processing" || voiceState === "error"}
                className={cn(
                  "relative w-16 h-16 rounded-full flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  voiceState === "listening"
                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/30"
                    : voiceState === "error"
                      ? "bg-destructive/10 text-destructive"
                      : "bg-muted hover:bg-muted/80"
                )}
                aria-label={voiceState === "listening" ? "Stop listening" : "Start listening"}
                aria-busy={voiceState === "processing" || isReplying}
                data-testid="button-mic"
              >
                {voiceState === "listening" && (
                  <span className="absolute inset-0 rounded-full animate-ping bg-primary/30" />
                )}
                {voiceState === "processing" ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : voiceState === "listening" ? (
                  <MicOff className="w-6 h-6" />
                ) : voiceState === "error" ? (
                  <MicOff className="w-6 h-6" />
                ) : (
                  <Mic className="w-6 h-6 text-foreground" />
                )}
              </button>
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {voiceState === "listening"
                  ? "Listening — tap to stop"
                  : voiceState === "processing"
                    ? "Processing…"
                    : voiceState === "error"
                      ? "Try again"
                      : "Tap to speak"}
              </p>
            </div>
          )}

          {/* Text input */}
          {inputMode === "text" && (
            <div className="flex gap-2 items-end">
              <Textarea
                ref={textareaRef}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                onKeyDown={handleTextKeyDown}
                placeholder="Type your message…"
                className="min-h-[48px] max-h-[160px] resize-none rounded-2xl"
                rows={1}
                data-testid="input-text-message"
              />
              <Button
                onClick={handleTextSend}
                disabled={!textInput.trim() || isReplying}
                size="icon"
                className="rounded-full h-12 w-12 shrink-0"
                data-testid="button-send-text"
              >
                {isReplying ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Send className="w-5 h-5" />
                )}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
