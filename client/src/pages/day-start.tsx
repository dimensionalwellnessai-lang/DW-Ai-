import { useQuery } from "@tanstack/react-query";
import { useSearch } from "wouter";
import { ChevronRight, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAssistantLaunch, getVoicePreferences } from "@/hooks/use-assistant-launch";
import { usePageMeta } from "@/hooks/use-page-meta";
import { logAssistantAction } from "@/lib/assistant-analytics";
import { useEffect } from "react";
import { format } from "date-fns";
import type { Goal } from "@shared/schema";
import { calendarAgendaItemHref, calendarViewHref } from "@/lib/calendar-view";
import { useSupportExperience } from "@/hooks/use-support-experience";
import { useAuth } from "@/hooks/use-auth";
import { useScheduleAgenda } from "@/hooks/use-life-projections";
import { PageHeader } from "@/components/page-header";
import { DayAdjustmentPanel } from "@/components/day-adjustment";
import { ScheduledCompletion } from "@/components/scheduled-completion";
import { homeChatIntentHref } from "@/features/home/home-chat-intent";
import { JourneyLink, useJourneyNavigation, useJourneyScroll } from "@/lib/journey-navigation";

function greeting(now: Date) {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function DayStartPage() {
  usePageMeta("Start Your Day — DW");
  const journey = useJourneyNavigation();
  const adjusting = new URLSearchParams(useSearch()).get("adjust") === "1";
  const context = useAssistantLaunch();
  const prefs = getVoicePreferences();
  const { user } = useAuth();
  const support = useSupportExperience(user?.id);
  const quiet = !!user && support.verified && support.quiet;
  const goals = useQuery<Goal[]>({ queryKey: ["/api/goals"], enabled: !!user, retry: false });
  const activeGoals = user ? (goals.data ?? []).filter(goal => goal.isActive === true).slice(0, 3) : [];
  const now = new Date();
  const agenda = useScheduleAgenda(adjusting ? undefined : user?.id, format(now, "yyyy-MM-dd"));
  const next = agenda.data?.items.find(item => !item.allDay && !item.completed && Date.parse(item.end) > now.getTime());
  const nextLink = next && calendarAgendaItemHref(next, "day", now, agenda.data?.timezone);

  useJourneyScroll("day-start:" + (user?.id ?? "guest") + ":" + journey.address, undefined, !user || adjusting || !agenda.isPending);
  useEffect(() => {
    if (user) void logAssistantAction({
      source: context?.source ?? "internal",
      action: "day_start",
      parameters: {},
      success: true,
    });
  }, [user?.id, context?.source]);

  function goToVoice() {
    const params = new URLSearchParams({ action: "voice", source: context?.source ?? "internal", from: "day-start" });
    if (prefs.autoStartOnAssistantLaunch) params.set("autoVoice", "1");
    journey.open("/voice?" + params);
  }

  return (
    <div className="bg-background" data-testid="page-day-start">
      <PageHeader title="Today" backPath={adjusting ? "/calendar?view=agenda" : "/command-center"} replaceBack
        backLabel={adjusting ? "Back to Calendar" : "Back to Home"} placement="flow" />
      <div className="mx-auto max-w-xl space-y-6 px-[18px] pb-10 pt-5">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">{now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
          <h2 className="font-display text-3xl font-medium">{adjusting ? "Adjust today" : greeting(now)}</h2>
        </div>

        {adjusting && user && <DayAdjustmentPanel key="adjusting" initiallyOpen />}
        {!adjusting && <section className="space-y-2" aria-labelledby="next-commitment-heading">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium text-muted-foreground" id="next-commitment-heading">
              {next && Date.parse(next.start) <= now.getTime() ? "Scheduled now" : "Next saved commitment"}
            </h3>
            {user && <JourneyLink className="inline-flex min-h-11 items-center text-sm text-primary" href={calendarViewHref("day", now)}>Open day</JourneyLink>}
          </div>
          {!user ? (
            <Button variant="outline" className="min-h-11" asChild><JourneyLink href="/calendar">Sign in to see your Calendar</JourneyLink></Button>
          ) : next && nextLink ? (
            <>
              <JourneyLink href={nextLink}
                className="flex min-h-14 items-center gap-3 border-y border-border/60 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-testid="card-next-event">
                <span className="text-sm tabular-nums text-muted-foreground">{new Date(next.start).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span>
                <span className="min-w-0 flex-1 break-words font-medium">{next.title}</span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </JourneyLink>
              {agenda.data && <ScheduledCompletion item={next} timezone={agenda.data.timezone} />}
            </>
          ) : agenda.isPending ? (
            <p role="status" className="text-sm text-muted-foreground">{agenda.fetchStatus === "paused" ? "Reconnect to check today’s schedule." : "Checking today’s schedule…"}</p>
          ) : agenda.isError ? (
            <p role="status" className="text-sm text-muted-foreground">Couldn’t check today’s schedule. <button type="button" className="underline" onClick={() => void agenda.refetch()}>Retry</button></p>
          ) : (
            <p className="py-2 text-sm text-muted-foreground">No timed commitments left today.</p>
          )}
        </section>}

        {!adjusting && user && <DayAdjustmentPanel key="start" />}
        {!adjusting && activeGoals.length > 0 && (
          <details>
            <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium">Active goals</summary>
            <ul className="divide-y divide-border/60">
              {activeGoals.map((goal, index) => <li key={goal.id}>
                <JourneyLink href="/goals" className="flex min-h-11 items-center justify-between gap-2 text-sm" data-testid={`card-goal-${index}`}>
                  <span>{goal.title}</span>
                  {goal.progress != null && <span className="text-muted-foreground">{goal.progress}%</span>}
                </JourneyLink>
              </li>)}
            </ul>
          </details>
        )}
        {!adjusting && quiet && <JourneyLink className="dw-quiet" href="/my-plan?view=support">
          Quiet mode is on <span>Manage <ChevronRight size={16} /></span>
        </JourneyLink>}
        {!adjusting && !quiet && <div className="flex flex-wrap gap-2">
          <Button className="min-h-11" onClick={() => journey.open(homeChatIntentHref(user?.id, "Help me think through my day."))} data-testid="button-start-chat">
            Plan with DW
          </Button>
          <Button variant="ghost" className="min-h-11 gap-2" onClick={goToVoice} data-testid="button-start-voice">
            <Mic className="size-4" aria-hidden="true" /> Speak with DW
          </Button>
        </div>}
      </div>
    </div>
  );
}
