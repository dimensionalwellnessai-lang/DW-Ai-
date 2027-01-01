import { useAuth } from "@/hooks/use-auth";
import { ownerStorageKey } from "@/lib/onboarding";
import { CommandCenterOrbit } from "@/components/home/command-center-orbit";
import { AdaptiveHomeRail } from "./components/AdaptiveHomeRail";
import { CosmicHomeShortcut } from "./components/CosmicHomeShortcut";
import { HomeConversationComposer } from "./components/HomeConversationComposer";
import { homeDaypart, useHomeClock } from "./home-daypart";
import { useSupportExperience } from "@/hooks/use-support-experience";
import { LifeShortcuts } from "./components/LifeShortcuts";
import { HomeSearch } from "./components/HomeSearch";
import { useState, useRef, useEffect, useCallback, useMemo, type ReactNode } from "react";
import { usePageMeta } from "@/hooks/use-page-meta";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Input } from "@/components/ui/input";
import { JourneyLink, useJourneyNavigation, useJourneyScroll } from "@/lib/journey-navigation";
import { HamburgerMenu } from "@/components/hamburger-menu";
import { ProactiveCard } from "@/components/proactive-card";
import type { ProactiveCardProps } from "@/components/proactive-card";
import { DWReadingCard } from "@/components/dw-reading-card";
import { InsightSnapshotCard } from "./components/InsightSnapshotCard";
import { useHomeSummary } from "./useHomeSummary";
import { isE2ETestMode } from "@/lib/e2e-mode";
import { isFeatureEnabled } from "@/config/featureFlags";
import { DwNoticed } from "@/components/dw-noticed";
import { ExploreCard } from "./components/ExploreCard";
import { EntertainmentCard } from "./components/EntertainmentCard";
import { CreatorsCard } from "./components/CreatorsCard";
import { CompanionshipCard } from "./components/CompanionshipCard";
import {
  Brain,
  Check,
  ChevronRight,
  Compass,
  Import,
  LifeBuoy,
  Menu,
  MessageCircle,
  Moon,
  Pencil,
  RefreshCw,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { TriggerProtocolSheet } from "@/components/triggers/trigger-protocol-sheet";
import type { TriggerEventListResponse } from "@/lib/triggers";
import { JournalPromptSheet } from "@/components/mood/journal-prompt-sheet";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { DashboardCommandBlocks } from "./components/DashboardCommandBlocks";
import { OperatingCycleCard } from "./components/OperatingCycleCard";
import { buildDashboardAdaptiveState } from "./dashboard-adaptation";
import { homeChatIntentHref } from "./home-chat-intent";
import { EVENTS, trackEvent } from "@/lib/analytics";
import type { OnboardingIntent, OnboardingReasonId, PriorityAssignment } from "@shared/onboardingPrioritization";
import { discoveryResearchPath } from "@shared/home-discovery";

const LS_VOICE_ONBOARDING_COMPLETED = "dw_voice_onboarding_completed";
const LS_VOICE_ONBOARDING_SKIPPED = "dw_voice_onboarding_skipped";

function isConversationalOnboardingDone(owner?: string): boolean {
  try {
    return localStorage.getItem(ownerStorageKey(LS_VOICE_ONBOARDING_COMPLETED,owner)) === "true";
  } catch {
    return false;
  }
}

function isConversationalOnboardingSkipped(owner?: string): boolean {
  try {
    return localStorage.getItem(ownerStorageKey(LS_VOICE_ONBOARDING_SKIPPED,owner)) === "true";
  } catch {
    return false;
  }
}

const LS_FINISH_SETUP_DISMISSED_PREFIX = "dw_finish_setup_dismissed_";
const LS_LIFE_REFRESH_DISMISSED_AT = "dw_life_refresh_dismissed_at";
const STALE_PROFILE_DAYS = 60;
const LIFE_REFRESH_SNOOZE_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

function todayDateKey(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function isFinishSetupDismissedToday(owner?: string): boolean {
  try {
    return localStorage.getItem(ownerStorageKey(LS_FINISH_SETUP_DISMISSED_PREFIX + todayDateKey(),owner)) === "1";
  } catch {
    return false;
  }
}

function isLifeRefreshSnoozed(owner?: string): boolean {
  try {
    const raw = localStorage.getItem(ownerStorageKey(LS_LIFE_REFRESH_DISMISSED_AT,owner));
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts)) return false;
    return Date.now() - ts < LIFE_REFRESH_SNOOZE_DAYS * DAY_MS;
  } catch {
    return false;
  }
}

const FEELING_CHIPS = {
  Calm: { energyLevel: 7, moodLevel: 8, clarityLevel: 8, notes: "feeling calm" },
  Off: { energyLevel: 5, moodLevel: 5, clarityLevel: 5, notes: "feeling off" },
  Stressed: { energyLevel: 4, moodLevel: 3, clarityLevel: 4, notes: "feeling stressed" },
} as const;

const AFFIRMATIONS = {
  morning: {
    low: ["Start slow — you still get to show up.", "Gentle mornings count too.", "You don't have to rush into this day.", "Even a quiet start is a start."],
    mid: ["Today is already in motion.", "You woke up — that's the first win.", "This morning is yours to shape.", "Step by step, the day opens."],
    high: ["Morning energy is yours — use it well.", "Today has good things in it.", "You're already ahead just by beginning.", "Rise and build something real."],
  },
  afternoon: {
    low: ["The afternoon doesn't need your best — just your presence.", "One thing at a time is enough.", "You've made it this far today.", "Pace yourself. There's still time."],
    mid: ["Progress isn't always visible, but it's happening.", "Stay with it — you're doing more than you know.", "Midday is a good place to reset.", "Keep going. Steady is enough."],
    high: ["You're in the middle of something good.", "The afternoon is yours to finish strong.", "You've got momentum — ride it.", "Trust what you've built so far today."],
  },
  evening: {
    low: ["You made it through. That's real.", "Let the day be enough.", "Rest is your next right move.", "Evening is permission to soften."],
    mid: ["Whatever today held, you were in it.", "Wind down gently — you earned it.", "Reflect, release, rest.", "Evenings are for coming back to yourself."],
    high: ["What a day you've built.", "Finish strong, then let go.", "Celebrate what moved forward today.", "Tonight is yours — you've earned it."],
  },
  night: {
    low: ["Tomorrow starts fresh.", "Sleep is the kindest thing you can give yourself.", "Rest now. Tomorrow is a new canvas.", "You did enough. Let it be."],
    mid: ["The night is good for letting go.", "Tomorrow's version of you will be grateful for the rest.", "Peace is productive.", "You are allowed to stop."],
    high: ["End the night as well as you started it.", "Rest well — tomorrow needs you.", "A good night's sleep is part of the plan.", "Close today knowing you showed up."],
  },
};

function getDynamicAffirmation(energyLevel: number | null, moodLevel: number | null): string {
  const hour = new Date().getHours();
  const minuteSlot = Math.floor(new Date().getMinutes() / 15);

  const timeKey: keyof typeof AFFIRMATIONS =
    hour >= 5 && hour < 12 ? "morning" :
    hour >= 12 && hour < 18 ? "afternoon" :
    hour >= 18 && hour < 22 ? "evening" : "night";

  const combined = energyLevel ?? moodLevel ?? null;
  const moodKey: "low" | "mid" | "high" =
    combined === null ? "mid" :
    combined <= 4 ? "low" :
    combined >= 7 ? "high" : "mid";

  const pool = AFFIRMATIONS[timeKey][moodKey];
  const idx = (Math.floor(Date.now() / 3600000) + minuteSlot) % pool.length;
  return pool[idx];
}

const greetings = { morning: "Good morning", midday: "Good afternoon", evening: "Good evening", night: "Good night" };

function truncateDirection(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  return trimmed.length > 120 ? `${trimmed.slice(0, 117)}…` : trimmed;
}

const openedHomeSections = new Map<string, Set<string>>();

function HomeDetails({ owner, testId, mode, label, children }: {
  owner?: string;
  testId: string;
  mode?: string;
  label: string;
  children: ReactNode;
}) {
  const sectionOwner = owner ?? "guest";
  const section = mode ? `${testId}:${mode}` : testId;
  const [expanded, setExpanded] = useState(() => openedHomeSections.get(sectionOwner)?.has(section) ?? false);
  return (
    <details open={expanded} onToggle={event => {
      const isOpen = event.currentTarget.open;
      setExpanded(isOpen);
      const sections = openedHomeSections.get(sectionOwner) ?? new Set<string>();
      if (isOpen) sections.add(section);
      else sections.delete(section);
      openedHomeSections.set(sectionOwner, sections);
    }} className="lake-disclosure" data-testid={testId}>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 py-3 text-sm font-medium">
        {label}
        <ChevronRight className="lake-disclosure-chevron size-4 shrink-0" aria-hidden="true" />
      </summary>
      <div className="space-y-4 pb-4">{children}</div>
    </details>
  );
}

export default function HomeCommandCenter() {
  const { user } = useAuth();
  const now = useHomeClock();
  const daypart = homeDaypart(now);
  const done = !!user?.onboardingCompleted || isConversationalOnboardingDone(user?.id);
  const skipped = isConversationalOnboardingSkipped(user?.id);
  usePageMeta("Home", "Your command center with adaptive guidance from DW.");
  const summary = useHomeSummary();
  const homeSupport = useSupportExperience(user?.id);
  const suppressPrompts = !!user && (!homeSupport.verified || homeSupport.quiet);
  const { open: navigate } = useJourneyNavigation();
  const homeScroll = useRef<HTMLDivElement>(null);
  useJourneyScroll(`home:${user?.id ?? "guest"}`, homeScroll, !user || !homeSupport.isPending);
  const checkedInWithLowCapacity = (summary.energyLevel ?? 10) <= 4 || (summary.moodLevel ?? 10) <= 4;
  const holdDiscovery = suppressPrompts || checkedInWithLowCapacity;
  const [menuOpen, setMenuOpen] = useState(false);
  const [dismissedCards, setDismissedCards] = useState<Set<string>>(new Set());
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [triggerOpen, setTriggerOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [journalMoodLogId, setJournalMoodLogId] = useState<string | null>(null);
  const { toast } = useToast();
  const lastRankingSignatureRef = useRef<string>("");

  const refreshQueryKeys = [
    "/api/trigger-events",
    "/api/onboarding/next-prompt",
    "/api/onboarding/profile",
    "/api/profile/lifestyle-preferences",
    "/api/schedule",
    "/api/calendar",
    "/api/today",
    "/api/operating-cycle",
    "/api/operating-cycle/proactive",
    "/api/dw/followups",
    "/api/dw/latestJournal",
    "/api/mood/today",
    "/api/routines",
  ] as const;

  const invalidateHomeQueries = useCallback(() => {
    for (const key of refreshQueryKeys) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  }, []);

  useEffect(() => {
    invalidateHomeQueries();
    const handleFocus = () => invalidateHomeQueries();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        invalidateHomeQueries();
      }
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [invalidateHomeQueries]);

  const triggersQ = useQuery<TriggerEventListResponse>({
    queryKey: ["/api/trigger-events", user?.id],
    queryFn: async () => (await apiRequest("GET", "/api/trigger-events")).json(),
    enabled: Boolean(user),
  });
  const weekStats = triggersQ.data?.week;

  const showOnboardingCard = !done && !skipped && !isE2ETestMode();

  const [finishSetupDismissed, setFinishSetupDismissed] = useState(() => isFinishSetupDismissedToday(user?.id));
  const [lifeRefreshDismissed, setLifeRefreshDismissed] = useState(() => isLifeRefreshSnoozed(user?.id));

  const onboardingProfileQ = useQuery<{
    profile: {
      completedAt?: string | null;
      generatedDirection?: string | null;
      profileContext?: {
        intents?: OnboardingIntent[];
        selectedReasons?: OnboardingReasonId[];
      } | null;
      prioritySnapshot?: {
        assignments?: PriorityAssignment[];
      } | null;
    } | null;
  }>({
    queryKey: ["/api/onboarding/profile"],
    enabled: Boolean(user) && !isE2ETestMode(),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const lifestylePreferencesQ = useQuery<Record<string, string>>({
    queryKey: ["/api/profile/lifestyle-preferences"],
    enabled: Boolean(user) && !isE2ETestMode(),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const onboardingProfile = onboardingProfileQ.data?.profile ?? null;
  const generatedDirectionLine = truncateDirection(onboardingProfile?.generatedDirection);
  const identityVisionLine = truncateDirection(lifestylePreferencesQ.data?.identityVision);
  const directionLine = generatedDirectionLine ?? identityVisionLine;
  const dashboardState = useMemo(
    () =>
      buildDashboardAdaptiveState(summary, {
        directionLine,
        intents: onboardingProfile?.profileContext?.intents ?? [],
        selectedReasons: onboardingProfile?.profileContext?.selectedReasons ?? [],
        priorityAssignments: onboardingProfile?.prioritySnapshot?.assignments ?? [],
      }),
    [
      summary,
      directionLine,
      onboardingProfile?.profileContext?.intents,
      onboardingProfile?.profileContext?.selectedReasons,
      onboardingProfile?.prioritySnapshot?.assignments,
    ],
  );
  const dashboardInputsLoading =
    summary.isLoading ||
    onboardingProfileQ.isLoading ||
    lifestylePreferencesQ.isLoading ||
    summary.momentumData?.isLoading === true;

  const showFinishSetupCard =
    !isE2ETestMode() &&
    skipped &&
    !done &&
    !finishSetupDismissed;

  const profileIsStale = (() => {
    const completedAt = onboardingProfile?.completedAt;
    if (!completedAt) return false;
    const ts = new Date(completedAt).getTime();
    if (!Number.isFinite(ts)) return false;
    return Date.now() - ts > STALE_PROFILE_DAYS * DAY_MS;
  })();
  const showLifeRefreshCard =
    !isE2ETestMode() && !showFinishSetupCard && profileIsStale && !lifeRefreshDismissed;

  const handleDismissFinishSetup = () => {
    try {
      localStorage.setItem(ownerStorageKey(LS_FINISH_SETUP_DISMISSED_PREFIX + todayDateKey(),user?.id), "1");
    } catch {
      // Ignore storage errors
    }
    setFinishSetupDismissed(true);
  };

  const handleDismissLifeRefresh = () => {
    try {
      localStorage.setItem(ownerStorageKey(LS_LIFE_REFRESH_DISMISSED_AT,user?.id), String(Date.now()));
    } catch {
      // Ignore storage errors
    }
    setLifeRefreshDismissed(true);
  };

  interface ProgressivePrompt { id: string; prompt: string; context: string; }
  const [dismissedPromptId, setDismissedPromptId] = useState<string | null>(null);
  const progressivePromptQ = useQuery<{ prompt: ProgressivePrompt | null }>({
    queryKey: ["/api/onboarding/next-prompt"],
    enabled: Boolean(user) && done && !isE2ETestMode(),
    staleTime: 5 * 60 * 1000,
  });
  const fetchedPrompt = progressivePromptQ.data?.prompt ?? null;
  const nextPrompt = fetchedPrompt && dismissedPromptId === fetchedPrompt.id ? null : fetchedPrompt;

  const dismissProgressivePromptMutation = useMutation({
    mutationFn: (promptId: string) =>
      apiRequest("POST", "/api/onboarding/dismiss-prompt", { promptId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/onboarding/next-prompt"] });
    },
  });

  const handleDismissProgressivePrompt = (promptId: string) => {
    setDismissedPromptId(promptId);
    dismissProgressivePromptMutation.mutate(promptId);
  };

  const moodChipMutation = useMutation({
    mutationFn: async (label: keyof typeof FEELING_CHIPS) => {
      const res = await apiRequest("POST", "/api/mood", FEELING_CHIPS[label]);
      const log = (await res.json()) as { id: string; moodLevel: number };
      return { label, log };
    },
    onSuccess: ({ label, log }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/mood"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mood/today"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mood/timeline"] });
      toast({
        title: `Logged: ${label}`,
        description: "DW will use this to shape today's check-ins.",
      });
      if (label === "Stressed" || label === "Off") {
        setJournalMoodLogId(log.id);
        setJournalOpen(true);
      }
    },
    onError: () => {
      toast({
        title: "Couldn't save that just now",
        description: "Try again in a moment.",
        variant: "destructive",
      });
    },
  });

  const dismissCard = (type: string) => {
    setDismissedCards((prev) => new Set(Array.from(prev).concat(type)));
  };

  useEffect(() => {
    if (dashboardInputsLoading) return;
    const signature = [
      dashboardState.mode,
      dashboardState.telemetry.topLane,
      dashboardState.telemetry.cardCount,
      dashboardState.telemetry.calendarState,
      dashboardState.whatToDoNow.id,
    ].join("|");
    if (lastRankingSignatureRef.current === signature) return;
    lastRankingSignatureRef.current = signature;
    trackEvent(EVENTS.DASHBOARD_ADAPTIVE_RANKING_DECIDED, {
      adaptationMode: dashboardState.mode,
      lane: dashboardState.telemetry.topLane,
      cardCount: dashboardState.telemetry.cardCount,
      calendarState: dashboardState.telemetry.calendarState,
    });
  }, [dashboardInputsLoading, dashboardState]);

  const handleDashboardNavigate = (
    path: string,
    block: "where_i_stand" | "what_to_do_now" | "calendar" | "lane_card",
  ) => {
    if (block === "calendar") {
      trackEvent(EVENTS.DASHBOARD_CALENDAR_SUGGESTION_CLICKED, {
        suggestionType: dashboardState.calendar.type,
      });
    } else {
      trackEvent(EVENTS.DASHBOARD_BLOCK_INTERACTED, {
        block,
        action: "open",
        adaptationMode: dashboardState.mode,
      });
    }
    navigate(path);
  };

  const handleRealign = (path: string, mode: "quick_update" | "full_refresh") => {
    trackEvent(EVENTS.DASHBOARD_REALIGN_USED, {
      mode,
      adaptationMode: dashboardState.mode,
    });
    navigate(path);
  };

  const updateNameMutation = useMutation({
    mutationFn: (firstName: string) => apiRequest("PATCH", "/api/users/me", { firstName }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      setEditingName(false);
    },
  });

  const firstName = summary.userName ? summary.userName.split(" ")[0] : null;

  const startEditingName = () => {
    setNameInput(firstName ?? "");
    setEditingName(true);
    setTimeout(() => nameInputRef.current?.focus(), 50);
  };

  const saveName = () => {
    const trimmed = nameInput.trim();
    if (trimmed) updateNameMutation.mutate(trimmed);
    else setEditingName(false);
  };

  useEffect(() => {
    if (editingName) nameInputRef.current?.focus();
  }, [editingName]);

  const visibleProactiveCards = isE2ETestMode()
    ? []
    : summary.proactiveCards.filter((c) => !dismissedCards.has(c.type));

  const todayRows = [
    {
      id: "smart-import",
      label: "Smart Import",
      path: "/life-system-import",
      icon: Import,
      testId: "row-today-smart-import",
    },
    {
      id: "explore",
      label: summary.lastConversationTopic ? `Explore ${summary.lastConversationTopic}` : "Explore & Browse",
      path: "/browse",
      icon: Compass,
      testId: "row-today-explore",
    },
    {
      id: "insights",
      label: "Insights",
      path: "/insights",
      icon: Brain,
      testId: "row-today-insights",
    },
    {
      id: "progress",
      label: "My Progress",
      path: "/profile/progress",
      icon: TrendingUp,
      testId: "row-today-progress",
    },
  ] as const;

  const renderPriorityCard = (): ReactNode => {
    if (showOnboardingCard) {
      return (
        <button
          onClick={() => navigate("/voice-onboarding")}
          data-testid="card-start-first-session"
          className="w-full text-left rounded-2xl border border-primary/40 bg-gradient-to-br from-primary/8 to-primary/15 px-4 py-3.5 flex items-center gap-3 hover:border-primary/60 transition-colors"
        >
          <div className="h-9 w-9 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
            <MessageCircle className="h-4 w-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold leading-snug">Start your first session</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              A short life coaching conversation shapes your life system.
            </p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
        </button>
      );
    }

    if (showFinishSetupCard) {
      return (
        <div
          data-testid="card-finish-setup"
          className="w-full rounded-2xl border border-primary/40 bg-gradient-to-br from-primary/8 to-primary/15 px-4 py-3.5 flex flex-col gap-2"
        >
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
              <Compass className="h-4 w-4 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold leading-snug">Finish setting up your Life Blueprint</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                A short conversation with DW shapes your life system.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDismissFinishSetup}
              className="shrink-0 p-1 rounded hover:bg-muted text-muted-foreground"
              aria-label="Dismiss for today"
              data-testid="btn-dismiss-finish-setup"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex gap-2 pl-12 mt-1">
            <Button
              size="sm"
              className="h-7 text-xs px-3"
              onClick={() => navigate("/voice-onboarding?resume=1")}
              data-testid="button-finish-setup"
            >
              Finish setup
              <ChevronRight className="h-3 w-3 ml-1" />
            </Button>
          </div>
        </div>
      );
    }

    if (showLifeRefreshCard) {
      return (
        <div
          data-testid="card-life-refresh"
          className="w-full rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/5 to-primary/10 px-4 py-3.5 flex flex-col gap-2"
        >
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
              <RefreshCw className="h-4 w-4 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold leading-snug">Time for a life check-in?</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                It&apos;s been a while — keep DW in sync with what&apos;s changed.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDismissLifeRefresh}
              className="shrink-0 p-1 rounded hover:bg-muted text-muted-foreground"
              aria-label="Dismiss life check-in"
              data-testid="btn-dismiss-life-refresh"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex gap-2 pl-12 mt-1">
            <Button
              size="sm"
              className="h-7 text-xs px-3"
              onClick={() => navigate("/voice-onboarding?review=1")}
              data-testid="button-life-checkin-quick"
            >
              Quick update
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs px-3 text-muted-foreground"
              onClick={() => navigate("/voice-onboarding?refresh=1")}
              data-testid="button-life-checkin-refresh"
            >
              Full refresh
            </Button>
          </div>
        </div>
      );
    }

    if (nextPrompt) {
      return (
        <div
          data-testid="card-progressive-prompt"
          className="w-full rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/5 to-primary/10 px-4 py-3.5 flex flex-col gap-2"
        >
          <div className="flex items-start gap-2">
            <div className="h-7 w-7 rounded-full bg-primary/15 flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
            </div>
            <p className="text-sm font-medium leading-snug flex-1">{nextPrompt.prompt}</p>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed pl-9">{nextPrompt.context}</p>
          <div className="flex gap-2 pl-9 mt-1">
            <Button
              size="sm"
              className="h-7 text-xs px-3"
              onClick={() => navigate(homeChatIntentHref(user?.id, nextPrompt.prompt))}
              data-testid="btn-answer-progressive-prompt"
            >
              Answer
              <ChevronRight className="h-3 w-3 ml-1" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs px-3 text-muted-foreground"
              onClick={() => handleDismissProgressivePrompt(nextPrompt.id)}
              data-testid="btn-skip-progressive-prompt"
            >
              Not now
            </Button>
          </div>
        </div>
      );
    }

    const proactiveCard = visibleProactiveCards[0];
    if (proactiveCard) {
      return (
        <ProactiveCard
          type={proactiveCard.type as ProactiveCardProps["type"]}
          title={proactiveCard.title}
          message={proactiveCard.message}
          why={proactiveCard.why}
          actionLabel={proactiveCard.actionLabel}
          onAction={proactiveCard.actionPrompt
            ? () => navigate(homeChatIntentHref(user?.id, proactiveCard.actionPrompt!))
            : proactiveCard.actionPath ? () => navigate(proactiveCard.actionPath!) : undefined}
          onDismiss={() => dismissCard(proactiveCard.type)}
          priority={proactiveCard.priority}
        />
      );
    }

    if (weekStats && weekStats.total > 0) {
      return (
        <button
          type="button"
          onClick={() => navigate("/life-system/pillar/emotional_regulation")}
          className="w-full text-left rounded-2xl border border-border bg-card px-4 py-3.5 flex items-center gap-3 hover:border-primary/40 transition-colors"
          data-testid="card-trigger-week"
        >
          <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
            <LifeBuoy className="h-4 w-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold leading-snug" data-testid="text-trigger-week-title">
              {weekStats.total} trigger{weekStats.total === 1 ? "" : "s"} this week
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {weekStats.noProof > 0
                ? `${weekStats.noProof} had no confirmed issue.`
                : "Tap to review your patterns."}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
        </button>
      );
    }

    if (isFeatureEnabled("DW_READING_CARD")) {
      return <DWReadingCard energyLevel={summary.energyLevel} />;
    }

    return <InsightSnapshotCard summary={summary} />;
  };

  const showSetupPriority = showOnboardingCard || showFinishSetupCard;
  const priorityCard = renderPriorityCard();
  const hasMoreDiscovery = isFeatureEnabled("exploreCard") || isFeatureEnabled("entertainmentCard")
    || isFeatureEnabled("creatorsCard") || isFeatureEnabled("companionshipCard");
  return (
    <div className="lake-home flex min-h-0 flex-1 flex-col" data-testid="home-lake-scene" data-daypart={daypart}>
      <header className="lake-sky shrink-0">
        <div className="lake-home-header lake-dashboard">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="lake-header-menu"
            aria-label="Open menu"
            data-testid="btn-menu"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <JourneyLink href="/command-center" aria-label="Return to lake home" className="lake-wordmark">Home</JourneyLink>
          <div className="justify-self-end"><HomeSearch /></div>
        </div>
        <div className="lake-dashboard lake-hero-intro text-left">
        <div className="lake-day-heading min-w-0">
          {!editingName && (
            <time dateTime={todayDateKey()} className="lake-date block">
              {now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
            </time>
          )}
          {user && editingName ? (
            <div className="flex items-center gap-1.5">
              <Input
                ref={nameInputRef}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveName();
                  if (e.key === "Escape") setEditingName(false);
                }}
                aria-label="Your preferred name"
                placeholder="Your preferred name"
                className="h-10 min-w-0 text-sm text-center px-2"
                data-testid="input-preferred-name"
              />
              <button
                onClick={saveName}
                disabled={updateNameMutation.isPending}
                className="min-h-10 shrink-0 rounded px-1.5 text-green-500 hover:text-green-600 transition-colors"
                aria-label="Save name"
                data-testid="btn-save-name"
              >
                <Check className="h-4 w-4" />
              </button>
              <button
                onClick={() => setEditingName(false)}
                className="min-h-10 shrink-0 rounded px-1.5 text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Cancel"
                data-testid="btn-cancel-name"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="lake-greeting-row">
              <h1 className="lake-greeting" data-testid="text-greeting">
                <span>{greetings[daypart]}{firstName ? "," : ""}</span>
                {firstName && <span>{firstName}.</span>}
              </h1>
              {user && <button
                onClick={startEditingName}
                className="lake-edit-name"
                aria-label="Edit preferred name"
                data-testid="btn-edit-name"
              >
                <Pencil className="h-3 w-3" />
              </button>}
            </div>
          )}
        </div>
        </div>
      </header>
      <div ref={homeScroll} className="min-h-0 flex-1 overflow-y-auto" data-testid="home-scroll-region">
        <div className="lake-dashboard lake-dashboard-content space-y-4">
          <HomeConversationComposer key={user?.id ?? "guest"} owner={user?.id} />
          <AdaptiveHomeRail
            reducedCapacity={checkedInWithLowCapacity}
            setupCard={showSetupPriority ? <section data-testid="section-priority-card">{priorityCard}</section> : undefined}
            following={
              <div>
                <JourneyLink href={discoveryResearchPath} className="lake-soft-link" data-testid="home-discovery-link">
                  <Compass className="size-4" aria-hidden="true" /> Discover something <ChevronRight className="size-4" aria-hidden="true" />
                </JourneyLink>
              </div>
            }
          />
          {!user && <JourneyLink href="/login" className="inline-flex min-h-11 items-center text-sm text-primary">Sign in to save your plan and activity</JourneyLink>}
          {user && <div className="flex flex-wrap items-center justify-between gap-x-3 px-1">
            <JourneyLink href="/my-life" className="lake-soft-link">Master Life Plan <ChevronRight className="size-4" aria-hidden="true" /></JourneyLink>
            <JourneyLink href="/my-plan?view=support" className="lake-soft-link" aria-label="Support and quiet mode">
              <Moon className="size-4" aria-hidden="true" />
              {homeSupport.verified && homeSupport.quiet ? "Quiet is on" : "Quiet mode"}
            </JourneyLink>
          </div>}
          <HomeDetails owner={user?.id} testId="home-life-areas" label="Life areas">
            <CommandCenterOrbit shortcuts={<CosmicHomeShortcut ownerId={user?.id} />} />
          </HomeDetails>
          {/* Manual access stays available during quiet periods without unsolicited prompts. */}
          {user && <HomeDetails key={holdDiscovery ? "manual" : "regular"} mode={holdDiscovery ? "manual" : "regular"} owner={user.id} testId="home-daily-details" label="Review today & check in">
          {!summary.isLoading && !suppressPrompts && <p className="px-1 text-sm text-muted-foreground" data-testid="text-affirmation">
            {getDynamicAffirmation(summary.energyLevel, summary.moodLevel)}
          </p>}
          <DashboardCommandBlocks
            state={dashboardState}
            onNavigate={handleDashboardNavigate}
            onRealign={handleRealign}
          />

          <OperatingCycleCard />

          {!showSetupPriority && !suppressPrompts && <section data-testid="section-priority-card">{priorityCard}</section>}

          <section className="w-full" data-testid="section-feeling-chips">
            <p className="text-xs text-muted-foreground/70 text-center mb-2">How are you feeling right now?</p>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              {(Object.keys(FEELING_CHIPS) as Array<keyof typeof FEELING_CHIPS>).map((label) => (
                <button
                  key={label}
                  type="button"
                  disabled={moodChipMutation.isPending}
                  onClick={() => moodChipMutation.mutate(label)}
                  className="text-xs px-3 py-1 rounded-full border border-border text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors disabled:opacity-50"
                  data-testid={`chip-feeling-${label.toLowerCase()}`}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setTriggerOpen(true)}
                className="text-xs px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/30 hover:bg-primary/15 transition-colors flex items-center gap-1"
                data-testid="chip-feeling-triggered"
              >
                <LifeBuoy className="h-3 w-3" />
                I feel triggered
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card" data-testid="section-today-actions">
            <div className="px-4 pt-3 pb-2 border-b border-border/60">
              <p className="text-sm font-semibold font-display">Today</p>
            </div>
            <div className="divide-y divide-border/60">
              {todayRows.map((row) => {
                const Icon = row.icon;
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => navigate(row.path)}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/40 transition-colors"
                    data-testid={row.testId}
                  >
                    <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-sm text-foreground flex-1 truncate">{row.label}</span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Agentic Companion — proactive layer (SPEC_14) */}
          {!suppressPrompts && isFeatureEnabled("dwProactiveNotices") && <DwNoticed />}

          </HomeDetails>}
          {hasMoreDiscovery && <HomeDetails owner={user?.id} testId="home-discovery-disclosure" label="More ways to explore with DW">
            <div className="grid gap-3 sm:grid-cols-2">
              <ExploreCard /><EntertainmentCard /><CreatorsCard /><CompanionshipCard />
            </div>
          </HomeDetails>}
          {user && (
            <HomeDetails owner={user.id} testId="home-shortcuts-disclosure" label="Home shortcuts"><LifeShortcuts /></HomeDetails>
          )}
        </div>
      </div>
      <HamburgerMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
      <TriggerProtocolSheet open={triggerOpen} onOpenChange={setTriggerOpen} />
      <JournalPromptSheet
        open={journalOpen}
        onOpenChange={setJournalOpen}
        moodLogId={journalMoodLogId}
        intro="That entry was on the heavier side. Want to add a small reflection? Skip any prompt."
      />
    </div>
  );
}
