import { useRef, useState } from "react";
import { ChevronRight, Play, X, ArrowUpRight } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { isBundledIOS } from "@/lib/bundled-ios";
import { useSupportExperience } from "@/hooks/use-support-experience";
import {
  useExecutionSummary,
  useJourneyProjection,
  useTogetherProjection,
  useTransitionProjection,
  useScheduleAgenda,
} from "@/hooks/use-life-projections";
import { calendarLocalDate, calendarAgendaItemHref, calendarViewHref } from "@/lib/calendar-view";
import { JourneyLink, useJourneyNavigation, useJourneyScroll } from "@/lib/journey-navigation";
import { openTogether } from "@/lib/together";
import { journeyChatUrl } from "@shared/transformation";
import { discoveryCategories } from "@shared/home-discovery";
import { HamburgerMenu } from "@/components/hamburger-menu";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useHomeDiscovery } from "../home/use-home-discovery";
import { usePersonalHomeSources } from "../home/use-personal-home-sources";
import { homeDaypart, useHomeClock } from "../home/home-daypart";
import { HomeRail } from "../home/components/HomeRail";
import { rankHomeRail, resumeActivity, validRailPin } from "../home/home-rail-policy";
import { Toolbar, Ask, ReadAloud } from "./Scene";
import { useDevice } from "./data";
import { usePageMeta } from "@/hooks/use-page-meta";

type Slide = {
  id: string;
  label: string;
  title: string;
  detail: string;
  href: string;
  activate?: () => void;
  hide?: () => void;
};
const views = new Map<string, boolean>();
const clock = (d: Date) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

export default function Home() {
  usePageMeta("Home", "Your day with DW");
  const { user, hasKnownSession } = useAuth(),
    owner = user?.id;
  const now = useHomeClock(),
    part = homeDaypart(now),
    date = calendarLocalDate(now);
  const key = owner ?? "guest";
  const [practice] = useDevice<{ sequence?: string[]; logs?: unknown[] }>("practice", {});
  const [cooking] = useDevice<{ recipe?: { name: string; steps: string[] }; step?: number }>(
    "kitchen",
    {}
  );
  const support = useSupportExperience(owner);
  const quiet = !!owner && (!support.verified || support.quiet);
  const agenda = useScheduleAgenda(owner, date);
  const upcoming = agenda.isError
    ? []
    : (agenda.data?.items ?? [])
        .filter(
          (i) =>
            !i.taskCompleted &&
            !i.completed &&
            !i.allDay &&
            Date.parse(i.end || i.start) > now.getTime()
        )
        .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const next = upcoming[0],
    minutes = next ? Math.ceil((Date.parse(next.start) - now.getTime()) / 60000) : 0;
  const lookAhead = !!owner && agenda.isSuccess && !next && now.getHours() >= 22;
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const intro = next
    ? minutes > 0
      ? minutes >= 90
        ? "Your next commitment is at " + clock(new Date(next.start)) + "."
        : /^leave for /i.test(next.title)
          ? "You’ve got " + minutes + " min before you leave."
          : "You’ve got " + minutes + " min until " + clock(new Date(next.start)) + "."
      : "Now · " + next.title
    : !owner
      ? "What would you like to do today?"
      : agenda.isError
        ? "I couldn’t check today’s schedule."
        : agenda.fetchStatus === "paused"
          ? "Reconnect to check your schedule."
          : agenda.isPending
            ? "Checking your day…"
            : quiet
              ? "Here when you need me."
              : lookAhead
                ? "Want to look ahead to tomorrow?"
                : "What would you like to make time for?";
  const name = (user?.firstName || user?.systemName || user?.username)?.trim().split(/\s+/)[0];
  const greet =
    part === "night" ? "Welcome back" : "Good " + (part === "midday" ? "afternoon" : part);
  const briefing = [
    greet,
    name,
    intro,
    ...upcoming.slice(0, 5).map((i) => i.title + " at " + clock(new Date(i.start))),
  ].join(". ");
  const [menu, setMenu] = useState(false),
    [all, setAll] = useState(false),
    [discover, setDiscover] = useState(() => views.get(key) ?? false);
  const ref = useRef<HTMLDivElement>(null);
  useJourneyScroll("lake-home:" + key, ref);
  const d = useHomeDiscovery(),
    nav = useJourneyNavigation();
  const personal = usePersonalHomeSources(!quiet ? owner : undefined);
  const t = useTransitionProjection(owner),
    j = useJourneyProjection(owner),
    w = useExecutionSummary(owner),
    a = useTogetherProjection(owner);
  const lesson = j.data?.lesson,
    session = resumeActivity(a.data);
  const today = calendarViewHref("agenda", now);
  const target = (i: typeof next) =>
    calendarAgendaItemHref(i, "day", now) ?? calendarViewHref("day", now);
  function view(value: boolean) {
    setDiscover(value);
    views.set(key, value);
  }
  const choices: Slide[] = [
    {
      id: "journey",
      label: "Becoming Me",
      title: lesson?.title ?? "Choose your next step",
      detail: lesson
        ? "Day " + lesson.day + " · " + j.data?.completedDays + " days complete"
        : "Explore your personal growth plan",
      href: lesson ? journeyChatUrl("What's my lesson today?", "today") : "/my-plan?view=learning",
    },
    {
      id: "transition",
      label: "Your upcoming day",
      title: next?.title ?? (lookAhead ? "Tomorrow’s agenda" : "Shape your day"),
      detail: next
        ? clock(new Date(next.start)) + " · Open your schedule"
        : lookAhead
          ? "See what’s ahead"
          : "Make room for what matters",
      href: next ? target(next) : lookAhead ? calendarViewHref("agenda", tomorrow) : today,
    },
    {
      id: session ? "resume" : "together",
      label: "Do It With DW",
      title: session?.plan.title ?? "Let’s do it together",
      detail: session
        ? "Resume at step " + Math.min(session.index + 1, session.plan.steps.length)
        : "Cook, move, study or unwind",
      href: "/dimensions",
      activate: owner
        ? () => {
            if (!openTogether(session ? { plan: session.plan } : {})) nav.open("/dimensions");
          }
        : undefined,
    },
    {
      id: "meals",
      label: "Recipes & meals",
      title: personal.meal?.title ?? "What can I make?",
      detail: "Start with your fridge and pantry",
      href: "/wellness/food",
    },
    {
      id: "wellness",
      label: "Your wellness insights",
      title:
        personal.plan?.sources.find((s) => s.kind === "insight")?.title ?? "See what’s changing",
      detail: "Explore your reflections and patterns",
      href: "/insights",
    },
    {
      id: "finances",
      label: "Your financial picture",
      title: "Review your budget",
      detail: personal.overBudgetCount
        ? personal.overBudgetCount + " categories over plan"
        : "Spending, savings and goals",
      href: "/finances",
    },
    {
      id: "plan",
      label: "Master Life Plan",
      title: personal.plan?.next?.title ?? "See the bigger picture",
      detail: "Follow a goal into your week",
      href: "/my-life",
    },
    {
      id: "conversation",
      label: "Your conversations",
      title: "Pick up where you left off",
      detail: "Search your chats with DW",
      href: "/talk?chats=1",
    },
    {
      id: "cosmic",
      label: "Cosmic",
      title: "Explore the sky",
      detail: "Astrology and personal reflection",
      href: "/cosmic",
    },
    {
      id: "discover",
      label: "Personalized discoveries",
      title: "Explore something new",
      detail: "Ideas to read, watch or try",
      href: "/feed",
      activate: () => view(true),
    },
  ];
  if (w.data?.awaitingApproval)
    choices.unshift({
      id: "work",
      label: "Ready for review",
      title: "Check DW’s work",
      detail: "You decide what happens next",
      href: "/my-plan?view=assignments",
    });
  if (!quiet && practice.sequence?.length)
    choices.unshift({
      id: "practice",
      label: "Workouts",
      title: "Resume your practice",
      detail: (practice.logs?.length || 0) + " sets logged · On this device",
      href: "/wellness/practice",
    });
  if (
    !quiet &&
    cooking.recipe?.steps?.length &&
    (cooking.step ?? 0) < cooking.recipe.steps.length - 1
  )
    choices.unshift({
      id: "cook",
      label: "Cook with DW",
      title: cooking.recipe.name,
      detail: "Continue step " + ((cooking.step ?? 0) + 1),
      href: "/wellness/recipe",
    });
  let pin: import("../home/home-rail-policy").RailId | null = null;
  try {
    const id = localStorage.getItem("dwai.home.rail.pin.v1:" + owner);
    if (validRailPin(id)) pin = id;
  } catch {}
  const ranked = rankHomeRail({
    now: +now,
    transitions: t.data,
    journey: j.data,
    execution: w.data,
    session: a.data,
    pin,
    areas: ["wellness", "meals", "finances", "plan", "cosmic"],
    canStartTogether: true,
    activeMealPlan: !!personal.meal,
  });
  function order(id: string) {
    if (id === pin) return -4;
    if (id === "transition" && next && minutes <= 15) return -3;
    if (id === "resume") return -2;
    if (id === "practice" || id === "cook") return -1;
    const index = ranked.findIndex((k) => k === id);
    return index < 0 ? 99 : index;
  }
  const personalSlides = quiet
    ? choices
        .filter((x) => ["transition", "resume", "conversation"].includes(x.id))
        .sort((x, y) => order(x.id) - order(y.id))
    : choices
        .filter((x) => x.id !== "cosmic" || personal.cosmicEnabled)
        .sort((x, y) => order(x.id) - order(y.id));
  const discoveries: Slide[] = d.items
    .filter((i) => d.pendingId !== i.id)
    .map((i) => ({
      id: i.category,
      label:
        (discoveryCategories.find((c) => c.id === i.category)?.label ?? "Discover") +
        " · " +
        i.format,
      title: i.title,
      detail: i.source,
      href: i.href,
      hide: () => d.dismiss(i),
    }));
  const slides = discover ? discoveries : personalSlides;
  const label = discover ? "Discover" : "For you";
  function open(slide: Slide) {
    setAll(false);
    if (slide.activate) slide.activate();
    else nav.open(slide.href);
  }
  return (
    <div data-testid="home-lake-scene" className="dw-scene dw-home" data-daypart={part}>
      <div className="dw-scroll" ref={ref}>
        <div className="dw-wrap">
          <Toolbar menu={() => setMenu(true)} />
          <div className="dw-hero">
            <h1 data-testid="text-greeting">
              {greet}
              {name ? (
                <>
                  , <br />
                  {name}.
                </>
              ) : (
                "."
              )}
            </h1>
            <p>{intro}</p>
            {agenda.isError ? (
              <button className="dw-read" onClick={() => void agenda.refetch()}>
                Retry schedule
              </button>
            ) : (
              <ReadAloud text={briefing} label="Hear my briefing" />
            )}
          </div>
          <div className="dw-body">
            <div className="dw-views">
              {["For you", "Discover"].map((l, i) => (
                <button key={l} aria-pressed={!!i === discover} onClick={() => view(!!i)}>
                  {l}
                </button>
              ))}
              <button onClick={() => setAll(true)}>
                View all <ArrowUpRight size={16} />
              </button>
            </div>
            {slides.length ? (
              <HomeRail
                single
                ownerId={owner}
                key={label}
                firstCardPreference={
                  discover
                    ? null
                    : (pin ?? (next && minutes <= 15 ? next.id : session ? "resume" : null))
                }
                initializing={
                  !!owner && (j.isPending || support.isPending || (!discover && t.isPending))
                }
                testId={discover ? "discover-rail" : "home-dw-carousel"}
                title={label}
              >
                {slides.map((s) => (
                  <article key={s.id} data-kind={s.id} className="dw-slide">
                    <button className="dw-feature" onClick={() => open(s)}>
                      <span className="dw-kicker">{s.label}</span>
                      <strong>{s.title}</strong>
                      <small>{s.detail}</small>
                      <span className="dw-play">
                        <Play size={17} fill="currentColor" />
                      </span>
                    </button>
                    {s.hide && (
                      <button
                        aria-label={"Dismiss " + s.title}
                        className="dw-dismiss"
                        disabled={!!d.pendingId}
                        onClick={s.hide}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </article>
                ))}
              </HomeRail>
            ) : (
              <div className="dw-empty">
                {d.offline
                  ? "Reconnect to refresh Discovery."
                  : d.ready
                    ? "You’ve explored the current collection."
                    : "Checking your suggestions…"}{" "}
                <JourneyLink href="/feed">Browse more</JourneyLink>
              </div>
            )}
            {discover && d.error && <button onClick={d.recheck}>{d.error} Retry</button>}
            <JourneyLink href={today} data-testid="home-calendar" className="dw-line">
              <h2>Today</h2>
              <span>
                Calendar ·{" "}
                {now.toLocaleDateString(undefined, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}{" "}
                <ChevronRight size={18} />
              </span>
            </JourneyLink>
            <div className="dw-time">
              {upcoming.length ? (
                upcoming.slice(0, 2).map((i) => (
                  <JourneyLink key={i.id} href={target(i)}>
                    <time>{Date.parse(i.start) <= +now ? "Now" : clock(new Date(i.start))}</time>
                    <i />
                    <span>{i.title}</span>
                  </JourneyLink>
                ))
              ) : (
                <JourneyLink href={today}>
                  <time>{clock(now)}</time>
                  <i />
                  <span>
                    {owner && agenda.isSuccess && part !== "night"
                      ? "Plan the rest of today"
                      : "Open your calendar"}
                  </span>
                </JourneyLink>
              )}
            </div>
            <JourneyLink href="/dimensions" data-testid="home-dimensions" className="dw-explore">
              <span className="dw-rays">
                {[
                  "#9ae8e0",
                  "#acd7fe",
                  "#ffcb91",
                  "#fff0bd",
                  "#ec8d97",
                  "#cd98e8",
                  "#8acfff",
                  "#89deb8",
                ].map((c, i) => (
                  <i key={c} style={{ background: c, transform: "rotate(" + i * 45 + "deg)" }} />
                ))}
              </span>
              Explore all 8 dimensions <ChevronRight size={20} />
            </JourneyLink>
            {!owner && hasKnownSession && (
              isBundledIOS() ? <small>Guest · On this device only</small> :
                <JourneyLink href="/login">Sign in to save your progress</JourneyLink>
            )}
          </div>
        </div>
      </div>
      <Ask />
      <HamburgerMenu open={menu} onClose={() => setMenu(false)} />
      <Dialog open={all} onOpenChange={setAll}>
        <DialogContent className="dw-directory max-w-md max-h-[85dvh] overflow-y-auto">
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>Choose what to open.</DialogDescription>
          {(discover ? discoveries : choices).map((s) => (
            <button className="text-left py-2 border-t" key={s.id} onClick={() => open(s)}>
              {s.label}
              <small className="block opacity-80">{s.title}</small>
            </button>
          ))}
          <JourneyLink className="py-2 underline" href={discover ? "/feed" : "/home/tools"}>
            {discover ? "Discovery preferences & library" : "All tools, check-ins & preferences"}
          </JourneyLink>
        </DialogContent>
      </Dialog>
    </div>
  );
}
