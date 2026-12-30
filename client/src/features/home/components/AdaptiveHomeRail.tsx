import { useState, type ReactNode } from "react";
import { ArrowUpRight, CalendarDays, CheckCircle2, Moon, Play, Sparkles } from "lucide-react";
import { JourneyLink } from "@/lib/journey-navigation";
import { useAuth } from "@/hooks/use-auth";
import { useSupportExperience } from "@/hooks/use-support-experience";
import { useExecutionSummary, useJourneyProjection, useTogetherProjection, useTransitionProjection } from "@/hooks/use-life-projections";
import { AdaptiveTransitionCard } from "@/components/adaptive-transition-card";
import { TogetherButton } from "@/components/together";
import { Button } from "@/components/ui/button";
import { calendarDate } from "@/lib/calendar-activity";
import { calendarAgendaItemHref, calendarEventHref, calendarViewHref } from "@/lib/calendar-view";
import { isTimezone } from "@shared/operating-cycle";
import { guidedCalendarKey } from "@shared/guided-calendar-outcome";
import { journeyChatUrl } from "@shared/transformation";
import { HomeRail } from "./HomeRail";
import { hasSavedSession, homeTransition, rankHomeRail, railIds, railLabels, validRailPin, workAwaitingAttention, type RailId } from "../home-rail-policy";

type RailOptions = { reducedCapacity?: boolean; setupCard?: ReactNode };

export function AdaptiveHomeRail({ reducedCapacity = false, setupCard }: RailOptions) {
  const { user } = useAuth();
  return user
    ? <OwnerRail key={user.id} owner={user.id} reducedCapacity={reducedCapacity} setupCard={setupCard} />
    : <>{setupCard}</>;
}

function Recommendation({ label, title, description, icon: Icon, children }: {
  label: string;
  title: string;
  description?: string;
  icon: typeof Play;
  children: ReactNode;
}) {
  return (
    <article className="flex h-full min-w-0 flex-col items-start rounded-2xl border border-border/80 bg-card/85 px-4 py-3.5 [@media(max-height:560px)]:grid [@media(max-height:560px)]:grid-cols-[minmax(0,1fr)_auto] [@media(max-height:560px)]:items-center [@media(max-height:560px)]:gap-2 [@media(max-height:560px)]:px-3 [@media(max-height:560px)]:py-2">
      <div className="w-full min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-primary">{label}</p>
            <h3 className="mt-1 break-words font-display text-lg font-semibold leading-snug [@media(max-height:560px)]:line-clamp-2 [@media(max-height:560px)]:text-base">{title}</h3>
          </div>
          <Icon className="mt-1 size-4 shrink-0 text-primary [@media(max-height:560px)]:hidden" aria-hidden="true" />
        </div>
        {description && <p className="mt-1.5 break-words text-sm text-muted-foreground [@media(max-height:560px)]:mt-0.5 [@media(max-height:560px)]:line-clamp-1 [@media(max-height:560px)]:text-xs">{description}</p>}
      </div>
      <div className="mt-auto pt-2 [&>button]:min-h-11 [&>button]:text-primary [@media(max-height:560px)]:mt-0 [@media(max-height:560px)]:max-w-[8.25rem] [@media(max-height:560px)]:pt-0 [@media(max-height:560px)]:[&>*]:whitespace-normal">{children}</div>
    </article>
  );
}

function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button variant="outline" size="sm" asChild className="min-h-11 justify-start border-primary/25 px-3 text-primary">
      <JourneyLink href={href}>{children}<ArrowUpRight className="ml-1.5 size-3.5" aria-hidden="true" /></JourneyLink>
    </Button>
  );
}

function OwnerRail({ owner, reducedCapacity, setupCard }: RailOptions & { owner: string }) {
  const support = useSupportExperience(owner);
  const transitionQuery = useTransitionProjection(owner);
  const journeyQuery = useJourneyProjection(owner);
  const workQuery = useExecutionSummary(owner);
  const togetherQuery = useTogetherProjection(owner);
  const storageKey = "dwai.home.rail.pin.v1:" + owner;
  const [pin, setPin] = useState<RailId | null>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return validRailPin(saved) ? saved : null;
    } catch { return null; }
  });
  const [saveError, setSaveError] = useState(false);

  const now = Date.now();
  const transitions = !transitionQuery.isError ? transitionQuery.data : undefined;
  const transition = transitions ? homeTransition(transitions, now) : null;
  const journey = !journeyQuery.isError ? journeyQuery.data : undefined;
  const execution = !workQuery.isError ? workQuery.data : undefined;
  const record = !togetherQuery.isError ? togetherQuery.data : undefined;
  const session = hasSavedSession(record) ? record?.session : null;
  const outstandingWork = workAwaitingAttention(execution);
  const zone = transitions?.preferences.timeZone ?? undefined;
  const transitionDate = transition ? calendarDate(transition.item.start) ?? undefined : undefined;
  const transitionTime = transitionDate && new Intl.DateTimeFormat(undefined, {
    weekday: "short", hour: "numeric", minute: "2-digit", timeZone: zone && isTimezone(zone) ? zone : undefined,
  }).format(transitionDate);
  const activity = transition?.item;
  const exactActivity = activity && calendarAgendaItemHref({
    id: activity.kind === "task" ? activity.sourceId : activity.sourceId + ":" + Date.parse(activity.start),
    kind: activity.kind, start: activity.start, calendarSource: activity.calendarSource, external: activity.external,
  }, "day", transitionDate, zone);
  const legacyEvent = activity?.kind === "event" && !activity.external && !activity.recurring
    ? calendarEventHref(activity.sourceId, transitionDate, "day") : undefined;
  const activityHref = exactActivity ?? legacyEvent ?? calendarViewHref(activity ? "day" : "agenda", transitionDate);
  const activityAction = exactActivity && activity?.kind === "task" ? "Open scheduled task"
    : exactActivity && activity?.kind === "routine" ? "Open scheduled routine"
      : exactActivity || legacyEvent ? "Open calendar event" : activity ? "Open day schedule" : "Open Calendar";
  const transitionLabel = transition?.timing === "recent" ? "Outcome still open" : transition?.timing === "now" ? "Scheduled now" : "Up next";
  const lesson = journey?.lesson;
  const journeyMessage = journey?.status === "paused" ? "Resume my journey"
    : journey?.status === "completed" ? "Help me maintain what I learned during my 90-day transformation." : "What's my lesson today?";

  const content = {
    resume: session && <Recommendation label="Continue activity" title={session.plan.title} icon={Play}
      description={session.index < session.plan.steps.length ? "Saved step " + (session.index + 1) + " of " + session.plan.steps.length : "Ready to report how it went"}>
      <TogetherButton label="Resume with DW" plan={session.plan} />
    </Recommendation>,
    transition: transition && <Recommendation label={transitionLabel} title={transition.item.title} icon={CalendarDays} description={transitionTime}>
      <CardLink href={activityHref}>{activityAction}</CardLink>
    </Recommendation>,
    capacity: reducedCapacity && <Recommendation label="Adjust your day" title="Make room to reset" icon={Moon}
      description="Pick one short recovery practice before returning to your plan.">
      <CardLink href="/recovery">Choose a recovery practice</CardLink>
    </Recommendation>,
    setup: setupCard,
    journey: journey && <div className="h-full" data-testid="transformation-entry-today"><Recommendation label="Becoming Me" icon={Sparkles}
      title={journey.status === "active" && lesson ? lesson.title : "Your 90-day transformation"}
      description={journey.status === "active" && lesson ? "Day " + lesson.day + " · " + journey.completedDays + " days completed"
        : journey.status === "paused" ? "Your progress is saved" : "Keep practicing what worked"}>
      <CardLink href={journeyChatUrl(journeyMessage, "today")}>
        {journey.status === "active" ? "Open today’s lesson" : journey.status === "paused" ? "Continue your journey" : "Keep building with DW"}
      </CardLink>
    </Recommendation></div>,
    work: outstandingWork > 0 && <Recommendation label="DW’s work" title="Assignments to look over" icon={CheckCircle2}
      description={outstandingWork + (outstandingWork === 1 ? " item needs" : " items need") + " your attention."}>
      <CardLink href="/my-plan?view=assignments">Review assignments</CardLink>
    </Recommendation>,
  };

  const order = rankHomeRail({ now, transitions, journey, execution, session: record, pin, reducedCapacity, setupAvailable: Boolean(setupCard) })
    .filter(id => Boolean(content[id]));
  const loading = [transitionQuery, journeyQuery, workQuery, togetherQuery].some(query => query.isPending);
  const resumeSource = session?.plan.calendarSource;
  const scheduledSource = session?.plan.scheduledSource;
  const keys = {
    resume: resumeSource ? guidedCalendarKey(resumeSource) : scheduledSource ? JSON.stringify(scheduledSource) : session?.logKey ?? session?.plan.title,
    transition: activity?.calendarSource ? guidedCalendarKey(activity.calendarSource) : activity?.key,
    journey: journey?.status + ":" + (lesson?.day ?? ""),
    capacity: "capacity",
    setup: "setup",
    work: "work",
  };
  const rail = (
    <>
      <HomeRail title="For you, from DW" testId="home-dw-carousel" ownerId={owner} single firstCardPreference={pin} initializing={loading}>
        {order.length ? order.map(id => <div key={id + ":" + keys[id]} className="h-full" data-testid={"home-rail-card-" + id}>{content[id]}</div>) : (
          <Recommendation key="calendar-fallback" label="Calendar" title="Make time for what matters" icon={CalendarDays}
            description={loading ? "Checking your saved plans…" : undefined}>
            <CardLink href={calendarViewHref("agenda")}>Open Calendar</CardLink>
          </Recommendation>
        )}
      </HomeRail>
      <details className="text-xs text-muted-foreground" data-testid="home-card-preferences">
        <summary className="min-h-11 cursor-pointer py-3 text-sm focus-visible:ring-2 focus-visible:ring-primary">Card preferences</summary>
        <label className="flex flex-wrap items-center gap-2">First card (this device)
          <select aria-label="Preferred first home card" className="min-h-11 rounded-md border bg-background px-2" value={pin ?? ""} onChange={event => {
            const next = validRailPin(event.target.value) ? event.target.value : null;
            setPin(next);
            try {
              if (next) localStorage.setItem(storageKey, next);
              else localStorage.removeItem(storageKey);
              setSaveError(false);
            } catch { setSaveError(true); }
          }}>
            <option value="">Automatic</option>
            {railIds.map(id => <option key={id} value={id}>{railLabels[id]}</option>)}
          </select>
        </label>
        {saveError && <p role="status" className="mt-2">Preference applies for this session. Device storage is unavailable.</p>}
        <details className="mt-1"><summary className="min-h-11 cursor-pointer py-3">Transition notes and preferences</summary><AdaptiveTransitionCard compact /></details>
      </details>
    </>
  );

  if (!support.verified || support.quiet) return (
    <section className="space-y-1 rounded-2xl border border-border/70 bg-card/85 px-4 py-2" data-testid="home-quiet-rail">
      {!support.verified && <p role="status" className="text-xs text-muted-foreground">{support.isPending ? "Checking your support preferences…" : "Support preferences are temporarily unavailable."}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <JourneyLink href={calendarViewHref("agenda")} className="inline-flex min-h-11 items-center text-sm font-medium text-primary">My schedule</JourneyLink>
        {session && <TogetherButton label="Resume with DW" plan={session.plan} />}
      </div>
      <details><summary className="min-h-11 cursor-pointer py-3 text-sm focus-visible:ring-2 focus-visible:ring-primary">Open my cards</summary>{rail}</details>
    </section>
  );
  return rail;
}
