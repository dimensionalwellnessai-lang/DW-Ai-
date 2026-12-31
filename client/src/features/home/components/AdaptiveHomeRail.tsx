import { useState, type ReactNode } from "react";
import { ArrowUpRight, CalendarDays, CheckCircle2, HeartPulse, Layers, MessageCircle, Moon, Play, Sparkles, Utensils, Wallet } from "lucide-react";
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
import { readTalkDrafts } from "@/lib/talk-draft-storage";
import { HomeRail } from "./HomeRail";
import { resumeActivity, homeTransition, rankHomeRail, railIds, railLabels, validRailPin, workAwaitingAttention, type HomeRailCardId, type RailId } from "../home-rail-policy";
import { usePersonalHomeSources } from "../use-personal-home-sources";

type RailOptions = { reducedCapacity?: boolean; setupCard?: ReactNode; following?: ReactNode };

export function AdaptiveHomeRail({ reducedCapacity = false, setupCard, following }: RailOptions) {
  const { user, hasKnownSession } = useAuth();
  return user
    ? <OwnerRail key={user.id} owner={user.id} reducedCapacity={reducedCapacity} setupCard={setupCard} following={following} />
    : <>
      {hasKnownSession && setupCard}
      {following}
    </>;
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

function OwnerRail({ owner, reducedCapacity, setupCard, following }: RailOptions & { owner: string }) {
  const support = useSupportExperience(owner);
  const transitionQuery = useTransitionProjection(owner);
  const journeyQuery = useJourneyProjection(owner);
  const workQuery = useExecutionSummary(owner);
  const togetherQuery = useTogetherProjection(owner);
  const personal = usePersonalHomeSources(support.verified && !support.quiet ? owner : undefined);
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
  const session = resumeActivity(record);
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
  const insight = personal.plan?.sources.find(source => source.kind === "insight");
  const planFocus = personal.plan?.next;
  const drafts = readTalkDrafts(owner);
  const hasDraft = Boolean(drafts.active?.text.trim() || drafts.recoverable.length);
  const budgetDescription = personal.budgetCount === undefined ? "Open Finances to review your records."
    : personal.budgetCount === 0 ? "Set a budget to see how your month is going."
      : personal.overBudgetCount ? `${personal.overBudgetCount} over plan · ${personal.budgetCount} saved`
        : `${personal.budgetCount} saved ${personal.budgetCount === 1 ? "budget" : "budgets"} · this month`;

  const content: Record<HomeRailCardId, ReactNode> = {
    resume: session && <Recommendation label="Continue activity · Do it with DW" title={session.plan.title} icon={Play}
      description={session.index < session.plan.steps.length ? "Saved step " + (session.index + 1) + " of " + session.plan.steps.length : "Ready to report how it went"}>
      <TogetherButton label="Resume with DW" plan={session.plan} />
    </Recommendation>,
    together: !session && <Recommendation label="Do it with DW" title="Work through an activity together" icon={Play}>
      <TogetherButton />
    </Recommendation>,
    transition: transition ? <Recommendation label={transitionLabel} title={transition.item.title} icon={CalendarDays} description={transitionTime}>
      <CardLink href={activityHref}>{activityAction}</CardLink>
    </Recommendation> : <Recommendation label="Calendar" title="Check your day" icon={CalendarDays}
      description={transitionQuery.isError ? "Home couldn’t check your schedule." : undefined}>
      <CardLink href={calendarViewHref("agenda")}>Open Calendar</CardLink>
    </Recommendation>,
    wellness: <Recommendation label="Wellness insights" title={insight?.title ?? "Reflect on how you’ve been feeling"} icon={HeartPulse}
      description={insight ? "From your saved insights" : "Check-ins and patterns"}>
      <CardLink href="/insights">Open insights</CardLink>
    </Recommendation>,
    meals: <Recommendation label="Meals and recipes" title={personal.meal?.title ?? "Find an idea for your next meal"} icon={Utensils}
      description={personal.meal ? "Your active meal plan" : "Browse recipes and meal ideas"}>
      <CardLink href={personal.meal ? "/meal-prep?" + new URLSearchParams({ plan: personal.meal.id }) : "/meal-prep"}>
        {personal.meal ? "Open meal plan" : "See meal ideas"}
      </CardLink>
    </Recommendation>,
    finances: <Recommendation label="Financial picture" title="Check your monthly budget" icon={Wallet} description={budgetDescription}>
      <CardLink href="/finances">Open Finances</CardLink>
    </Recommendation>,
    plan: <Recommendation label="Master Life Plan" title={planFocus?.title ?? "Review what you’re working toward"} icon={Layers}
      description={planFocus ? "From your plan" : "Plan, life areas, library and review"}>
      <CardLink href="/my-life">Open my plan</CardLink>
    </Recommendation>,
    cosmic: personal.cosmicEnabled && <Recommendation label="Cosmic · Optional reflection" title="Explore the Cosmic Hub" icon={Moon}
      description="Moon phases and your reflection tools">
      <CardLink href="/cosmic">Open Cosmic</CardLink>
    </Recommendation>,
    conversation: hasDraft && <Recommendation label="Unsent conversation" title="Pick up your draft" icon={MessageCircle}>
      <CardLink href="/talk">Open draft</CardLink>
    </Recommendation>,
    capacity: reducedCapacity && <Recommendation label="Adjust your day" title="Make room to reset" icon={Moon}
      description="Pick one short recovery practice before returning to your plan.">
      <CardLink href="/recovery">Choose a recovery practice</CardLink>
    </Recommendation>,
    setup: setupCard,
    journey: journey ? <div className="h-full" data-testid="transformation-entry-today"><Recommendation label="Becoming Me" icon={Sparkles}
      title={journey.status === "active" && lesson ? lesson.title : "Your 90-day transformation"}
      description={journey.status === "active" && lesson ? "Day " + lesson.day + " · " + journey.completedDays + " days completed"
        : journey.status === "paused" ? "Your progress is saved" : "Keep practicing what worked"}>
      <CardLink href={journeyChatUrl(journeyMessage, "today")}>
        {journey.status === "active" ? "Open today’s lesson" : journey.status === "paused" ? "Continue your journey" : "Keep building with DW"}
      </CardLink>
    </Recommendation></div> : <Recommendation label="Becoming Me" icon={Sparkles} title="Explore the 90-day transformation">
      <CardLink href="/my-plan?view=learning">Explore Becoming Me</CardLink>
    </Recommendation>,
    work: outstandingWork > 0 && <Recommendation label="DW’s work" title="Assignments to look over" icon={CheckCircle2}
      description={outstandingWork + (outstandingWork === 1 ? " item needs" : " items need") + " your attention."}>
      <CardLink href="/my-plan?view=assignments">Review assignments</CardLink>
    </Recommendation>,
  };

  const order = rankHomeRail({
    now, transitions, journey, execution, session: record, pin, reducedCapacity, setupAvailable: Boolean(setupCard),
    areas: ["wellness", "meals", "finances", "plan", "cosmic", "conversation"],
    canStartTogether: true, activeMealPlan: Boolean(personal.meal),
  })
    .filter(id => Boolean(content[id]));
  const loading = [transitionQuery, journeyQuery, workQuery, togetherQuery].some(query => query.isPending);
  const resumeSource = session?.plan.calendarSource;
  const scheduledSource = session?.plan.scheduledSource;
  const keys: Partial<Record<HomeRailCardId, string | null | false>> = {
    resume: resumeSource ? guidedCalendarKey(resumeSource) : scheduledSource ? JSON.stringify(scheduledSource) : session && JSON.stringify(session.plan),
    transition: activity?.calendarSource ? guidedCalendarKey(activity.calendarSource) : activity?.key,
    journey: journey?.status + ":" + (lesson?.day ?? ""),
    capacity: "capacity",
    setup: "setup",
    work: "work",
  };
  const rail = (
      <HomeRail title="For you, from DW" testId="home-dw-carousel" ownerId={owner} single firstCardPreference={pin} initializing={loading}>
        {order.map(id => {
          const card = id === "transition" && !activity ? "calendar-fallback" : id;
          return <div key={card + ":" + (keys[id] ?? "")} className="h-full" data-testid={"home-rail-card-" + card}>{content[id]}</div>;
        })}
      </HomeRail>
  );
  const preferences = (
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
  );

  if (!support.verified || support.quiet) return (<>
    <section className="space-y-1 rounded-2xl border border-border/70 bg-card/85 px-4 py-2" data-testid="home-quiet-rail">
      {!support.verified && <p role="status" className="text-xs text-muted-foreground">{support.isPending ? "Checking your support preferences…" : "Support preferences are temporarily unavailable."}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <JourneyLink href={calendarViewHref("agenda")} className="inline-flex min-h-11 items-center text-sm font-medium text-primary">My schedule</JourneyLink>
        {session && <TogetherButton label="Resume with DW" plan={session.plan} />}
      </div>
      <details><summary className="min-h-11 cursor-pointer py-3 text-sm focus-visible:ring-2 focus-visible:ring-primary">Open my cards</summary>{rail}{preferences}</details>
    </section>
    {following}
  </>);
  return <>{rail}{following}{preferences}</>;
}
