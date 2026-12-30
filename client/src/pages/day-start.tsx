import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { ChevronRight, Mic, Target, CalendarDays, Sparkles, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAssistantLaunch, getVoicePreferences } from "@/hooks/use-assistant-launch";
import { usePageMeta } from "@/hooks/use-page-meta";
import { logAssistantAction } from "@/lib/assistant-analytics";
import { useEffect } from "react";
import type { CalendarEvent, Goal } from "@shared/schema";
import { calendarDate } from "@/lib/calendar-activity";
import { calendarQueryKey } from "@/lib/calendar-records";
import { calendarEventHref } from "@/lib/calendar-view";
import { useAuth } from "@/hooks/use-auth";
import { PageHeader } from "@/components/page-header";

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function formatDate(): string {
  return new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

export default function DayStartPage() {
  usePageMeta("Start Your Day — DW");
  const [, nav] = useLocation();
  const context = useAssistantLaunch();
  const prefs = getVoicePreferences();
  const { user } = useAuth();

  const goals = useQuery<Goal[]>({ queryKey: ["/api/goals"], enabled: !!user, retry: false });
  const events = useQuery<CalendarEvent[]>({ queryKey: calendarQueryKey, enabled: !!user, retry: false });
  const activeGoals = user ? (goals.data ?? []).filter(goal => goal.isActive === true).slice(0, 3) : [];
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setHours(24, 0, 0, 0);
  const nextEvent = user ? (events.data ?? [])
    .map(event => ({ event, start: calendarDate(event.startTime) }))
    .filter((row): row is { event: CalendarEvent; start: Date } => !!row.start && row.start >= now && row.start < tomorrow)
    .sort((a, b) => a.start.getTime() - b.start.getTime())[0] : undefined;

  useEffect(() => {
    logAssistantAction({
      source: context?.source ?? "internal",
      action: "day_start",
      parameters: {},
      success: true,
    });
  }, []);

  const goToVoice = (topic?: string) => {
    const params = new URLSearchParams({ action: "voice", source: context?.source ?? "internal" });
    if (prefs.autoStartOnAssistantLaunch) params.set("autoVoice", "1");
    if (topic) params.set("topic", topic);
    params.set("from", "day-start");
    nav(`/voice?${params}`);
  };

  const goToTalk = (topic?: string) => {
    const params = new URLSearchParams();
    if (topic) params.set("topic", topic);
    nav(`/talk?${params}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background" data-testid="page-day-start">
      <PageHeader title="Start your day" backPath="/command-center" replaceBack backLabel="Back to Home" placement="flow" />
      <div className="px-5 pb-6 pt-5">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <p className="text-2xl font-bold text-foreground">{getGreeting()}</p>
          <p className="text-sm text-muted-foreground mt-0.5">{formatDate()}</p>
        </motion.div>
      </div>

      <div className="flex-1 px-5 space-y-4 pb-8">
        {/* Next up */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <h2 className="mb-2 text-sm font-medium">Next up</h2>
          {!user ? (
            <Button variant="outline" className="min-h-11" onClick={() => nav("/calendar")}>Open Calendar</Button>
          ) : nextEvent ? (
            <button
              type="button"
              className="flex min-h-14 w-full items-center gap-3 border-y border-border/60 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => nav(calendarEventHref(nextEvent.event.id, nextEvent.start, "day"))}
              data-testid="card-next-event"
            >
              <div className="p-2 rounded-xl bg-blue-500/10">
                <CalendarDays className="h-5 w-5 text-blue-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{nextEvent.event.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {nextEvent.start.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground/50 shrink-0" />
            </button>
          ) : events.isPending ? (
            <p role="status" className="text-sm text-muted-foreground">{events.fetchStatus === "paused" ? "Reconnect to check today’s events." : "Checking today’s events…"}</p>
          ) : events.isError ? (
            <p role="status" className="text-sm text-muted-foreground">Couldn’t check today’s events. <button type="button" className="underline" onClick={() => void events.refetch()}>Retry</button></p>
          ) : (
            <div className="py-3">
              <p className="text-sm text-muted-foreground">No events remaining today</p>
            </div>
          )}
        </motion.div>

        {/* Top goals */}
        {activeGoals.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Your priorities</p>
            <div className="space-y-2">
              {activeGoals.map((goal, i) => (
                <button
                  key={goal.id}
                  className="w-full text-left flex items-center gap-3 p-3.5 rounded-2xl border border-border/30 bg-card hover:bg-muted/40 transition-all"
                  onClick={() => nav("/goals")}
                  data-testid={`card-goal-${i}`}
                >
                  <div className="p-1.5 rounded-lg bg-violet-500/10">
                    <Target className="h-4 w-4 text-violet-400" />
                  </div>
                  <p className="text-sm font-medium text-foreground flex-1 truncate">{goal.title}</p>
                  {goal.progress != null && (
                    <span className="text-xs text-muted-foreground shrink-0">{goal.progress}%</span>
                  )}
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {/* DW prompt */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="p-4 rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 to-primary/10"
        >
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-primary/10 shrink-0">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Ready to guide your day?</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                I can walk you through your priorities, flag anything that needs attention, and help you go deeper on anything.
              </p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* CTAs */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="px-5 pb-safe-bottom pb-8 space-y-3"
      >
        <Button
          className="w-full h-14 text-base gap-3 rounded-2xl"
          onClick={() => goToVoice("Guide me through my day")}
          data-testid="button-start-voice"
        >
          <Mic className="h-5 w-5" />
          Talk to DW now
        </Button>
        <Button
          variant="outline"
          className="w-full h-12 text-sm gap-2 rounded-2xl"
          onClick={() => goToTalk("Guide me through my day")}
          data-testid="button-start-chat"
        >
          Start in chat mode
          <ArrowRight className="h-4 w-4" />
        </Button>
      </motion.div>
    </div>
  );
}
