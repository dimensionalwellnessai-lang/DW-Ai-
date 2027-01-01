import { openTogether } from "@/lib/together";
import { TogetherButton } from "@/components/together";
import { useCalendarGuidedPlan } from "@/components/calendar-together-button";
import { BodyScanDialog } from "@/components/body-scan-dialog";
import { requestsBodyScan } from "@/lib/body-scan-intent";
import { useState, useRef, useEffect, useCallback } from "react";
import { usePageMeta } from "@/hooks/use-page-meta";
import { useLocation, useSearch } from "wouter";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CrisisSupportDialog } from "@/components/crisis-support-dialog";
import { ChatFeedbackBar } from "@/components/chat-feedback-bar";
import { SwipeableDrawer } from "@/components/swipeable-drawer";
import { postProcessAssistantMessage } from "@/core/postProcessAssistantMessage";
import { shouldCaptureInsight, buildInsight, type InsightSource, type Insight } from "@/core/conversationInsights";
import { useInsights } from "@/hooks/use-insights";
import { useDailyCheckin } from "@/hooks/use-daily-checkin";
import { isFeatureEnabled } from "@/config/featureFlags";
import { analyzeCrisisRisk } from "@/lib/crisis-detection";
import { saveChatFeedback, type PersonSuggestion } from "@/lib/guest-storage";
import { PersonSuggestionCard } from "@/components/person-suggestion-card";
import { DAILY_CHECKIN_MOOD_OPTIONS, DAILY_CHECKIN_CONSTRAINT_OPTIONS } from "@/lib/daily-checkin-constants";
import { parseJumpToMessageIndex } from "@/lib/jumpToMoment";
import { getDailyPrompt } from "@/lib/prompt-kit";
import { getSwitchStatuses } from "@/lib/switch-storage";
import { getCurrentEnergyContext } from "@/lib/energy-context";
import { Brand } from "@/features/lake/Brand";
import { homeDaypart, useHomeClock } from "@/features/home/home-daypart";
import { Attachment, InlineAction } from "@/features/lake/ChatTools";
import { ArrowLeft as ReturnArrow, SquarePen as NewChatIcon } from "lucide-react";
import { Send, Loader2, Sparkles, ClipboardCheck, X, History, Plus, MessageSquare, BookmarkPlus, Check, RefreshCw, Volume2, VolumeX, Headphones, ScanLine } from "lucide-react";
import { DWOrb } from "@/components/dw-orb";
import { VoiceModeButton } from "@/components/voice-mode-button";
import { DWVoiceConversation } from "@/components/dw-voice-conversation";
import { DW_MODES, type DWMode } from "@shared/dw-persona";
import { supportModeLabels, supportModes, type SupportMode } from "@shared/support-modes";
import { useSupportExperience } from "@/hooks/use-support-experience";
import { MessageActions } from "@/components/message-actions";
import { TriggerProtocolSheet } from "@/components/triggers/trigger-protocol-sheet";
import { Heart } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest, parseApiError } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Input } from "@/components/ui/input";
import { readTalkDeviceSession, talkDeviceKey, writeTalkDeviceSession } from "@/lib/talk-device-storage";
import { calendarDate } from "@/lib/calendar-activity";
import { calendarEventHref, calendarOccurrenceZone } from "@/lib/calendar-view";
import type { CalendarEvent } from "@shared/schema";
import type { GuidedCalendarSource } from "@shared/guided-calendar-outcome";
import { intent } from "@shared/together";
import { deviceTimezone } from "@/hooks/use-life-projections";
import { useJourneyNavigation, useJourneyScroll } from "@/lib/journey-navigation";
import { useTalkDrafts } from "@/hooks/use-talk-drafts";
import { useLearningPreferences } from "@/hooks/use-learning-preferences";
import { LearningPreferenceFields } from "@/components/learning-preference-fields";
import { SupportResetOffer } from "@/components/support-reset-offer";
import { learningRequest } from "@/lib/learning-request";
import { LocalReading } from "@/components/learning-guide-steps";
import { learningChoices } from "@shared/learning-preferences";

interface ChatMessage {
  role: "assistant" | "user" | "insight";
  content: string;
  insightCategory?: string;
  insightTitle?: string;
  isError?: boolean;
  suggestion?: ChatSuggestion;
  personSuggestion?: PersonSuggestion | null;
  triggeredByUserMessage?: string;
  applicationSupport?: { listen: boolean };
}

type ChatSuggestion =
  | { kind: "trigger_protocol"; reason?: string }
  | { kind: "spiritual_prompt"; reason?: string; mode?: "meditate" | "pray" };


interface SavedSession {
  accountId?: string;
  id: string;
  savedAt: number;
  preview: string;
  topicTitle?: string;
  categories: string[];
  messageCount: number;
  messages: ChatMessage[];
  systemContext?: string;
  useLearningPreferences?: boolean;
}

function generateSessionId(): string {
  return `talk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function formatSessionDate(ts: number): string {
  const now = Date.now();
  const diff = now - ts;
  const day = 86400000;
  if (diff < day) return "Today";
  if (diff < 2 * day) return "Yesterday";
  if (diff < 7 * day) return "This week";
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatSessionTime(ts: number): string {
  return new Date(ts).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function loadHistory(ownerId?: string): SavedSession[] {
  try {
    const raw = localStorage.getItem(talkDeviceKey("history", ownerId));
    if (!raw) return [];
    return JSON.parse(raw) as SavedSession[];
  } catch {
    return [];
  }
}

function saveSessionToHistory(session: SavedSession, ownerId?: string): boolean {
  try {
    const history = loadHistory(ownerId).filter((s) => s.id !== session.id);
    history.unshift(session);
    localStorage.setItem(talkDeviceKey("history", ownerId), JSON.stringify(history));
    return true;
  } catch {
    return false;
  }
}

function buildSessionPreview(msgs: ChatMessage[]): string {
  const firstUser = msgs.find((m) => m.role === "user");
  if (!firstUser) return "New conversation";
  return firstUser.content.length > 80 ? firstUser.content.slice(0, 80) + "…" : firstUser.content;
}

const TALK_GREETING = "This is a space for you. There's no agenda here, no rush, no judgment.";

const TALK_WELCOME_MESSAGE: ChatMessage = {
  role: "assistant",
  content: `${TALK_GREETING}\n\nWhat's on your mind today? Or if you're not sure, we can sit with that for a moment too.`,
};

/**
 * Builds a context-aware welcome message using the DW Prompt Kit.
 * Falls back to the generic welcome message if context cannot be read.
 */
function getContextualWelcomeMessage(ownerId?: string): ChatMessage {
  try {
    const statuses = getSwitchStatuses();
    const { energy } = getCurrentEnergyContext(ownerId);
    const prompt = getDailyPrompt(statuses, energy);
    return {
      role: "assistant",
      content: `${TALK_GREETING}\n\n${prompt.text}`,
    };
  } catch {
    return TALK_WELCOME_MESSAGE;
  }
}

const INTENT_WELCOME_MESSAGES: Record<string, string> = {
  stress: "I'm here. Let's slow down and look at what's weighing on you.\n\nWhat's going on?",
  plan: "Good. Let's get clear on what needs to happen and build from there.\n\nWhat needs sorting first?",
  move: "Ready when you are. Let's find movement that fits where you're at today.\n\nWhat does your body feel like right now?",
  eat: "Let's work on this. Eating well doesn't have to be complicated.\n\nTell me where you're starting from.",
  talk: "This is a space for you. No agenda, no rush.\n\nWhat's on your mind?",
};

function getIntentWelcomeMessage(): ChatMessage | null {
  try {
    const intent = localStorage.getItem("dw_first_intent");
    if (!intent) return null;
    localStorage.removeItem("dw_first_intent");
    const content = INTENT_WELCOME_MESSAGES[intent];
    if (!content) return null;
    return { role: "assistant", content };
  } catch {
    return null;
  }
}

const TALK_SYSTEM_PROMPT = "You are DW, a versatile personal companion. Answer the actual request, including general questions, research, explanations and creative work. Use relevant context the person shared. Consider practical constraints and the effects across their life without forcing a wellness angle. When they want to be heard, listen. Offer one helpful next action when useful. Distinguish suggestions from verified facts. Never claim to have accessed a source, sent something, changed a plan or performed an action without confirmation.";

export function TalkItOutPage() {
  usePageMeta("Talk to DW", "Process emotions and find clarity through a guided conversation with DW.");
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const search = useSearch();
  const journey = useJourneyNavigation();
  const { user } = useAuth();
  const isLoggedIn = !!user;
  const ownerId = user?.id;
  const support = useSupportExperience(ownerId);
  const learning = useLearningPreferences();
  const queryClient = useQueryClient();
  const { captureInsight, insights } = useInsights();
  const conversationStatus = useQuery<{ conversationLocalOnly?: boolean }>({
    queryKey: ["/api/ai/status"], staleTime: 30_000, retry: false,
  });
  const { input, active: activeDraft, recoverable, volatile, setInput, chooseDraft, restoreDraft, acceptHandoff } = useTalkDrafts(ownerId);
  const homeIntentId = new URLSearchParams(search).get("homeIntent");
  useEffect(() => {
    if (homeIntentId) acceptHandoff(homeIntentId);
  }, [homeIntentId, acceptHandoff]);
  const calendarParams = new URLSearchParams(search);
  const calendarEventId = calendarParams.get("calendarEvent");
  const occurrenceStart = calendarParams.get("calendarOccurrence");
  const occurrenceZone = calendarOccurrenceZone(calendarParams.get("calendarZone"));
  const validCalendarEventId = calendarEventId && /^[a-zA-Z0-9_-]{1,128}$/.test(calendarEventId)
    ? calendarEventId
    : null;
  const calendarContext = useQuery<CalendarEvent & { calendarSource?: GuidedCalendarSource }>({
    queryKey: ["/api/calendar", "dw-context", ownerId, validCalendarEventId, occurrenceStart, occurrenceZone],
    enabled: Boolean(ownerId && validCalendarEventId),
    retry: false, staleTime: 0,
    queryFn: async ({ signal }) => {
      const path = `/api/calendar/${encodeURIComponent(validCalendarEventId!)}`;
      if (occurrenceStart !== null) {
        const date = calendarDate(occurrenceStart);
        if (!date || date.toISOString() !== occurrenceStart) throw new Error("Calendar activity unavailable");
        const params = new URLSearchParams({ timezone: occurrenceZone ?? deviceTimezone() });
        const response = await fetch(`${path}/occurrences/${encodeURIComponent(occurrenceStart)}?${params}`, { signal, credentials: "include" });
        if (!response.ok) throw new Error([401, 403, 404].includes(response.status) ? "Calendar activity unavailable" : "Calendar activity could not be verified");
        const { event, source }: { event: CalendarEvent; source: GuidedCalendarSource } = await response.json();
        if (event.id !== validCalendarEventId || event.userId !== ownerId || source.occurrenceStart !== occurrenceStart) throw new Error("Calendar activity unavailable");
        return { ...event, calendarSource: source };
      }
      const eventResponse = await fetch(path, { signal, credentials: "include" });
      if (!eventResponse.ok) throw new Error([401, 403, 404].includes(eventResponse.status) ? "Calendar activity unavailable" : "Calendar activity could not be verified");
      const event: CalendarEvent = await eventResponse.json();
      if (event.id !== validCalendarEventId || event.userId !== ownerId) throw new Error("Calendar activity unavailable");
      return event;
    },
  });
  const activity = calendarContext.error?.message === "Calendar activity unavailable" ? undefined : calendarContext.data;
  const { plan: contextPlan, message: contextGuideStatus } = useCalendarGuidedPlan(activity);
  const openRequestedTogether = useCallback((message: string) => {
    const launch = intent(message);
    if (!launch) return false;
    if (calendarEventId && !launch.kind && !launch.plan && !/\bresume\b/i.test(message)) {
      return !!contextPlan && openTogether({ plan: contextPlan });
    }
    return openTogether(launch);
  }, [calendarEventId, contextPlan]);
  const activityTime = activity && occurrenceStart ? new Date(activity.startTime).toLocaleString(undefined, {
    weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  }) : null;
  const activityDraft = activity ? `Help me prepare for the Calendar activity “${activity.title}”${activityTime ? ` on ${activityTime}` : ""}.` : null;
  const fromHomeDraft = Boolean(homeIntentId && (activeDraft?.id === homeIntentId || recoverable.some(draft => draft.id === homeIntentId)));
  const contextualEntry = Boolean(calendarEventId || fromHomeDraft);
  const originPath = journey.origin?.split(/[?#]/, 1)[0] ?? "";
  const draftSource = /^\/wellness\/(workouts|machine|practice|history)$/.test(originPath)
    ? "Workouts" : /^\/wellness\/(kitchen|recipe|food|pantry|ingredients|ingredient|nutrition|compare|diet|groceries)$/.test(originPath)
    ? "Food & meals" : originPath === "/calendar" ? "Calendar" : originPath === "/day/start" ? "Today"
    : originPath === "/weekly-review" ? "Weekly Review" : originPath === "/command-center" ? "Home" : "your last screen";
  const prefillingActivity = useRef<string | null>(null);
  useEffect(() => {
    if (!activity || !activityDraft) return;
    const activityKey = activity.id + ":" + (occurrenceStart ?? "");
    if (prefillingActivity.current === activityKey) return;
    prefillingActivity.current = activityKey;
    setInput((draft) => draft.trim() ? draft : activityDraft);
  }, [activity, activityDraft, occurrenceStart, setInput]);
  const [supportOpen, setSupportOpen] = useState(false);
  const supportTrigger = useRef<HTMLButtonElement | null>(null);
  const supportFocus = useRef<"trigger" | "composer" | "together">("trigger");
  const [bodyScanOpen, setBodyScanOpen] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(search);
    if (params.get("bodyScan") !== "1") return;
    setBodyScanOpen(true);
    params.delete("bodyScan");
    const query = params.toString();
    journey.replace(query ? "/talk?" + query : "/talk");
  }, [search, navigate]);
  const [chatMode, setChatMode] = useState<DWMode>("companion");
  const [chatModeReason, setChatModeReason] = useState<string>("");
  const [chatModeReasonOpen, setChatModeReasonOpen] = useState<boolean>(false);
  const entry = new URLSearchParams(search);
  const daypart = homeDaypart(useHomeClock());
  const [unsavedDevice, warnDevice] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(()=>entry.get("chats")==="1");
  const [historyQuery, setHistoryQuery] = useState("");
  const [attachment,setAttachment] = useState(()=>entry.get("attach")==="1");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [history, setHistory] = useState<SavedSession[]>(() => loadHistory(ownerId));
  const [initialSession] = useState(() => readTalkDeviceSession<ChatMessage>(ownerId));
  const [usePreferences, setUsePreferences] = useState(initialSession?.useLearningPreferences !== false);
  const localOnly = conversationStatus.data?.conversationLocalOnly;
  const sessionIdRef = useRef(initialSession?.id ?? generateSessionId());
  // Save as Learning Thread (Spec 13 PR C)
  const [saveThreadOpen, setSaveThreadOpen] = useState(false);
  const [threadTitleDraft, setThreadTitleDraft] = useState("");
  const [threadLinkKey, setThreadLinkKey] = useState("");
  const linkTargets = useQuery<{ targets: Array<{ type: string; id: string; title: string }> }>({
    queryKey: ["/api/learning-threads/link-targets", user?.id],
    enabled: saveThreadOpen && !!user?.id,
    queryFn: async () => (await apiRequest("GET", "/api/learning-threads/link-targets")).json(),
    retry: false,
  });

  const [systemOverrideOverride, setSystemOverrideOverride] = useState(initialSession?.systemContext ?? null);
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (initialSession) return initialSession.messages;
    const intentMessage = getIntentWelcomeMessage();
    return [intentMessage ?? getContextualWelcomeMessage(ownerId)];
  });
  const [isTyping, setIsTyping] = useState(false);
  const sendInFlight = useRef(false);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);
  const [voiceModeActive, setVoiceModeActive] = useState(() => {
    try { return localStorage.getItem(talkDeviceKey("spoken-replies", ownerId)) === "on"; } catch { return false; }
  });
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceConvOpen, setVoiceConvOpen] = useState(()=>entry.get("voice")==="1");
  const voiceConvOpenRef = useRef(false);
  voiceConvOpenRef.current = voiceConvOpen;
  const ttsRef = useRef<SpeechSynthesisUtterance | null>(null);
  const replyNavigation = useRef<ReturnType<typeof setTimeout> | null>(null);
  const conversationMounted = useRef(false);
  const voiceModeActiveRef = useRef(voiceModeActive);
  voiceModeActiveRef.current = voiceModeActive;

  useEffect(() => {
    conversationMounted.current = true;
    window.speechSynthesis?.getVoices();
    return () => {
      conversationMounted.current = false;
      if (ttsRef.current) window.speechSynthesis?.cancel();
      if (replyNavigation.current !== null) clearTimeout(replyNavigation.current);
    };
  }, []);

  const speakDWResponse = useCallback((text: string) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const stripped = text
      .replace(/[#*`_~[\]()>]/g, "")
      .replace(/\n+/g, " ")
      .trim()
      .slice(0, 800);
    const utter = new SpeechSynthesisUtterance(stripped);
    utter.rate = 0.95;
    utter.pitch = 1;
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(v =>
      /Samantha|Karen|Moira|Google US English|Microsoft Aria|Zira/i.test(v.name)
    ) || voices.find(v => v.lang.startsWith("en") && !v.localService) || voices[0];
    if (preferred) utter.voice = preferred;
    ttsRef.current = utter;
    utter.onstart = () => setIsSpeaking(true);
    utter.onend = utter.onerror = () => {
      if (ttsRef.current !== utter) return;
      ttsRef.current = null;
      setIsSpeaking(false);
    };
    window.speechSynthesis.speak(utter);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (ttsRef.current) window.speechSynthesis?.cancel();
    ttsRef.current = null;
    setIsSpeaking(false);
  }, []);
  const [crisisDialogOpen, setCrisisDialogOpen] = useState(false);
  const [lifeSystemDialogOpen, setLifeSystemDialogOpen] = useState(false);
  const [pendingLifeSystemText, setPendingLifeSystemText] = useState("");
  const [pendingCrisisMessage, setPendingCrisisMessage] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);
  const [checkinModalOpen, setCheckinModalOpen] = useState(false);
  const [checkinBannerDismissed, setCheckinBannerDismissed] = useState(false);
  const [savedPlanIds, setSavedPlanIds] = useState<Set<number>>(new Set());
  const [plansOpen, setPlansOpen] = useState(false);
  const [triggerSheetOpen, setTriggerSheetOpen] = useState(false);
  const [triggerSheetSeed, setTriggerSheetSeed] = useState<{ feeling: string; assumption: string }>({ feeling: "", assumption: "" });
  const [viewingPlan, setViewingPlan] = useState<{ id: string; content: string; savedAt: number } | null>(null);
  const [savedPlansList, setSavedPlansList] = useState<Array<{ id: string; preview: string; content: string; savedAt: number }>>(() => {
    try { return JSON.parse(localStorage.getItem(talkDeviceKey("plans", ownerId)) || "[]"); } catch { return []; }
  });
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const conversationScrollRef = useRef<HTMLDivElement>(null);
  useJourneyScroll("dw:" + (ownerId ?? "guest") + ":" + sessionIdRef.current, conversationScrollRef, true, initialSession ? "end" : "start");

  const handleSavePlan = (index: number, content: string) => {
    try {
      const existing = JSON.parse(localStorage.getItem(talkDeviceKey("plans", ownerId)) || "[]");
      const plan = {
        id: `plan-${Date.now()}`,
        savedAt: Date.now(),
        preview: content.slice(0, 120).replace(/[#*\n]/g, " ").trim(),
        content,
      };
      const updated = [plan, ...existing].slice(0, 50);
      localStorage.setItem(talkDeviceKey("plans", ownerId), JSON.stringify(updated));
      setSavedPlanIds((prev) => new Set([...Array.from(prev), index]));
      setSavedPlansList(updated);
      toast({ title: "Plan saved", description: "Tap My Plans to view it anytime." });
    } catch {
      toast({ title: "Couldn't save", description: "Please try again.", variant: "destructive" });
    }
  };

  const handleDeletePlan = (id: string) => {
    const updated = savedPlansList.filter((p) => p.id !== id);
    setSavedPlansList(updated);
    localStorage.setItem(talkDeviceKey("plans", ownerId), JSON.stringify(updated));
    if (viewingPlan?.id === id) setViewingPlan(null);
  };
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Staged insight payload: populated inside setMessages updater (where prev.length is
  // accurate), then flushed in a useEffect so the save runs after React commits the update.
  const pendingInsightRef = useRef<{ userText: string; assistantText: string; source: InsightSource } | null>(null);

  // Daily check-in state (feature-gated)
  const dailyCheckinEnabled = isFeatureEnabled("DAILY_CHECKIN");
  const { todayCheckin, isLoading: checkinLoading, submitCheckin, isSubmitting: checkinSubmitting, submissionFailed: checkinFailed, today } = useDailyCheckin();
  const showCheckinBanner = !contextualEntry && dailyCheckinEnabled && !checkinLoading && !todayCheckin &&
    !checkinBannerDismissed && (!isLoggedIn || (support.verified && !support.quiet));

  const previousMessageCount = useRef(messages.length);
  const [showLatest, setShowLatest] = useState(false);
  function scrollToLatest() {
    const scroll = conversationScrollRef.current;
    if (scroll) scroll.scrollTop = scroll.scrollHeight;
    setShowLatest(false);
  }
  useEffect(() => {
    const scroll = conversationScrollRef.current;
    const grew = messages.length > previousMessageCount.current;
    previousMessageCount.current = messages.length;
    if (!scroll || !grew) return;
    const nearBottom = scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop < 220;
    if (nearBottom || messages.at(-1)?.role === "user") scrollToLatest();
    else setShowLatest(true);
  }, [messages]);

  // Active conversation and imported context belong to the same person and session.
  useEffect(() => {
    if (messages.length < 2 && !systemOverrideOverride && usePreferences) return;
    try {
      writeTalkDeviceSession(ownerId, {
        id: sessionIdRef.current,
        messages,
        systemContext: systemOverrideOverride ?? undefined,
        useLearningPreferences: usePreferences,
      });
    } catch { /* optional device storage */ }
  }, [messages, ownerId, systemOverrideOverride, usePreferences]);

  // Flush any staged insight payload after React has committed the messages update.
  // This guarantees capturedIndex and capturedText reflect the finalized state.
  useEffect(() => {
    if (!isFeatureEnabled("CONVERSATION_INSIGHTS")) return;
    const pending = pendingInsightRef.current;
    if (!pending) return;
    pendingInsightRef.current = null;
    try {
      if (shouldCaptureInsight({ userText: pending.userText, assistantText: pending.assistantText })) {
        const insight = buildInsight(pending);
        captureInsight(insight);
        // Also inject an inline insight card into the message stream
        setMessages((prev) => [
          ...prev,
          {
            role: "insight" as const,
            content: insight.summary,
            insightCategory: insight.category,
            insightTitle: insight.title,
          },
        ]);
      }
    } catch {
      // Insight capture is non-critical – swallow any error
    }
  }, [messages, captureInsight]);

  // Voice captions belong to this conversation. Use its on-device preview
  // instead of silently sending transcripts to a second model for a title.
  const skipAutoTitle = useRef(Boolean(initialSession));
  const appendVoiceTranscript = (role: "user" | "assistant", content: string) => {
    skipAutoTitle.current = true;
    setMessages((prev) => [...prev, { role, content }]);
  };
  const titleMutation = useMutation({
    mutationFn: async ({ messages }: { messages: ChatMessage[]; sessionId: string }) => {
      const history = messages.filter((m) => m.role !== "insight").slice(0, 8);
      const res = await apiRequest("POST", "/api/chat/smart", {
        message:
          "In 4 words or fewer, what is the core topic of this conversation? Reply ONLY with the title, no punctuation.",
        context: "title-gen",
        conversationHistory: history,
        systemOverride:
          "You are a conversation labeler. Return ONLY a 4-word-or-fewer topic title. No punctuation, no explanation.",
      });
      return res.json();
    },
    onSuccess: (data, { sessionId }) => {
      const title = (data?.response as string | undefined)?.trim();
      if (!title) return;
      // Update the saved session with the AI-generated title
      const history = loadHistory(ownerId);
      const idx = history.findIndex((s) => s.id === sessionId);
      if (idx !== -1) {
        history[idx].topicTitle = title;
        try {
          localStorage.setItem(talkDeviceKey("history", ownerId), JSON.stringify(history));
        } catch {
          // storage unavailable
        }
        setHistory([...history]);
      }
    },
  });

  // Save as Learning Thread mutation (Spec 13 PR C)
  const saveThreadMutation = useMutation({
    mutationFn: async (title: string) => {
      const realMessages = messages
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
      const link = linkTargets.data?.targets.find(item => `${item.type}:${item.id}` === threadLinkKey);
      if (threadLinkKey && !link) throw new Error("Selected life system link is unavailable.");
      const res = await apiRequest("POST", "/api/learning-threads", {
        title: title.trim(),
        messages: realMessages,
        ...(link ? { linkedToType: link.type, linkedToId: link.id } : {}),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/learning-threads"] });
      toast({
        title: "Saved as Learning Thread",
        description: "Find it in Guidance → Conversations.",
      });
      setSaveThreadOpen(false);
      setThreadTitleDraft("");
      setThreadLinkKey("");
    },
    onError: () => {
      toast({
        title: "Couldn't save thread",
        description: "Try again in a moment.",
        variant: "destructive",
      });
    },
  });

  const handleSaveAsThread = () => {
    setThreadLinkKey("");
    // Pre-fill the title with the session topic if AI generated one
    const sessionInHistory = loadHistory(ownerId).find((s) => s.id === sessionIdRef.current);
    const suggested = sessionInHistory?.topicTitle ?? "";
    setThreadTitleDraft(suggested);
    setSaveThreadOpen(true);
  };

  // Save the active thread under the same identifier when a user has started it.
  useEffect(() => {
    if (messages.length < 2 && !systemOverrideOverride) return;
    // Collect categories from insight messages in this session
    const cats = Array.from(
      new Set(messages.filter((m) => m.role === "insight" && m.insightCategory).map((m) => m.insightCategory!))
    );
    const session: SavedSession = {
      id: sessionIdRef.current,
      savedAt: Date.now(),
      preview: buildSessionPreview(messages),
      topicTitle: loadHistory(ownerId).find((item) => item.id === sessionIdRef.current)?.topicTitle,
      categories: cats,
      messageCount: messages.filter((m) => m.role !== "insight").length,
      messages,
      systemContext: systemOverrideOverride ?? undefined,
      useLearningPreferences: usePreferences,
    };
    const persisted=saveSessionToHistory(session,ownerId);
    warnDevice(!persisted);
    if (persisted) setHistory(loadHistory(ownerId));
    else setHistory(prev=>[session,...prev.filter(s=>s.id!==session.id)]);
    // Attempt AI title generation once per session after 4 real messages
    const realCount = messages.filter((m) => m.role !== "insight").length;
    if (localOnly === false && !skipAutoTitle.current && realCount >= 4 &&
        !messages.some(message => message.applicationSupport)) {
      skipAutoTitle.current = true;
      titleMutation.mutate({ messages, sessionId: sessionIdRef.current });
    }
  }, [messages, ownerId, systemOverrideOverride, usePreferences, localOnly]);

  const handleNewConversation = useCallback(() => {
    stopSpeaking();
    setMessages([getContextualWelcomeMessage(ownerId)]);
    chooseDraft("");
    setLastFailedMessage(null);
    sessionIdRef.current = generateSessionId();
    skipAutoTitle.current = false;
    setHistoryOpen(false);
    setSystemOverrideOverride(null);
    setUsePreferences(true);
    try {
      localStorage.removeItem(talkDeviceKey("session", ownerId));
    } catch {
      // ignore
    }
  }, [ownerId, stopSpeaking, chooseDraft]);

  const handleRestoreSession = useCallback((session: SavedSession) => {
    stopSpeaking();
    setMessages(session.messages);
    setLastFailedMessage(null);
    setSystemOverrideOverride(session.systemContext ?? null);
    setUsePreferences(session.useLearningPreferences !== false);
    sessionIdRef.current = session.id;
    skipAutoTitle.current = true; // don't re-generate title for restored sessions
    setHistoryOpen(false);
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  }, [stopSpeaking]);

  // Derive current-conversation insights from insight messages
  const sessionInsights = messages.filter((m) => m.role === "insight");

  // Prefill input from insight card "Continue with DW" (?insightId=<id>)
  // Track whether we've already applied the prefill so it only happens once
  // per page load, even though the effect re-runs as `insights` loads.
  const insightPrefillApplied = useRef(false);
  useEffect(() => {
    if (insightPrefillApplied.current) return;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const insightId = params.get("insightId");
    if (!insightId) return;

    let insight: { title?: string; summary?: string } | null = null;

    // 1) Try sessionStorage (works on the same device without waiting for API)
    try {
      const stored = window.sessionStorage?.getItem(`dwInsight:${insightId}`);
      if (stored) {
        insight = JSON.parse(stored) as { title?: string; summary?: string };
        window.sessionStorage.removeItem(`dwInsight:${insightId}`);
      }
    } catch {
      // sessionStorage unavailable – continue to fallback
    }

    // 2) Fallback: find by id in local or backend insights
    // For auth users this list may be empty until the backend request resolves,
    // so the effect re-runs via the `insights` dep; the guard above prevents duplication.
    if (!insight) {
      try {
        const found = insights.find((i) => i.id === insightId);
        if (found) insight = found;
      } catch {
        // unavailable – skip
      }
    }

    if (insight) {
      insightPrefillApplied.current = true;
      const context = insight.summary
        ? `Continue from this insight — "${insight.title ?? ""}": ${insight.summary}`
        : `Continue from this insight: ${insight.title ?? ""}`;
      chooseDraft(context);

      // Remove only the insightId query param, preserving any others (e.g. jumpToMessageIndex)
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete("insightId");
        const newSearch = url.searchParams.toString();
        const newPath = newSearch ? `${url.pathname}?${newSearch}` : url.pathname;
        journey.replace(newPath);
      } catch {
        // URL parsing failed – fail silently without changing the URL
      }
    }
  }, [insights, chooseDraft]); // re-run when backend insights load; guard prevents double-apply

  // One-time generic prefill from ?prefill=<encoded-text>&src=home_card (or any src).
  // A prefill opened deliberately becomes a separate draft.
  // Removes only the `prefill` (and `src`) params from the URL after applying.
  const genericPrefillApplied = useRef(false);
  useEffect(() => {
    if (genericPrefillApplied.current) return;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    // URLSearchParams.get() already returns a decoded string; no further
    // decoding needed (double-decoding would break inputs like "100%").
    const prefillText = params.get("prefill");
    if (!prefillText) return;

    genericPrefillApplied.current = true;
    chooseDraft(prefillText);

    // Auto-focus the input so the user can start typing immediately.
    setTimeout(() => {
      inputRef.current?.focus();
    }, 0);

    // Remove only the prefill and src params, preserving any others.
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("prefill");
      url.searchParams.delete("src");
      const newSearch = url.searchParams.toString();
      const newPath = newSearch ? `${url.pathname}?${newSearch}` : url.pathname;
      journey.replace(newPath);
    } catch {
      // URL parsing failed – fail silently
    }
  }, [chooseDraft, navigate]);

  // Fetch owner-approved draft material via authenticated API, never place
  // private draft text in URL history or automatically send it to a model.
  useEffect(() => {
    if (!user?.id) return;
    const params=new URLSearchParams(window.location.search);
    const day=params.get("draftDay");
    if(params.get("src")!=="life-os-content" || !day || !/^\d{1,2}$/.test(day)) return;
    let active=true;
    void apiRequest("GET","/api/life-os/content/"+day).then(r=>r.json()).then(result=>{
      if(!active||typeof result.prompt!=="string")return;
      chooseDraft(result.prompt);
      const url=new URL(window.location.href);url.searchParams.delete("draftDay");url.searchParams.delete("src");
      navigate(url.pathname+url.search,{replace:true});
    }).catch(()=>{if(active)toast({title:"Approved draft unavailable",description:"Return to My Plan to review your public-material approval."});});
    return ()=>{active=false;};
  }, [user?.id, chooseDraft]);

  // Jump-to-moment: handle ?jumpToMessageIndex on first render
  useEffect(() => {
    if (typeof window === "undefined") return;
    const targetIndex = parseJumpToMessageIndex(window.location.search);
    if (targetIndex === null) return;

    const idx = targetIndex;

    // Remove query params from URL without adding a history entry
    navigate("/talk", { replace: true });

    // Poll for the target element – messages may render asynchronously after
    // state restoration, so we retry for up to ~3s before giving up.
    const selector = `[data-testid="message-talk-${idx}"]`;
    const maxAttempts = 30;
    const intervalMs = 100;

    let attempts = 0;
    let intervalId: ReturnType<typeof setInterval> | null = null;
    let highlightTimeoutId: ReturnType<typeof setTimeout> | undefined;

    const tryScroll = () => {
      attempts += 1;
      const el = document.querySelector(selector) as HTMLElement | null;
      if (el) {
        if (intervalId !== null) {
          clearInterval(intervalId);
          intervalId = null;
        }
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        setHighlightedIndex(idx);
        highlightTimeoutId = setTimeout(() => setHighlightedIndex(null), 2000);
        return;
      }
      if (attempts >= maxAttempts && intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    intervalId = setInterval(tryScroll, intervalMs);

    return () => {
      if (intervalId !== null) clearInterval(intervalId);
      if (highlightTimeoutId !== undefined) clearTimeout(highlightTimeoutId);
    };
  }, [navigate]); // navigate is stable (wouter hook ref), included for correctness

  const chatMutation = useMutation({
    networkMode: "always",
    mutationFn: async ({ message, history }: { message: string; history: ChatMessage[] }) => {
      const response = await apiRequest("POST", "/api/chat/smart", {
        message,
        context: "talk-it-out",
        conversationHistory: history,
        ...(localOnly ? {
          learningSupport: usePreferences
            ? { enabled: true, ...learningChoices(learning.preferences) }
            : { enabled: false },
        } : {}),
        systemOverride: systemOverrideOverride || TALK_SYSTEM_PROMPT,
        // Hysteresis: tell the picker which lane we're already in so it
        // requires a clearly stronger signal to switch lanes mid-thread.
        previousMode: chatMode,
      });
      return response.json();
    },
    onSuccess: (data, { message: userMessage }) => {
      sendInFlight.current = false;
      if (data && Object.prototype.hasOwnProperty.call(data, "journey")) {
        void queryClient.invalidateQueries({ queryKey: ["/api/transformation"] });
        void queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      }
      if (!conversationMounted.current) return;
      // Stage the insight payload inside the setMessages updater so we capture
      // prev.length (the accurate future index) and the post-processed text.
      // The actual save is deferred to a useEffect that fires after React commits
      // the state update, guaranteeing the captured values are correct even in
      // React 18 Concurrent Mode where the updater may run asynchronously.
      setMessages((prev) => {
        const applicationSupport: ChatMessage["applicationSupport"] =
          typeof data?.applicationSupport?.listen === "boolean" ? data.applicationSupport : undefined;
        const processedWithHistory = applicationSupport ? { text: data.response } : postProcessAssistantMessage({
          assistantText: data.response,
          userMessage,
          conversationHistory: prev,
        });
        if (data.response && !applicationSupport && localOnly === false) {
          pendingInsightRef.current = {
            userText: userMessage,
            assistantText: processedWithHistory.text,
            source: {
              surface: "talk",
              messageTimestamp: Date.now(),
              messageIndex: prev.length, // the new message will occupy this index
            },
          };
        }
        const suggestion: ChatSuggestion | undefined =
          data?.suggestion && typeof data.suggestion === "object" && data.suggestion.kind
            ? data.suggestion
            : undefined;
        const personSuggestion: PersonSuggestion | undefined =
          data?.personSuggestion && typeof data.personSuggestion === "object" && data.personSuggestion.personId
            ? data.personSuggestion
            : undefined;
        return [
          ...prev,
          {
            role: "assistant",
            content: processedWithHistory.text,
            ...(applicationSupport ? { applicationSupport } : {}),
            ...(suggestion ? { suggestion, triggeredByUserMessage: userMessage } : {}),
            ...(personSuggestion ? { personSuggestion } : {}),
          },
        ];
      });
      // Update the active DW lane from the picker (unless the user locked one).
      if (data?.dwMode) {
        const next = data.dwMode.id as DWMode;
        if (DW_MODES.some((m) => m.id === next)) {
          setChatMode(next);
          setChatModeReason(typeof data.dwMode.reason === "string" ? data.dwMode.reason : "");
        }
      }
      // Handle DW navigation — take user to the relevant feature
      if (data.navigation?.path) {
        if (replyNavigation.current !== null) clearTimeout(replyNavigation.current);
        const sessionId = sessionIdRef.current;
        replyNavigation.current = setTimeout(() => {
          if (conversationMounted.current && sessionIdRef.current === sessionId) navigate(data.navigation.path);
        }, 1200);
      }
      setIsTyping(false);
      if (localOnly === false && !data.applicationSupport && voiceModeActiveRef.current && data.response && !voiceConvOpenRef.current) {
        speakDWResponse(data.response);
      }
    },
    onError: (error, { message: userMessage }) => {
      sendInFlight.current = false;
      if (!conversationMounted.current) return;
      setLastFailedMessage(userMessage);
      const errDetail = parseApiError(error);
      const status = error instanceof Error ? /^([45]\d\d): /.exec(error.message)?.[1] : undefined;
      const isGuestLimit = status === "429" && errDetail.toLowerCase().includes("guest chat limit");
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: isGuestLimit
            ? "You’ve reached today’s guest chat limit. Sign in for more conversations with DW."
            : `DW couldn’t complete this reply. ${navigator.onLine ? "Try again." : "Reconnect, then try again."}${status ? ` (DW-CHAT-${status})` : ""}`,
          isError: true,
        },
      ]);
      setIsTyping(false);
    },
  });

  const sendChat = useCallback((message: string, history = messages) => {
    chatMutation.mutate({ message, history: history.slice(-10) });
  }, [chatMutation, messages]);

  const openRequestedBodyScan = useCallback((message: string) => {
    if (!requestsBodyScan(message)) return false;
    setBodyScanOpen(true);
    return true;
  }, []);

  const handleSend = () => {
    if (!input.trim() || sendInFlight.current) return;

    const userMessage = input.trim();

    // Detect life system pastes — look for 3+ of the life-system keywords and minimum length
    const lsKeywords = ["workout", "breakfast", "lunch", "dinner", "core rules", "meal prep", "grocery", "morning routine", "life system", "wake up", "pushups", "sets", "reps", "weekly schedule", "snack", "wind down", "app work", "clean reset"];
    if (userMessage.length > 300) {
      const lower = userMessage.toLowerCase();
      const hits = lsKeywords.filter((kw) => lower.includes(kw)).length;
      if (hits >= 3) {
        setPendingLifeSystemText(userMessage);
        setLifeSystemDialogOpen(true);
        return;
      }
    }

    const crisisAnalysis = analyzeCrisisRisk(userMessage);
    if (crisisAnalysis.isPotentialCrisis) {
      setPendingCrisisMessage(userMessage);
      setCrisisDialogOpen(true);
      return;
    }

    if (openRequestedBodyScan(userMessage) || (isLoggedIn && openRequestedTogether(userMessage))) { setInput(""); return; }
    if (!navigator.onLine) {
      toast({ title: "Draft kept", description: "Reconnect, then send when you’re ready." });
      return;
    }
    sendInFlight.current = true;
    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setInput("");
    setLastFailedMessage(null);
    setIsTyping(true);
    sendChat(userMessage);
  };

  const handleVoiceSend = useCallback((text: string) => {
    if (!text.trim() || sendInFlight.current) return;
    const crisisAnalysis = analyzeCrisisRisk(text);
    if (crisisAnalysis.isPotentialCrisis) {
      setPendingCrisisMessage(text);
      setCrisisDialogOpen(true);
      return;
    }
    if (openRequestedBodyScan(text) || (isLoggedIn && openRequestedTogether(text))) return;
    sendInFlight.current = true;
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setLastFailedMessage(null);
    setIsTyping(true);
    sendChat(text);
  }, [sendChat, isLoggedIn, openRequestedBodyScan, openRequestedTogether]);

  const handleCrisisResume = (responseMessage?: string, sendToAI?: boolean) => {
    const messageToSend = pendingCrisisMessage;
    if (sendToAI && sendInFlight.current) return;
    setInput(draft => draft.trim() === messageToSend.trim() ? "" : draft);
    setPendingCrisisMessage("");
    
    if (sendToAI && messageToSend) {
      sendInFlight.current = true;
      setMessages((prev) => [...prev, { role: "user", content: messageToSend }]);
      setIsTyping(true);
      sendChat(messageToSend);
    } else if (responseMessage) {
      if (messageToSend) {
        setMessages((prev) => [...prev, { role: "user", content: messageToSend }]);
      }
      setMessages((prev) => [...prev, { role: "assistant", content: responseMessage }]);
    }
  };

  const handleFeedback = (messageId: string, type: "positive" | "negative", comment?: string) => {
    saveChatFeedback(messageId, type, "talk-it-out", comment);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  const archive=useQuery<SavedSession[]>({
    queryKey:["/api/conversations","search",ownerId],
    enabled:!!ownerId && historyOpen, retry:false, staleTime:0,
    queryFn:async({signal})=>{
      const res=await fetch("/api/conversations",{credentials:"include",cache:"no-store",signal});
      if(!res.ok)throw Error("Account history unavailable");
      type Row={id:string;userId:string;guestId?:string;lastMessageAt:string;title:string;messages:ChatMessage[]};
      const rows:Row[]=await res.json();
      return rows.flatMap(row=>{
        if(row.userId!==ownerId || !Array.isArray(row.messages))return [];
        const transcript=row.messages.filter(m=>m&&typeof m.content==="string"&&["user","assistant","insight"].includes(m.role));
        if(!transcript.length)return [];
        return [{
          id:row.guestId?.startsWith("dw:talk_")?row.guestId.slice(3):"account:"+row.id,
          accountId:row.id,savedAt:Date.parse(row.lastMessageAt)||0,topicTitle:row.title,
          preview:buildSessionPreview(transcript),messages:transcript,messageCount:transcript.length,
          categories:Array.from(new Set(transcript.flatMap(m=>m.insightCategory?[m.insightCategory]:[])))
        }];
      });
    }
  });
  const saveToAccount=useMutation({
    retry:false,networkMode:"always",
    mutationFn:async(s:SavedSession)=>{
      if(!ownerId)throw Error();
      await apiRequest("POST","/api/conversations/sync",{expectedOwner:ownerId,conversations:[{
        id:s.id,title:(s.topicTitle||s.preview||"Chat").slice(0,500),messages:s.messages
          .filter(m=>!m.isError).map(({role,content,insightCategory,insightTitle})=>({role,content,insightCategory,insightTitle}))
      }]});
    },
    onSuccess:()=>queryClient.invalidateQueries({queryKey:["/api/conversations"]})
  });
  const combined=new Map(history.map(s=>[s.id,s]));
  for(const remote of archive.data??[]){
    const device=combined.get(remote.id);
    const prefix=(a:SavedSession,b:SavedSession)=>a.messages.every((m,i)=>m.role===b.messages[i]?.role && m.content===b.messages[i]?.content);
    if(!device || prefix(device,remote)){
      combined.set(remote.id,{...device,...remote});
    }else if(!prefix(remote,device)){
      const copy="account:"+remote.accountId;
      combined.set(copy,{...remote,id:copy,topicTitle:"Account copy · "+remote.topicTitle});
    }
  }
  const searchable=Array.from(combined.values()).sort((a,b)=>b.savedAt-a.savedAt);
  // All unique categories across all sessions (for toggles)
  const allCategories = Array.from(
    new Set(searchable.flatMap((s) => s.categories ?? []))
  ).sort();

  // Sessions filtered by selected category
  const needle=historyQuery.trim().toLowerCase();
  const filteredHistory = searchable.filter(s=>
    (!selectedCategory || (s.categories??[]).includes(selectedCategory)) &&
    (!needle || [s.topicTitle,s.preview,...s.messages.map(m=>m.content)].some(t=>t?.toLowerCase().includes(needle)))
  );

  const groupedHistory = filteredHistory.reduce<Record<string, SavedSession[]>>((acc, session) => {
    const label = formatSessionDate(session.savedAt);
    if (!acc[label]) acc[label] = [];
    acc[label].push(session);
    return acc;
  }, {});
  const isNewConversation = messages.length === 1 && messages[0].role === "assistant";
  const showWelcome = isNewConversation && !contextualEntry;
  const roleLabel = DW_MODES.find((mode) => mode.id === chatMode)?.label ?? "Companion";

  function showSupportChoices(trigger: HTMLButtonElement) {
    supportTrigger.current = trigger;
    supportFocus.current = "trigger";
    setSupportOpen(true);
  }

  function draftSupportRequest(mode: SupportMode) {
    if (mode === "together" && contextPlan && openTogether({ plan: contextPlan })) {
      supportFocus.current = "together";
      setSupportOpen(false);
      return;
    }
    const label = supportModeLabels[mode];
    const preference = learning.ready && (mode === "teach" || mode === "think")
      ? learningRequest(learning.preferences) : "";
    setInput(draft => draft.startsWith(label) ? draft : `${label}. ${preference ? preference + " " : ""}${draft}`);
    supportFocus.current = "composer";
    setSupportOpen(false);
  }

  const DIMENSION_COLORS: Record<string, string> = {
    emotional: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
    planning: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
    physical: "bg-green-500/15 text-green-600 dark:text-green-400",
    financial: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
    social: "bg-purple-500/15 text-purple-600 dark:text-purple-400",
    spiritual: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
    nutrition: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
    mindset: "bg-teal-500/15 text-teal-600 dark:text-teal-400",
  };

  return (
    <div className="dw-chat" data-daypart={daypart}>
      <header className="dw-bar">
        <div className="flex items-center">
        <button aria-label={activity?"Back to activity":"Back"} onClick={()=>journey.back(activity ? calendarEventHref(activity.id, calendarDate(activity.startTime) ?? undefined, "events", occurrenceStart, occurrenceZone) : "/command-center")}><ReturnArrow/></button>
        <button onClick={()=>setHistoryOpen(true)} aria-label="View conversation history" data-testid="button-history">Chats</button></div>
        <button aria-label="Return home" onClick={()=>journey.open("/command-center")}><Brand/></button>
        <div className="flex"><button aria-label="View saved plans" data-testid="button-my-plans" onClick={()=>setPlansOpen(true)}><BookmarkPlus/></button>
        <button aria-label="New chat" disabled={isTyping} onClick={handleNewConversation}><NewChatIcon/></button></div>
      </header>
      <Attachment open={attachment} close={()=>setAttachment(false)} append={v=>{setInput(d=>[d,v].filter(Boolean).join("\n"));inputRef.current?.focus()}}/>
      {/* ── Chat History Drawer (left side) ── */}
      <SwipeableDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Chats"
        width="w-[min(88vw,380px)]"
      >
        <Button
          variant="outline"
          size="sm"
          className="mb-3 w-full"
          onClick={handleNewConversation}
          disabled={isTyping}
          data-testid="button-new-conversation"
        >
          <Plus className="h-4 w-4 mr-2" />
          New conversation
        </Button>

        <input type="search" placeholder="Search chats" aria-label="Search chats" className="rounded-full border bg-transparent py-2 px-4 mb-3 w-full" value={historyQuery} onChange={e=>setHistoryQuery(e.target.value)}/>
        <div className="text-xs mb-2 px-1" role="status">
          {!ownerId?"Guest chats stay on this device.":archive.isError?
          <button className="min-h-11" onClick={()=>archive.refetch()}>Account history unavailable · Retry</button>:
          archive.isLoading?"Checking account chats…":"Save a chat to read and search it on your other devices. Unsaved changes stay here."}
          {unsavedDevice&&<p role="alert">This device couldn’t keep the latest chat. Copy it before leaving.</p>}
          {saveToAccount.isError&&<p role="alert">Couldn’t save. The device copy is still here. Check your connection or review the account version.</p>}
        </div>
        {allCategories.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              className={`text-xs px-2.5 py-1 rounded-full border transition-colors font-medium ${
                selectedCategory === null
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-transparent text-muted-foreground border-border hover:border-primary/50"
              }`}
              data-testid="filter-all"
            >
              All
            </button>
            {allCategories.map((cat) => {
              const isActive = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(isActive ? null : cat)}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors font-medium capitalize ${
                    isActive
                      ? (DIMENSION_COLORS[cat] ?? "bg-muted text-foreground") + " border-transparent"
                      : "bg-transparent text-muted-foreground border-border hover:border-primary/40"
                  }`}
                  data-testid={`filter-${cat}`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        <ScrollArea className="flex-1">
          {Object.keys(groupedHistory).length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-40" />
              {needle ? <p>No matching chats</p> : selectedCategory ? (
                <>
                  <p className="text-sm">No <span className="capitalize">{selectedCategory}</span> conversations</p>
                  <button
                    type="button"
                    onClick={() => setSelectedCategory(null)}
                    className="text-xs text-primary mt-1 hover:underline"
                  >
                    Clear filter
                  </button>
                </>
              ) : (
                <>
                  <p className="text-sm">No saved conversations yet</p>
                  <p className="text-xs mt-1 opacity-70">Your first chat will appear here.</p>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {Object.entries(groupedHistory).map(([label, sessions]) => (
                <div key={label}>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-2">{label}</p>
                  <div className="space-y-1">
                    {sessions.map((session) => (
                      <div key={session.id}>
                      <button
                        onClick={() => handleRestoreSession(session)}
                        disabled={isTyping}
                        className={`w-full text-left p-2.5 rounded-lg hover:bg-muted transition-colors ${
                          session.id === sessionIdRef.current ? "bg-muted" : ""
                        }`}
                        data-testid={`session-${session.id}`}
                      >
                        <p className="text-sm font-medium text-foreground truncate">
                          {session.topicTitle ?? session.preview}
                        </p>
                        {session.topicTitle && session.topicTitle !== session.preview && (
                          <p className="text-xs text-muted-foreground truncate mt-0.5">{session.preview}</p>
                        )}
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-xs text-muted-foreground/70">
                            {formatSessionTime(session.savedAt)} · {session.messageCount} msg
                          </span>
                          {session.categories.slice(0, 2).map((cat) => (
                            <span
                              key={cat}
                              className={`text-xs px-1.5 py-0.5 rounded-full ${
                                DIMENSION_COLORS[cat] ?? "bg-muted text-muted-foreground"
                              }`}
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      </button>
                      {ownerId && (session.accountId
                        ? <small className="px-2.5 text-muted-foreground">Saved to account</small>
                        : <button type="button" disabled={isTyping||saveToAccount.isPending}
                            className="text-xs underline min-h-11 px-2.5"
                            onClick={()=>saveToAccount.mutate(session)}>
                          Save to account
                        </button>)}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </SwipeableDrawer>

      {/* ── My Plans Drawer ── */}
      <SwipeableDrawer
        open={plansOpen}
        onClose={() => setPlansOpen(false)}
        title="My Plans"
        width="w-80"
      >
        {savedPlansList.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <BookmarkPlus className="h-8 w-8 mx-auto mb-2 opacity-40" />
            <p className="text-sm">No saved plans yet</p>
            <p className="text-xs mt-1 opacity-70">Tap "Save this plan" below any DW plan to save it here</p>
          </div>
        ) : (
          <div className="space-y-2">
            {savedPlansList.map((plan) => (
              <div key={plan.id} className="group rounded-xl border border-border hover:border-primary/30 bg-card transition-colors">
                <button
                  type="button"
                  className="w-full text-left p-3"
                  onClick={() => { setViewingPlan(plan); setPlansOpen(false); }}
                  data-testid={`plan-item-${plan.id}`}
                >
                  <p className="text-sm font-medium text-foreground line-clamp-2 leading-snug">{plan.preview}</p>
                  <p className="text-xs text-muted-foreground mt-1">{new Date(plan.savedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
                </button>
                <div className="px-3 pb-2">
                  <button
                    type="button"
                    onClick={() => handleDeletePlan(plan.id)}
                    className="text-xs text-muted-foreground/60 hover:text-destructive transition-colors"
                    data-testid={`delete-plan-${plan.id}`}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SwipeableDrawer>

      {/* ── Full Plan View Dialog ── */}
      <Dialog open={!!viewingPlan} onOpenChange={(o) => { if (!o) setViewingPlan(null); }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <DWOrb size={20} state="chat" />
              DW Plan
            </DialogTitle>
          </DialogHeader>
          <div className="dw-chat-response prose prose-sm dark:prose-invert max-w-none mt-2">
            {viewingPlan && (
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  h1: ({ children }) => <h1 className="text-lg font-bold mt-3 mb-1.5 text-foreground">{children}</h1>,
                  h2: ({ children }) => <h2 className="text-base font-semibold mt-3 mb-1 text-foreground border-b border-border/40 pb-1">{children}</h2>,
                  h3: ({ children }) => <h3 className="text-sm font-semibold mt-2 mb-1 text-foreground">{children}</h3>,
                  p: ({ children }) => <p className="text-sm leading-relaxed text-foreground mb-2">{children}</p>,
                  ul: ({ children }) => <ul className="space-y-1 my-1.5 ml-1">{children}</ul>,
                  ol: ({ children }) => <ol className="space-y-1 my-1.5 ml-4 list-decimal">{children}</ol>,
                  li: ({ children }) => <li className="text-sm leading-relaxed text-foreground flex gap-2 items-start"><span className="text-primary mt-1.5 shrink-0">•</span><span>{children}</span></li>,
                  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
                  em: ({ children }) => <em className="italic text-foreground/80">{children}</em>,
                  hr: () => <hr className="my-3 border-border/40" />,
                }}
              >
                {viewingPlan.content}
              </ReactMarkdown>
            )}
          </div>
          <div className="pt-2 flex justify-between items-center border-t border-border/50">
            <p className="text-xs text-muted-foreground">
              Saved {viewingPlan ? new Date(viewingPlan.savedAt).toLocaleDateString("en-US", { month: "long", day: "numeric" }) : ""}
            </p>
            <Button variant="ghost" size="sm" className="text-xs text-destructive hover:text-destructive" onClick={() => { if (viewingPlan) handleDeletePlan(viewingPlan.id); }}>
              Remove plan
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {calendarEventId && (!activity || !isNewConversation) && (
        <div className="shrink-0 border-b border-border/60">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-2">
            {activity && activityDraft ? (
              <section className="min-w-0 flex-1" aria-label="Calendar activity" data-testid="dw-calendar-context">
                <p className="text-xs text-muted-foreground">Calendar activity</p>
                <h2 className="truncate text-sm font-medium" title={activity.title}>{activity.title}</h2>
                {activityTime && <p className="text-xs text-muted-foreground">{activityTime}</p>}
              </section>
            ) : calendarEventId && (
              <p role="status" className="min-w-0 text-sm text-muted-foreground">
                {calendarContext.fetchStatus === "paused" ? "Reconnect to open your Calendar activity."
                  : validCalendarEventId && ownerId && calendarContext.isFetching ? "Opening your Calendar activity…"
                    : calendarContext.error?.message === "Calendar activity could not be verified"
                      ? "Couldn’t check your Calendar activity."
                      : "This Calendar activity is unavailable. You can still talk to DW."}
              </p>
            )}
            {calendarContext.error?.message === "Calendar activity could not be verified" && !activity && (
              <Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => void calendarContext.refetch()}>Retry</Button>
            )}
            {activityDraft && input !== activityDraft && (
              <Button type="button" variant="ghost" size="sm" className="min-h-11 shrink-0 text-xs text-primary" onClick={() => chooseDraft(activityDraft)}>
                Use Calendar draft
              </Button>
            )}
          </div>
        </div>
      )}
      <div ref={conversationScrollRef} onScroll={() => {
        const scroll = conversationScrollRef.current;
        if (showLatest && scroll && scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop < 24) setShowLatest(false);
      }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-testid="dw-conversation-scroll">
        <div className="mx-auto max-w-2xl space-y-4 px-4 py-5">
          {activity && isNewConversation && (
            <section className="dw-panel" data-testid="dw-calendar-context" aria-label="Prepare for this activity">
              <span className="dw-kicker">From your calendar</span>
              <h2>{activity.title}</h2>
              <p>{new Date(activity.startTime).toLocaleString(undefined,{weekday:"long",hour:"numeric",minute:"2-digit"})}</p>
              {activity.description && <p className="whitespace-pre-wrap break-words">{activity.description}</p>}
              {contextPlan ? <TogetherButton label="Start with DW" plan={contextPlan} /> :
                contextGuideStatus && <small>{contextGuideStatus}</small>}
              {activityDraft && input !== activityDraft ?
                <button className="dw-chip" onClick={() => chooseDraft(activityDraft)}>Use Calendar draft</button>
                : <small>Edit your draft below before sending.</small>}
            </section>
          )}
          {fromHomeDraft && isNewConversation && (
            <section className="dw-draft" aria-label="Draft from previous screen">
              <span className="dw-kicker">From {draftSource}</span>
              <h2>What would you like to ask?</h2>
              <p>{activeDraft?.id === homeIntentId ? "Review the details below. You can edit them before sending." : "You have an earlier draft. Choose which one to use."}</p>
              {localOnly && /research|manufacturer|source|look up/i.test(input) &&
                <p>Live research is unavailable. Keep this question as a draft for later.</p>}
            </section>
          )}
          {showWelcome && (
            <section className="flex flex-col items-center gap-2 pb-2 text-center" data-testid="chat-orb-header">
              <h2>What’s on your mind{user?.firstName?", "+user.firstName:""}?</h2>
              {support.verified&&support.quiet&&<p>Quiet mode is on.</p>}
              <div className="flex flex-wrap justify-center gap-2">
                <Button type="button" variant="outline" className="min-h-11" onClick={() => setVoiceConvOpen(true)} data-testid="button-open-voice-conversation">
                  <Headphones className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Speak with DW
                </Button>
                <Button type="button" variant="outline" className="min-h-11" onClick={event => showSupportChoices(event.currentTarget)}>
                  Choose support
                </Button>
              </div>
            </section>
          )}
          {messages.map((message, index) => {
            if (index === 0 && message.role === "assistant" && !systemOverrideOverride && (isNewConversation || !contextualEntry)) return null;
            /* ── Inline insight card ── */
            if (message.role === "insight") {
              return (
                <div
                  key={index}
                  className="animate-fade-in-up flex items-start gap-2.5 my-1"
                  data-testid={`insight-card-${index}`}
                >
                  <div className="mt-0.5 shrink-0 w-5 h-5 flex items-center justify-center rounded-full bg-violet-500/15">
                    <Sparkles className="h-3 w-3 text-violet-500" />
                  </div>
                  <div className="flex-1 px-3 py-2 rounded-xl bg-violet-500/8 border border-violet-500/15 space-y-0.5">
                    {message.insightTitle && (
                      <p className="text-xs font-semibold text-violet-600 dark:text-violet-400 leading-snug">
                        {message.insightTitle}
                      </p>
                    )}
                    <p className="text-xs text-foreground/70 leading-relaxed">{message.content}</p>
                    {message.insightCategory && (
                      <span
                        className={`inline-block mt-1 text-xs px-1.5 py-0.5 rounded-full font-medium ${
                          DIMENSION_COLORS[message.insightCategory] ?? "bg-muted text-muted-foreground"
                        }`}
                      >
                        {message.insightCategory}
                      </span>
                    )}
                  </div>
                </div>
              );
            }

            return (
              <article
                key={index}
                className={`animate-fade-in-up transition-colors duration-700 ${
                  highlightedIndex === index ? "ring-2 ring-primary/30 rounded-2xl bg-primary/5 px-3 py-1" : ""
                }`}
                data-testid={`message-talk-${index}`}
              >
                {message.role === "user" ? (
                  <div className="ml-8 space-y-1 rounded-2xl bg-primary/10 px-4 py-3">
                    <p className="text-[11px] font-medium text-muted-foreground">You</p>
                    <p className="whitespace-pre-wrap break-words font-body text-sm leading-relaxed text-foreground">{message.content}</p>
                    <MessageActions
                      messageIndex={index}
                      messageContent={message.content}
                      isUserMessage={true}
                      isLoggedIn={isLoggedIn}
                    />
                  </div>
                ) : (
                  <div className="space-y-2 py-2.5">
                    <p className="text-[11px] font-semibold text-primary">DW</p>
                    <div className="dw-chat-response prose prose-sm dark:prose-invert min-w-0 max-w-none break-words">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          h1: ({ children }) => <h1 className="text-lg font-bold mt-4 mb-2 text-foreground">{children}</h1>,
                          h2: ({ children }) => <h2 className="text-base font-semibold mt-4 mb-1.5 text-foreground border-b border-border/50 pb-1">{children}</h2>,
                          h3: ({ children }) => <h3 className="text-sm font-semibold mt-3 mb-1 text-foreground">{children}</h3>,
                          p: ({ children }) => <p className="mb-2 font-body text-sm leading-relaxed text-foreground last:mb-0">{children}</p>,
                          ul: ({ children }) => <ul className="space-y-1 my-2 ml-1">{children}</ul>,
                          ol: ({ children }) => <ol className="space-y-1 my-2 ml-4 list-decimal">{children}</ol>,
                          li: ({ children }) => <li className="flex items-start gap-2 text-sm leading-relaxed text-foreground"><span className="mt-1.5 shrink-0 text-primary">•</span><span>{children}</span></li>,
                          strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
                          em: ({ children }) => <em className="italic text-foreground/80">{children}</em>,
                          hr: () => <hr className="my-4 border-border/40" />,
                          blockquote: ({ children }) => <blockquote className="border-l-2 border-primary/40 pl-3 my-2 italic text-muted-foreground">{children}</blockquote>,
                        }}
                      >
                        {message.content}
                      </ReactMarkdown>
                    </div>
                    {!message.isError && messages[index-1]?.role==="user" && <InlineAction key={sessionIdRef.current} reference={sessionIdRef.current+"."+index} question={messages[index-1].content}/>}
                    {message.applicationSupport?.listen && <LocalReading text={message.content} />}
                    {/* Save Plan button — appears on substantial DW responses */}
                    {message.content.length > 350 && (
                      <div className="pt-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className={`h-7 text-xs gap-1.5 ${savedPlanIds.has(index) ? "text-primary" : "text-muted-foreground"}`}
                          onClick={() => handleSavePlan(index, message.content)}
                          disabled={savedPlanIds.has(index)}
                          data-testid={`button-save-plan-${index}`}
                        >
                          {savedPlanIds.has(index) ? (
                            <><Check className="h-3 w-3" />Saved</>
                          ) : (
                            <><BookmarkPlus className="h-3 w-3" />Save this plan</>
                          )}
                        </Button>
                      </div>
                    )}
                    {message.personSuggestion && (
                      <PersonSuggestionCard
                        suggestion={message.personSuggestion}
                        onLog={() => navigate(`/relationships?personId=${encodeURIComponent(message.personSuggestion!.personId)}&log=1`)}
                        onOpen={() => navigate(`/relationships?personId=${encodeURIComponent(message.personSuggestion!.personId)}`)}
                      />
                    )}
                    {message.suggestion?.kind === "trigger_protocol" && (
                      <div className="pt-1">
                        {message.suggestion.reason && (
                          <p className="text-xs text-muted-foreground mb-1.5 italic">
                            {message.suggestion.reason}
                          </p>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs gap-1.5 border-primary/30 text-primary hover:bg-primary/5"
                          onClick={() => {
                            setTriggerSheetSeed({
                              feeling: message.triggeredByUserMessage ?? "",
                              assumption: message.triggeredByUserMessage ?? "",
                            });
                            setTriggerSheetOpen(true);
                          }}
                          data-testid={`button-start-trigger-reset-${index}`}
                        >
                          <Heart className="h-3.5 w-3.5" />
                          Start trigger reset
                        </Button>
                      </div>
                    )}
                    {message.isError && index === messages.length - 1 && lastFailedMessage ? (
                      <div className="pt-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="min-h-11 text-xs gap-1.5 text-muted-foreground hover:text-primary"
                          onClick={() => {
                            if (sendInFlight.current) return;
                            sendInFlight.current = true;
                            setLastFailedMessage(null);
                            setMessages((prev) => prev.slice(0, -1));
                            setIsTyping(true);
                            sendChat(lastFailedMessage, messages.slice(0, -2));
                          }}
                          data-testid="button-retry-message"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Tap to retry
                        </Button>
                      </div>
                    ) : null}
                    {!isNewConversation && <div className="flex flex-wrap items-center gap-2 border-t border-border/50 pt-2">
                      <MessageActions
                        messageIndex={index}
                        messageContent={message.content}
                        isUserMessage={false}
                        isLoggedIn={isLoggedIn}
                      />
                      {index > 0 && (
                        <ChatFeedbackBar
                          messageId={`talk-${index}`}
                          onFeedback={handleFeedback}
                        />
                      )}
                    </div>}
                  </div>
                )}
              </article>
            );
          })}
          {isTyping && (
            <article className="animate-fade-in-up">
              <div className="flex items-center gap-3 py-3">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                <span role="status" className="font-body text-sm text-muted-foreground">DW is responding…</span>
              </div>
            </article>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="chat-input-area shrink-0">
        <div className="mx-auto max-w-2xl px-3 pb-3 pt-2 sm:px-4">
          {showLatest && <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={scrollToLatest}>Jump to latest reply</Button>}
          <div className="mb-1 flex items-start justify-between gap-2 px-1">
            <details className="min-w-0 flex-1" data-testid="dw-conversation-tools">
              <summary className="min-h-9 cursor-pointer py-2 text-xs font-medium text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                Conversation tools
              </summary>
              <div className="flex flex-wrap items-center gap-1 pb-2">
                {calendarEventId ? isNewConversation && activity ? null : contextPlan
                  ? <TogetherButton label="Do this with DW" plan={contextPlan} />
                  : contextGuideStatus && <p role="status" className="text-xs text-muted-foreground">{contextGuideStatus}</p>
                  : <TogetherButton label="Do it with DW" />}
                <Button type="button" size="sm" variant="ghost" className="min-h-11 gap-1.5" onClick={() => setBodyScanOpen(true)} data-testid="button-chat-body-scan">
                  <ScanLine className="h-4 w-4" aria-hidden="true" /> Body Scan
                </Button>
                <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={() => journey.open("/life-system-import")}>Import a file</Button>
                {localOnly === false && <Button type="button" size="sm" variant="ghost" className="min-h-11 gap-1.5" aria-pressed={voiceModeActive}
                  onClick={() => {
                    const next = !voiceModeActive;
                    setVoiceModeActive(next);
                    try { localStorage.setItem(talkDeviceKey("spoken-replies", ownerId), next ? "on" : "off"); } catch {}
                    if (!next) stopSpeaking();
                  }} data-testid="button-voice-mode-toggle">
                  {voiceModeActive ? <Volume2 className="h-4 w-4" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
                  Spoken replies
                </Button>}
                {!showWelcome && (
                  <Button type="button" size="sm" variant="ghost" className="min-h-11 gap-1.5" onClick={() => setVoiceConvOpen(true)} data-testid="button-open-voice-conversation">
                    <Headphones className="h-4 w-4" aria-hidden="true" /> Speak with DW
                  </Button>
                )}
                {dailyCheckinEnabled && (
                  <Button type="button" size="sm" variant="ghost" className="min-h-11 gap-1.5" onClick={() => setCheckinModalOpen(true)}>
                    <ClipboardCheck className="h-4 w-4" aria-hidden="true" /> Check in
                  </Button>
                )}
                {isLoggedIn && messages.filter((message) => message.role !== "insight").length >= 4 && (
                  <Button type="button" size="sm" variant="ghost" className="min-h-11 gap-1.5" onClick={handleSaveAsThread} data-testid="button-save-as-thread">
                    <BookmarkPlus className="h-4 w-4" aria-hidden="true" /> Save thread
                  </Button>
                )}
                {chatModeReason && (
                  <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={() => setChatModeReasonOpen((open) => !open)} aria-expanded={chatModeReasonOpen} data-testid="button-chat-mode-label">
                    DW · {roleLabel}
                  </Button>
                )}
              </div>
              {localOnly && <div className="pb-2">
                <label className="flex min-h-11 items-center gap-2 text-xs">
                  <input type="checkbox" checked={usePreferences} onChange={event => setUsePreferences(event.target.checked)}
                    aria-describedby="local-learning-scope" />
                  Use learning preferences in this conversation
                </label>
                <p id="local-learning-scope" className="text-xs text-muted-foreground">Available when talking through how to apply a budget in this preview.</p>
              </div>}
              {chatModeReasonOpen && chatModeReason && <p className="pb-2 text-xs text-muted-foreground" data-testid="text-chat-mode-reason">{chatModeReason}</p>}
            </details>
            {!showWelcome && (
              <Button type="button" size="sm" variant="ghost" className="min-h-11 text-xs text-primary" onClick={event => showSupportChoices(event.currentTarget)}>Choose support</Button>
            )}
          </div>
          {showCheckinBanner && showWelcome && !input && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-primary/5 px-2 text-xs text-muted-foreground">
              <button type="button" className="min-h-10 text-primary" onClick={() => setCheckinModalOpen(true)}>Quick check-in</button>
              <button type="button" className="flex min-h-10 min-w-10 items-center justify-center" onClick={() => setCheckinBannerDismissed(true)} aria-label="Dismiss check-in prompt"><X className="h-4 w-4" aria-hidden="true" /></button>
            </div>
          )}
          {(isSpeaking || isListening) && <p role="status" className="mb-1 px-1 text-xs text-muted-foreground">{isSpeaking ? "DW is speaking" : "Recording your message"}</p>}
          {conversationStatus.data?.conversationLocalOnly === true && <p className="mb-1 px-1 text-xs text-muted-foreground" data-testid="dw-local-conversation-status">Local replies only · Live AI unavailable.</p>}
          {volatile && (input || recoverable.length > 0) && <p role="status" className="mb-1 px-1 text-xs text-muted-foreground">Device storage is unavailable. Your drafts stay available until you reload.</p>}
          {!!recoverable.length && (
            <div className="mb-1 px-1">
              <Button type="button" size="sm" variant="ghost" className="min-h-9 text-xs text-primary" data-testid="restore-unsent-draft"
                onClick={() => { restoreDraft(recoverable[0].id); inputRef.current?.focus(); }}>
                Restore previous draft
              </Button>
              {recoverable.length > 1 && (
                <details className="text-sm">
                  <summary className="cursor-pointer px-2 py-2 text-xs text-muted-foreground">Other unsent drafts</summary>
                  <ul className="space-y-1 px-2">
                    {recoverable.slice(1).map(draft => <li key={draft.id}>
                      <button type="button" className="min-h-10 text-left text-sm text-primary"
                        onClick={() => { restoreDraft(draft.id); inputRef.current?.focus(); }}>
                        {draft.text.trim().slice(0, 90)}{draft.text.trim().length > 90 ? "…" : ""}
                      </button>
                    </li>)}
                  </ul>
                </details>
              )}
            </div>
          )}
          <div className="flex min-w-0 items-end gap-1.5 rounded-[1.35rem] border border-border bg-card/80 p-1.5 focus-within:border-primary/45">
            <button aria-label="Add a photo or file" className="h-11 w-11 shrink-0 grid place-items-center" onClick={()=>setAttachment(true)}><Plus/></button>
            <Textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask DW…"
              aria-label="Message DW"
              className="min-h-11 max-h-36 min-w-0 flex-1 resize-none rounded-xl border-0 bg-transparent font-body text-base shadow-none focus-visible:ring-1 focus-visible:ring-primary"
              rows={1}
              data-testid="input-talk-message"
            />
            {localOnly===false && !voiceConvOpen && <VoiceModeButton
              key={ownerId??"guest"}
              onTranscript={(text) => { stopSpeaking(); setInput((input+" "+text).trim()); requestAnimationFrame(()=>inputRef.current?.focus()); }}
              onError={(error) => toast({ title: "Voice input", description: error, variant: "destructive" })}
              onStateChange={(state) => setIsListening(state === "recording")}
              disabled={isTyping}
              size="icon"
              className="h-11 w-11 shrink-0 rounded-full"
            />}
            <Button
              type="button"
              onClick={handleSend}
              disabled={!input.trim() || isTyping}
              size="icon"
              className="h-11 w-11 shrink-0 rounded-full"
              data-testid="button-send-talk"
              aria-label={isTyping ? "Waiting for response" : "Send message"}
            >
              {isTyping ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Send className="h-5 w-5" aria-hidden="true" />}
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={supportOpen} onOpenChange={setSupportOpen}>
        <DialogContent className="w-[calc(100%-2rem)] rounded-2xl" onCloseAutoFocus={event => {
          event.preventDefault();
          if (supportFocus.current === "together") return;
          const target = supportFocus.current === "composer" ? inputRef.current : supportTrigger.current;
          target?.focus();
        }}>
          <DialogHeader>
            <DialogTitle>How would you like DW to help?</DialogTitle>
            <DialogDescription>Choose a way to start. You can edit your message before you send it.</DialogDescription>
          </DialogHeader>
          <SupportResetOffer key={ownerId ?? "guest"} ownerId={ownerId}
            allowed={learning.ready && learning.preferences.resetOffers && (!ownerId || (support.verified && !support.quiet))} />
          <ul aria-label="Support choices" className="divide-y divide-border/65">
            {supportModes.map((mode) => (
              <li key={mode}><button type="button" className="min-h-11 w-full rounded-lg px-2 text-left text-sm transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary" onClick={() => draftSupportRequest(mode)}>{supportModeLabels[mode]}</button></li>
            ))}
          </ul>
          <LearningPreferenceFields allowResetOffers />
        </DialogContent>
      </Dialog>

      <CrisisSupportDialog
        open={crisisDialogOpen}
        onClose={() => {
          setCrisisDialogOpen(false);
          setPendingCrisisMessage("");
        }}
        onResume={handleCrisisResume}
        userMessage={pendingCrisisMessage}
      />

      {/* Life System paste detection dialog */}
      <Dialog open={lifeSystemDialogOpen} onOpenChange={setLifeSystemDialogOpen}>
        <DialogContent className="w-[calc(100%-2rem)] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              That looks like a life system
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground leading-relaxed">
            DW can build this out automatically — creating your goals, workouts, meals, routines, calendar events, and grocery list all at once. Or you can just keep chatting.
          </p>
          <div className="flex flex-col gap-2 pt-1">
            <Button
              data-testid="button-ls-builder"
              className="w-full"
              onClick={() => {
                setLifeSystemDialogOpen(false);
                // Store the text in sessionStorage so the import page can pre-fill it
                try { sessionStorage.setItem("dw_ls_prepaste", pendingLifeSystemText); } catch {}
                navigate("/life-system-import");
              }}
            >
              <Sparkles className="h-4 w-4 mr-2" />
              Build my life system
            </Button>
            <Button
              variant="ghost"
              data-testid="button-ls-chat-anyway"
              onClick={() => {
                if (sendInFlight.current) return;
                sendInFlight.current = true;
                setLifeSystemDialogOpen(false);
                setMessages((prev) => [...prev, { role: "user", content: pendingLifeSystemText }]);
                setInput(draft => draft.trim() === pendingLifeSystemText ? "" : draft);
                setIsTyping(true);
                sendChat(pendingLifeSystemText);
                setPendingLifeSystemText("");
              }}
            >
              Just chat with DW about it
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Daily check-in modal */}
      {dailyCheckinEnabled && (
        <CheckinModal
          open={checkinModalOpen}
          onClose={() => setCheckinModalOpen(false)}
          onSubmit={async (moodScore, constraintType, constraintNote) => {
            await submitCheckin({ date: today, moodScore, constraintType, constraintNote });
            setCheckinModalOpen(false);
          }}
          isSubmitting={checkinSubmitting}
          submissionFailed={checkinFailed}
        />
      )}

      {/* Full-screen voice conversation mode */}
      {voiceConvOpen && (
        <DWVoiceConversation
          key={ownerId??"guest"}
          ownerId={ownerId}
          live={localOnly===undefined?undefined:!localOnly}
          messages={messages}
          userContextSummary={(() => {
            const name = (user?.firstName || user?.username || "").trim();
            const recentMoods = messages
              .filter((m) => m.role === "user")
              .slice(-3)
              .map((m) => m.content.slice(0, 120))
              .join(" | ");
            const parts = [
              name ? `Name: ${name}.` : "",
              recentMoods ? `Recent things they've said: ${recentMoods}` : "",
            ].filter(Boolean);
            return parts.join("\n");
          })()}
          onSend={(text) => appendVoiceTranscript("user", text)}
          onAssistantTranscript={(text) => appendVoiceTranscript("assistant", text)}
          onClose={() => {
            setVoiceConvOpen(false);
            if(entry.has("voice")){
              entry.delete("voice");
              journey.replace("/talk"+(entry.size?"?"+entry.toString():""));
            }
            requestAnimationFrame(()=>inputRef.current?.focus());
            stopSpeaking();
            setTimeout(() => {
              messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
            }, 150);
          }}
        />
      )}

      {bodyScanOpen && (
        <BodyScanDialog ownerId={user?.id}
          open
          onClose={() => setBodyScanOpen(false)}
          onComplete={() => {
            setBodyScanOpen(false);
            toast({ title: "Body profile saved on this device" });
          }}
        />
      )}

      <TriggerProtocolSheet
        open={triggerSheetOpen}
        onOpenChange={setTriggerSheetOpen}
        initialFeeling={triggerSheetSeed.feeling}
        initialAssumption={triggerSheetSeed.assumption}
      />

      {/* Save as Learning Thread dialog */}
      <Dialog open={saveThreadOpen} onOpenChange={setSaveThreadOpen}>
        <DialogContent className="w-[calc(100%-2rem)] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookmarkPlus className="h-4 w-4 text-primary" />
              Save as Learning Thread
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This conversation will be saved to Guidance → Conversations so you can revisit it any time.
          </p>
          <div className="space-y-3 pt-1">
            <Input
              value={threadTitleDraft}
              onChange={(e) => setThreadTitleDraft(e.target.value)}
              placeholder="Give this thread a title…"
              className="text-sm"
              onKeyDown={(e) => {
                if (e.key === "Enter" && threadTitleDraft.trim()) {
                  saveThreadMutation.mutate(threadTitleDraft);
                }
              }}
            />
            <label className="block space-y-1 text-sm">
              <span>Connect to your life system (optional)</span>
              <select value={threadLinkKey} onChange={e => setThreadLinkKey(e.target.value)}
                className="w-full rounded-md border bg-background p-2 text-sm"
                disabled={linkTargets.isPending || linkTargets.isError}>
                <option value="">Save without a link</option>
                {linkTargets.data?.targets.map(item => (
                  <option key={`${item.type}:${item.id}`} value={`${item.type}:${item.id}`}>
                    {item.title} ({item.type.replace(/-/g, " ")})
                  </option>
                ))}
              </select>
              {linkTargets.isError && <span className="text-xs text-muted-foreground">Links unavailable; you can still save the conversation.</span>}
            </label>
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" size="sm" onClick={() => setSaveThreadOpen(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={!threadTitleDraft.trim() || saveThreadMutation.isPending}
                onClick={() => saveThreadMutation.mutate(threadTitleDraft)}
              >
                {saveThreadMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save thread"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── CheckinModal ──────────────────────────────────────────────────────────────

interface CheckinModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (moodScore: number, constraintType: string, constraintNote?: string) => Promise<void>;
  isSubmitting: boolean;
  submissionFailed: boolean;
}

function CheckinModal({ open, onClose, onSubmit, isSubmitting, submissionFailed }: CheckinModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [moodScore, setMoodScore] = useState<number | null>(null);
  const [constraintType, setConstraintType] = useState("");
  const [constraintNote, setConstraintNote] = useState("");

  function reset() {
    setStep(1);
    setMoodScore(null);
    setConstraintType("");
    setConstraintNote("");
  }

  function handleClose() {
    reset();
    onClose();
  }

  async function handleSubmit() {
    if (!moodScore || !constraintType) return;
    try {
      await onSubmit(moodScore, constraintType, constraintType === "Other" ? constraintNote || undefined : undefined);
      reset();
    } catch {
      // Keep the form open so the user can retry the same check-in.
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <ClipboardCheck className="h-4 w-4 text-green-500" />
            Daily Check-in
          </DialogTitle>
        </DialogHeader>
        {submissionFailed && <p role="alert" className="text-sm text-destructive">Check-in could not be saved. Try again.</p>}

        <div className="space-y-4 py-2">
          {step === 1 ? (
            <>
              <p className="text-sm text-muted-foreground">How's your energy today? (1 = very low, 5 = great)</p>
              <div className="flex gap-2 justify-center">
                {DAILY_CHECKIN_MOOD_OPTIONS.map(({ score, label }) => (
                  <button
                    key={score}
                    type="button"
                    onClick={() => { setMoodScore(score); setStep(2); }}
                    className={`w-10 h-10 rounded-full text-sm font-medium border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      moodScore === score ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/50 hover:bg-primary/5"
                    }`}
                    aria-label={label}
                  >
                    {score}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Energy:</span>
                <span className="text-sm font-semibold">{moodScore}/5</span>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs text-primary hover:underline focus:outline-none"
                >
                  change
                </button>
              </div>
              <p className="text-sm text-muted-foreground">Biggest constraint today?</p>
              <div className="flex flex-wrap gap-1.5">
                {DAILY_CHECKIN_CONSTRAINT_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setConstraintType(opt)}
                    className={`px-2.5 py-1 text-xs rounded-lg border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      constraintType === opt
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border/60 hover:border-primary/50 hover:bg-primary/5"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {constraintType === "Other" && (
                <input
                  type="text"
                  value={constraintNote}
                  onChange={(e) => setConstraintNote(e.target.value)}
                  placeholder="Briefly describe…"
                  maxLength={200}
                  className="w-full text-sm rounded-lg border border-border/60 bg-background px-3 py-2 outline-none focus:ring-2 focus:ring-primary/50"
                />
              )}
              <div className="flex gap-2 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClose}
                  disabled={isSubmitting}
                >
                  Skip
                </Button>
                <Button
                  size="sm"
                  disabled={!constraintType || isSubmitting}
                  onClick={handleSubmit}
                  className="flex-1"
                >
                  {isSubmitting ? "Saving…" : "Save check-in"}
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
