import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Link, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  addDays, addMonths, addWeeks, differenceInCalendarDays, eachDayOfInterval, endOfMonth, endOfWeek,
  format, isSameDay, isToday, startOfDay, startOfMonth, startOfWeek,
} from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Ellipsis, Plus } from "lucide-react";
import type { CalendarEvent, CalendarEventTask } from "@shared/schema";
import type { CalendarOccurrenceView } from "@shared/calendar-occurrence";
import type { CycleAgendaItem } from "@shared/operating-cycle";
import { agendaPlan, planSchema, scheduledSourceForAgendaItem } from "@shared/together";
import { PageHeader } from "@/components/page-header";
import { CalendarViewNav } from "@/components/calendar-view-nav";
import { CalendarEventComposer } from "@/components/calendar-event-composer";
import { CalendarConnectionsSheet } from "@/components/calendar-connections-sheet";
import { CalendarTogetherButton } from "@/components/calendar-together-button";
import { ScheduledCompletion } from "@/components/scheduled-completion";
import { TogetherButton } from "@/components/together";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { calendarActivityHref, calendarDate } from "@/lib/calendar-activity";
import { calendarDetails, calendarQueryKey, createCalendarEvent, rememberCalendarEvent, reportedCalendarStatus, useCalendarOutcomes } from "@/lib/calendar-records";
import { guidedCalendarStatusLabels, type GuidedCalendarStatus } from "@shared/guided-calendar-outcome";
import { calendarAgendaItemHref, calendarEventHref, calendarLocalDate, calendarOccurrenceApiPath, calendarViewHref, readCalendarView } from "@/lib/calendar-view";
import { usePageMeta } from "@/hooks/use-page-meta";
import { useAuth } from "@/hooks/use-auth";
import { deviceTimezone, useScheduleAgenda } from "@/hooks/use-life-projections";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { JourneyLink, useJourneyNavigation, useJourneyScroll } from "@/lib/journey-navigation";
import { homeChatIntentHref } from "@/features/home/home-chat-intent";

type TimelineRow = {
  key: string;
  title: string;
  kind: "event" | "task" | "routine";
  start: Date | null;
  end: Date | null;
  allDay?: boolean;
  status?: string;
  outcome?: GuidedCalendarStatus;
  label?: string;
  eventId?: string;
  occurrence?: CycleAgendaItem;
};

const agendaDays = 30;

const eventLabels: Record<string, string> = {
  workout: "Workout",
  nutrition: "Nutrition",
  recovery: "Recovery",
  journal: "Reflection",
  focus: "Focus",
  routine: "Routine",
  transition: "Transition",
};

function archivedEvent(event: CalendarEvent, outcome?: GuidedCalendarStatus): TimelineRow {
  return {
    key: "event:" + event.id,
    eventId: event.id,
    title: event.title,
    kind: "event",
    start: calendarDate(event.startTime), end: calendarDate(event.endTime),
    allDay: calendarDetails(event.linkedMeta).isAllDay,
    label: eventLabels[event.eventType ?? ""], outcome,
    status: outcome ? guidedCalendarStatusLabels[outcome] : undefined,
  };
}

function scheduledItem(item: CycleAgendaItem): TimelineRow {
  return {
    key: item.kind + ":" + item.id,
    eventId: item.calendarSource?.eventId,
    title: item.title,
    kind: item.kind,
    start: calendarDate(item.start), end: calendarDate(item.end),
    allDay: item.allDay,
    occurrence: item,
    outcome: item.guidedStatus,
    status: item.guidedStatus ? guidedCalendarStatusLabels[item.guidedStatus] : item.completed ? "Complete" : undefined,
    label: item.external ? "Imported event" : item.kind === "task" ? "Task" : item.kind === "routine" ? "Routine" : eventLabels[item.eventType ?? ""],
  };
}

function eventTime(row: TimelineRow) {
  if (!row.start) return "Date unavailable";
  if (row.allDay) return "All day";
  const start = format(row.start, "h:mm a");
  if (!row.end || row.end.getTime() === row.start.getTime()) return start;
  return start + " – " + format(row.end, isSameDay(row.start, row.end) ? "h:mm a" : "MMM d, h:mm a");
}

function overlaps(row: TimelineRow, start: Date, end: Date) {
  return row.start !== null && row.start < end && (
    row.start >= start || (row.end !== null && row.end > start)
  );
}

function EventList({ rows, groupFrom, onOpen }: {
  rows: TimelineRow[];
  groupFrom?: Date;
  onOpen: (row: TimelineRow) => void;
}) {
  const groups = new Map<string, TimelineRow[]>();
  for (const row of rows) {
    const date = row.start && groupFrom && row.start < groupFrom ? groupFrom : row.start;
    const key = date ? format(date, "yyyy-MM-dd") : "undated";
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }

  return (
    <div className="space-y-4">
      {Array.from(groups, ([key, group]) => (
        <section key={key}>
          <h3 className="px-1 pb-1 text-xs font-semibold text-muted-foreground">
            {key === "undated" ? "Needs a date" : format(calendarDate(key)!, "EEEE, MMM d, yyyy")}
          </h3>
          <ul className="divide-y divide-border/50">
            {group.map(row => (
              <li key={row.key} data-testid={row.eventId && !row.occurrence?.calendarSource?.occurrenceStart
                ? "event-card-" + row.eventId : "calendar-row-" + row.key}>
                <button
                  id={"calendar-item-link-" + row.key}
                  type="button"
                  aria-label={"Open " + row.kind + ": " + row.title}
                  onClick={() => onOpen(row)}
                  className="flex w-full min-h-14 items-center gap-3 px-1 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className="w-[4.4rem] shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                    {row.start && groupFrom && row.start < groupFrom ? "Continues"
                      : row.start && !row.allDay ? format(row.start, "h:mm a") : eventTime(row)}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5 border-s border-primary/35 ps-3 text-sm">
                    <span className="break-words text-[.9375rem] font-medium">{row.title}</span>
                    {(row.status || row.label) && (
                      <span className="text-xs text-muted-foreground">{[row.label, row.status].filter(Boolean).join(" · ")}</span>
                    )}
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function DateGrid({ date, rows, week, onSelect }: {
  date: Date;
  rows: TimelineRow[];
  week: boolean;
  onSelect: (day: Date) => void;
}) {
  const first = week ? startOfWeek(date) : startOfMonth(date);
  const last = week ? endOfWeek(date) : endOfMonth(date);
  const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return (
    <div className="grid grid-cols-7 gap-y-0.5 pb-3">
      {names.map(name => <span key={name} className="text-center text-xs text-muted-foreground" aria-label={name}>{name.slice(0, 3)}</span>)}
      {!week && Array.from({ length: first.getDay() }, (_, index) => <span key={"blank-" + index} aria-hidden="true" />)}
      {eachDayOfInterval({ start: first, end: last }).map(day => {
        const count = rows.filter(row => overlaps(row, day, addDays(day, 1))).length;
        const selected = isSameDay(day, date);
        const key = format(day, "yyyy-MM-dd");
        return (
          <button
            key={key}
            type="button"
            data-testid={"day-" + key}
            aria-label={format(day, "EEEE, MMMM d") + (count ? `, ${count} ${count === 1 ? "item" : "items"}` : "")}
            aria-current={isToday(day) ? "date" : undefined}
            aria-pressed={selected}
            onClick={() => onSelect(day)}
            className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              selected ? "bg-primary/15 font-semibold text-foreground" : "text-muted-foreground hover:bg-muted/60"
            }`}
          >
            <span className={isToday(day) ? "font-semibold text-primary" : undefined}>{format(day, "d")}</span>
            <span aria-hidden="true" className={`size-1 rounded-full ${count ? "bg-primary" : "bg-transparent"}`} />
          </button>
        );
      })}
    </div>
  );
}

function CalendarMessage({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return (
    <section className="mx-auto max-w-sm space-y-2 py-10 text-center">
      <CalendarDays className="mx-auto size-6 text-muted-foreground" aria-hidden="true" />
      <h2 className="text-base font-medium">{title}</h2>
      <p className="text-sm text-muted-foreground">{description}</p>
      {children}
    </section>
  );
}

function EventTasks({ eventId, owner, series }: { eventId: string; owner: string; series?: boolean }) {
  const url = "/api/calendar/" + encodeURIComponent(eventId) + "/tasks";
  const tasks = useQuery<CalendarEventTask[]>({
    queryKey: ["/api/calendar", eventId, "tasks", owner],
    queryFn: async () => (await apiRequest("GET", url)).json(),
    retry: false,
  });
  if (tasks.isPending) return <p role="status" className="text-sm text-muted-foreground">{tasks.fetchStatus === "paused" ? "Reconnect to check the event steps." : "Loading event steps…"}</p>;
  if (tasks.isError) return (
    <p role="status" className="text-sm">Couldn’t load event steps. <button type="button" className="underline" onClick={() => void tasks.refetch()}>Retry</button></p>
  );
  if (!tasks.data?.length) return null;
  return (
    <section>
      <h3 className="text-sm font-medium">{series ? "Steps saved for the series" : "Event steps"}</h3>
      <ul className="mt-1 list-disc pl-5 text-sm">
        {tasks.data.map(task => <li key={task.id}>{task.title}{task.isCompleted && <span className="text-muted-foreground"> · Done</span>}</li>)}
      </ul>
    </section>
  );
}

function ScheduledActivity({ row, heading, timezone, onTalk }: {
  row: TimelineRow; heading: RefObject<HTMLHeadingElement>; timezone: string; onTalk: () => void;
}) {
  const scheduled = row.occurrence!;
  const source = scheduledSourceForAgendaItem(scheduled, timezone);
  const plan = source && !scheduled.completed && planSchema.safeParse({ ...agendaPlan(scheduled), scheduledSource: source });
  return (
    <article className="space-y-4 py-5">
      <p className="text-sm text-primary">{row.label}</p>
      <h2 ref={heading} tabIndex={-1} className="break-words text-2xl font-medium focus:outline-none">{row.title}</h2>
      <p className="text-sm text-muted-foreground">{row.start && format(row.start, "EEEE, MMMM d") + " · "}{eventTime(row)}</p>
      {row.status && <p role="status" className="text-sm text-primary">{row.status}</p>}
      {scheduled.external ? <p className="text-sm text-muted-foreground">This event is managed by its source calendar.</p> : (
        <div className="flex flex-wrap items-center gap-2 border-b border-border/60 pb-4">
          {scheduled.taskId && <Button asChild className="min-h-11"><JourneyLink href={"/tasks?" + new URLSearchParams({ selected: scheduled.taskId })}>Open in Tasks</JourneyLink></Button>}
          {plan && plan.success && <TogetherButton plan={plan.data} label="Do this with DW" />}
          <ScheduledCompletion item={scheduled} timezone={timezone} />
          <Button variant="ghost" className="min-h-11" onClick={onTalk}>Talk to DW about this {row.kind}</Button>
        </div>
      )}
      {scheduled.description && <div className="space-y-2"><h3 className="text-sm font-medium">Notes</h3><p className="whitespace-pre-wrap break-words text-sm">{scheduled.description}</p></div>}
    </article>
  );
}

export default function CalendarMonthPage() {
  usePageMeta("Calendar", "See your scheduled events, tasks and routines together.");
  const journey = useJourneyNavigation();
  const search = useSearch();
  const queryParams = new URLSearchParams(search);
  const earlierOpen = queryParams.get("earlier") === "1";
  const today = new Date();
  const state = readCalendarView(search, today);
  const { user, hasKnownSession, sessionUnavailable, refetch: refetchSession } = useAuth();
  const owner = user?.id;
  const [connectionsOpen, setConnectionsOpen] = useState(false);
  const [composer, setComposer] = useState<{ trigger: HTMLButtonElement; date: Date; event?: CalendarEvent; occurrence?: CalendarOccurrenceView } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<"occurrence" | "event" | null>(null);
  const [deleteError, setDeleteError] = useState(false);
  const searchEvents = queryParams.get("q") ?? "";
  const scroll = useRef<HTMLDivElement>(null);
  const eventHeading = useRef<HTMLHeadingElement>(null);
  const lastOpened = useRef<string | null>(null);

  const dayStart = startOfDay(state.date);
  const firstDay = state.view === "week" ? startOfWeek(state.date) : dayStart;
  const lastDay = addDays(firstDay, state.view === "week" ? 7 : 1);
  const archive = !state.showingEvent && state.view === "events";
  const ownedDetail = state.showingEvent && state.detailKind === "event";
  const exact = ownedDetail && state.eventId && state.occurrenceStart;
  const detailFromSchedule = state.showingEvent && !ownedDetail;
  const rangeDate = detailFromSchedule ? calendarDate(state.occurrenceStart ?? "") ?? state.date
    : state.view === "month" ? startOfMonth(state.date) : firstDay;
  const days = state.showingEvent ? 1 : state.view === "agenda" ? agendaDays : state.view === "week" ? 7
    : state.view === "month" ? differenceInCalendarDays(endOfMonth(state.date), rangeDate) + 1 : 1;
  const agenda = useScheduleAgenda(!archive && (!state.showingEvent || detailFromSchedule) ? owner : undefined,
    calendarLocalDate(rangeDate, detailFromSchedule ? state.occurrenceZone : undefined), days, detailFromSchedule ? state.occurrenceZone : undefined);
  const events = useQuery<CalendarEvent[]>({
    queryKey: calendarQueryKey, enabled: Boolean(owner && archive), retry: false, staleTime: 15_000,
  });
  const detail = useQuery<CalendarEvent>({
    queryKey: ["/api/calendar", "detail", state.eventId, owner],
    enabled: Boolean(owner && ownedDetail && state.eventId && !exact), retry: false, staleTime: 0,
    queryFn: async () => (await apiRequest("GET", "/api/calendar/" + encodeURIComponent(state.eventId!))).json(),
  });
  const occurrencePath = exact ? calendarOccurrenceApiPath(state.eventId!, state.occurrenceStart!, state.occurrenceZone ?? deviceTimezone()) : null;
  const occurrenceQueryKey = ["/api/calendar", "occurrence", occurrencePath, owner] as const;
  const occurrenceDetail = useQuery<CalendarOccurrenceView>({
    queryKey: occurrenceQueryKey,
    enabled: Boolean(owner && occurrencePath), retry: false, staleTime: 0,
    queryFn: async () => (await apiRequest("GET", occurrencePath!)).json(),
  });
  const outcomes = useCalendarOutcomes(archive || (ownedDetail && !exact) ? owner : undefined);
  const rows = useMemo<TimelineRow[]>(() => archive
    ? (events.data ?? []).filter(event => event.userId === owner)
      .map(event => archivedEvent(event, reportedCalendarStatus(event, outcomes.data)))
      .sort((a, b) => (a.start?.getTime() ?? Infinity) - (b.start?.getTime() ?? Infinity) || a.key.localeCompare(b.key))
    : (agenda.data?.items ?? []).map(scheduledItem), [agenda.data, archive, events.data, outcomes.data, owner]);
  const fromSchedule = detailFromSchedule && rows.find(({ occurrence: item }) => item && item.id === state.eventId &&
    item.start === state.occurrenceStart && (item.external ? "external" : item.kind) === state.detailKind);
  const response = archive ? events : exact ? occurrenceDetail : ownedDetail ? detail : agenda;
  const error = response.error;
  const detailMissing = ownedDetail && !!state.eventId && error instanceof Error && /^(403|404):/.test(error.message);
  const occurrence = exact && occurrenceDetail.data?.event.userId === owner ? occurrenceDetail.data : undefined;
  const candidate = exact ? occurrence?.event : detail.data;
  const selectedEvent = !detailMissing && candidate?.userId === owner ? candidate : undefined;
  const relatedPlanHref = selectedEvent ? calendarActivityHref(selectedEvent) : undefined;
  const opensSavedMeal = relatedPlanHref?.startsWith("/meal-prep?") && new URLSearchParams(relatedPlanHref.split("?")[1]).has("selected");
  const selected = ownedDetail ? (selectedEvent ? archivedEvent(selectedEvent,
    exact ? occurrence?.guidedStatus : reportedCalendarStatus(selectedEvent, outcomes.data)) : undefined) : fromSchedule || undefined;
  const seriesSettings = selectedEvent?.isRecurring && !occurrence;
  const isSignedOut = hasKnownSession && !owner || (error instanceof Error && error.message.startsWith("401:"));
  const loading = (!state.showingEvent || !!state.eventId) && !detailMissing &&
    response.isPending;
  const paused = response.fetchStatus === "paused";
  const retry = () => void response.refetch();
  const returnPath = calendarViewHref(state.returnView, state.date);
  const calendarPath = journey.address;
  const calendarReady = isSignedOut || !loading;
  const scrollParams = new URLSearchParams(queryParams);
  scrollParams.delete("earlier");
  useJourneyScroll("calendar:" + (user?.id ?? "guest") + ":" + scrollParams.toString(), scroll, calendarReady);

  const selectedId = selected?.key;
  useEffect(() => {
    if (state.showingEvent && selectedId) eventHeading.current?.focus({ preventScroll: true });
    if (!state.showingEvent && lastOpened.current && calendarReady) {
      document.getElementById("calendar-item-link-" + lastOpened.current)?.focus({ preventScroll: true });
      lastOpened.current = null;
    }
  }, [state.showingEvent, selectedId, calendarReady]);

  const visible = state.view === "events"
    ? rows.filter(row => row.title.toLocaleLowerCase().includes(searchEvents.trim().toLocaleLowerCase()))
    : state.view === "agenda"
      ? rows.filter(row => row.start && (row.start >= dayStart || (row.end && row.end > dayStart)))
      : rows.filter(row => overlaps(row, firstDay, lastDay));
  const agendaToday = state.view === "agenda" && isToday(state.date);
  const earlier = agendaToday ? visible.filter(row => row.start && row.start < today && (row.end ?? row.start) <= today) : [];
  const earlierIds = new Set(earlier.map(row => row.key));
  const upcoming = agendaToday ? visible.filter(row => !earlierIds.has(row.key)) : visible;
  const periodLabel = state.view === "month"
    ? format(state.date, "MMMM yyyy")
    : state.view === "week"
      ? format(firstDay, "MMM d") + " – " + format(endOfWeek(state.date), "MMM d")
      : format(state.date, "EEE, MMM d");

  function movePeriod(direction: number) {
    const next = state.view === "month" ? addMonths(state.date, direction)
      : state.view === "week" ? addWeeks(state.date, direction)
      : addDays(state.date, direction);
    journey.replace(calendarViewHref(state.view, next));
  }

  function openEvent(row: TimelineRow) {
    const href = row.occurrence ? calendarAgendaItemHref(row.occurrence, state.view, state.date)
      : row.eventId ? calendarEventHref(row.eventId, state.date, state.view) : undefined;
    if (!href) return;
    lastOpened.current = row.key;
    journey.open(href);
  }

  function changeSearch(value: string) {
    const url = new URL(calendarViewHref("events", state.date), window.location.origin);
    if (value) url.searchParams.set("q", value);
    journey.replace(url.pathname + url.search);
  }

  const addEvent = (e: React.MouseEvent<HTMLButtonElement>) => setComposer({ trigger: e.currentTarget, date: selected?.start ?? state.date });
  const showPeriod = state.view === "day" || state.view === "week" || state.view === "month";
  const showGrid = state.view === "month" || state.view === "week";
  const location = selectedEvent ? calendarDetails(selectedEvent.linkedMeta).location : null;
  const dimension = selectedEvent?.dimensionTags?.[0];
  const fromPath = journey.origin?.split(/[?#]/, 1)[0];
  const backLabel = fromPath === "/command-center" ? "Back to Home" : fromPath === "/day/start" ? "Back to Today"
    : fromPath === "/my-life" ? "Back to My Life" : "Back to Calendar";

  async function deleteEvent() {
    if (!selectedEvent || !deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(false);
    try {
      if (deleteTarget === "occurrence") {
        if (!occurrencePath || !occurrence) throw new Error("Occurrence no longer available");
        const receipt = await (await apiRequest("DELETE", occurrencePath, { expectedOwner: owner, revision: occurrence.revision })).json();
        if (!receipt?.success || receipt.eventId !== selectedEvent.id || receipt.occurrenceStart !== occurrence.source.occurrenceStart) {
          throw new Error("Occurrence deletion receipt unavailable");
        }
      } else {
        await apiRequest("DELETE", "/api/calendar/" + encodeURIComponent(selectedEvent.id));
        queryClient.setQueryData<CalendarEvent[]>(calendarQueryKey, current => current?.filter(event => event.id !== selectedEvent.id));
      }
      void queryClient.invalidateQueries({ queryKey: calendarQueryKey });
      setDeleteTarget(null);
      journey.back(returnPath);
    } catch {
      setDeleteError(true);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <PageHeader
        placement="flow"
        title="Calendar"
        showBack={state.showingEvent || journey.hasOrigin}
        backPath={state.showingEvent ? returnPath : undefined}
        replaceBack
        backLabel={state.showingEvent || fromPath === "/command-center" ? backLabel : "Go back"}
        showSearch={isSignedOut && !state.showingEvent}
        rightContent={owner && !isSignedOut && !state.showingEvent && (
          <div className="flex items-center gap-1">
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-11" aria-label="Calendar options" data-testid="calendar-options">
                  <Ellipsis className="size-5" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem className="min-h-11" onSelect={() => setConnectionsOpen(true)}>Calendar connections</DropdownMenuItem>
                <DropdownMenuItem className="min-h-11" onSelect={() => journey.open("/calendar/manage?" + new URLSearchParams({ returnTo: calendarPath }))}>Calendar tools and imports</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="ghost" size="icon" className="size-11" onClick={addEvent} aria-label="Add event" data-testid="button-add-event">
              <Plus className="size-5" aria-hidden="true" />
            </Button>
          </div>
        )}
      />
      {!state.showingEvent && <CalendarViewNav active={state.view} panelId="calendar-panel" onChange={view => journey.replace(calendarViewHref(view, state.date))} />}
      <div ref={scroll} id="calendar-panel" role={state.showingEvent ? "region" : "tabpanel"} aria-label={state.showingEvent ? (ownedDetail ? "Event details" : "Activity details") : undefined} aria-labelledby={state.showingEvent ? undefined : "calendar-tab-" + state.view} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[18px] pb-5">
        <div className="mx-auto w-full max-w-2xl">
          {isSignedOut ? (
            <CalendarMessage title="Sign in to see your calendar" description="Open your device calendar here or sign in for your account schedule.">
              <Button asChild variant="outline" className="min-h-11"><JourneyLink href="/calendar/manage">View or add device events</JourneyLink></Button>
              <Button asChild className="min-h-11"><Link replace href={"/login?" + new URLSearchParams({ returnTo: calendarPath })}>Sign in to Calendar</Link></Button>
            </CalendarMessage>
          ) : !hasKnownSession && sessionUnavailable ? (
            <CalendarMessage title="Can’t verify your session" description="Reconnect to open the requested calendar view.">
              <Button variant="outline" className="min-h-11" onClick={() => void refetchSession()}>Retry</Button>
            </CalendarMessage>
          ) : !hasKnownSession || loading ? (
            <p role="status" className="py-6 text-center text-sm text-muted-foreground">
              {paused ? "Reconnect to load your calendar." : "Loading Calendar…"}
            </p>
          ) : !detailMissing && error && (!response.data || (state.showingEvent && !selected)) ? (
            <CalendarMessage title={state.showingEvent ? "Couldn’t confirm this activity" : "Calendar couldn’t load"} description="Check your connection and try again.">
              <Button variant="outline" className="min-h-11" onClick={retry}>Retry</Button>
            </CalendarMessage>
          ) : (
            <>
              {error && !detailMissing && <p role="alert" className="py-2 text-sm text-muted-foreground">Showing the last loaded schedule. <button type="button" className="underline" onClick={retry}>Retry refresh</button></p>}
              {state.showingEvent ? (
                selected && selectedEvent && ownedDetail && owner ? (
                  <article data-testid={"event-card-" + selectedEvent.id} className="space-y-4 py-5">
                    <div className="space-y-2">
                      {eventLabels[selectedEvent.eventType ?? ""] && <p className="text-sm text-primary">{eventLabels[selectedEvent.eventType ?? ""]}</p>}
                      <h2 ref={eventHeading} tabIndex={-1} className="lake-editorial-title break-words text-3xl focus:outline-none">{selected.title}</h2>
                      <p className="text-sm text-muted-foreground">{selected.start && format(selected.start, "EEEE, MMMM d") + " · "}{eventTime(selected)}</p>
                      {selected.status && <p role="status" className="text-sm text-primary">{selected.status}</p>}
                      {dimension && <p className="text-xs capitalize text-muted-foreground">{dimension}</p>}
                    </div>
                    {location && <p className="text-sm text-muted-foreground">{location}</p>}
                    <div className="flex flex-wrap items-center gap-2 border-b border-border/60 pb-4">
                      {seriesSettings && selected.start ? <Button variant="outline" asChild className="min-h-11"><JourneyLink href={calendarEventHref(selectedEvent.id, state.date,
                        state.returnView, selected.start.toISOString())}>Open first occurrence</JourneyLink></Button> : selected.outcome === "completed"
                        ? <Button variant="outline" asChild className="min-h-11"><JourneyLink href="/my-life?view=review">Open Weekly Review</JourneyLink></Button>
                        : !seriesSettings && <CalendarTogetherButton event={selectedEvent} calendarSource={occurrence?.source} />}
                      {!seriesSettings && <Button variant="outline" asChild className="min-h-11">
                        <JourneyLink href={"/talk?" + new URLSearchParams({ calendarEvent: selectedEvent.id,
                          ...(occurrence?.source.occurrenceStart ? { calendarOccurrence: occurrence.source.occurrenceStart } : {}),
                          ...(occurrence?.source.timezone ? { calendarZone: occurrence.source.timezone } : {}),
                        })}>Talk to DW about this event</JourneyLink>
                      </Button>}
                      {selectedEvent.linkedType === "task" && selectedEvent.linkedId && <Button variant="ghost" asChild className="min-h-11"><JourneyLink href={"/tasks?" + new URLSearchParams({ selected: selectedEvent.linkedId })}>Open linked task</JourneyLink></Button>}
                      {relatedPlanHref && <Button variant="ghost" asChild className="min-h-11"><JourneyLink href={relatedPlanHref} data-testid={opensSavedMeal ? "calendar-open-linked-meal" : undefined}>{opensSavedMeal ? "Open linked meal" : "Open related plan"}</JourneyLink></Button>}
                    </div>
                    {selectedEvent.description && <div className="space-y-2"><h3 className="text-sm font-medium">Notes</h3><p className="whitespace-pre-wrap break-words text-sm">{selectedEvent.description}</p></div>}
                    <EventTasks eventId={selectedEvent.id} owner={owner} series={!!selectedEvent.isRecurring} />
                    <div className="flex flex-wrap items-center gap-2">
                      <Button variant="ghost" className="min-h-11 px-0" onClick={e => setComposer({ trigger: e.currentTarget, date: selected.start ?? state.date, event: selectedEvent, occurrence })}>
                        {occurrence ? "Edit this occurrence" : selectedEvent.isRecurring ? "Edit series" : "Edit event"}
                      </Button>
                      <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild><Button variant="ghost" className="size-11" aria-label="Event actions"><Ellipsis className="size-5" aria-hidden="true" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem className="min-h-11 text-destructive" onSelect={() => { setDeleteError(false); setDeleteTarget(occurrence ? "occurrence" : "event"); }}>
                            {occurrence ? "Delete this occurrence" : selectedEvent.isRecurring ? "Delete series" : "Delete event"}
                          </DropdownMenuItem>
                          {occurrence && <DropdownMenuItem className="min-h-11" asChild>
                            <JourneyLink href={calendarEventHref(selectedEvent.id, state.date, state.returnView)}>Open series settings</JourneyLink>
                          </DropdownMenuItem>}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </article>
                ) : selected && !ownedDetail ? (
                  <ScheduledActivity row={selected} heading={eventHeading} timezone={agenda.data?.timezone ?? deviceTimezone()}
                    onTalk={() => journey.open(homeChatIntentHref(owner, `Help me with my scheduled ${selected.kind}: ${selected.title}`))} />
                ) : ownedDetail ? (
                  <CalendarMessage title="Event unavailable" description="Open an event from your calendar to see its details." />
                ) : (
                  <CalendarMessage title="Activity unavailable" description="Return to the timeline to see what’s scheduled." />
                )
              ) : (
                <>
                  <h2 className="lake-editorial-title pt-5 pb-2 text-[2rem]">
                    {state.view === "events" ? "Saved events"
                      : state.view === "day" ? format(state.date, "EEEE, MMM d")
                        : format(state.date, "MMMM yyyy")}
                  </h2>
                  {agendaToday && (
                    <JourneyLink href="/day/start?adjust=1" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary">
                      Adjust today <ChevronRight aria-hidden="true" className="size-4" />
                    </JourneyLink>
                  )}
                  {showPeriod && <div className="flex items-center justify-between gap-1 py-2">
                    <Button size="icon" variant="ghost" className="size-11" aria-label={"Previous " + state.view} onClick={() => movePeriod(-1)}><ChevronLeft className="size-4" aria-hidden="true" /></Button>
                    <span className="text-center text-sm font-medium" aria-live="polite">{periodLabel}</span>
                    <Button size="icon" variant="ghost" className="size-11" aria-label={"Next " + state.view} onClick={() => movePeriod(1)}><ChevronRight className="size-4" aria-hidden="true" /></Button>
                    <Button variant="ghost" className="min-h-11 px-2 text-xs" onClick={() => journey.replace(calendarViewHref(state.view, today))}>Today</Button>
                  </div>}
                  {showGrid && <DateGrid date={state.date} rows={rows} week={state.view === "week"} onSelect={day => journey.replace(calendarViewHref(state.view === "week" ? "day" : "month", day))} />}
                  {state.view === "agenda" && !isToday(state.date) && <div className="flex items-center justify-between border-b border-border/60 py-1">
                    <Button variant="ghost" className="min-h-11 text-xs" onClick={() => journey.replace(calendarViewHref("agenda", addDays(dayStart, -agendaDays)))}>Previous {agendaDays} days</Button>
                    <span className="text-xs text-muted-foreground">From {format(state.date, "MMM d")}</span>
                    <Button variant="ghost" className="min-h-11 text-xs" onClick={() => journey.replace(calendarViewHref("agenda", today))}>Today</Button>
                  </div>}
                  {state.view === "events" && rows.length > 0 && <Input className="my-3 min-h-11" type="search" maxLength={120} aria-label="Search calendar events" placeholder="Search events" value={searchEvents} onChange={e => changeSearch(e.target.value)} />}
                  <div className="pt-3">
                    {upcoming.length > 0 ? (
                      <EventList rows={upcoming} groupFrom={state.view === "events" ? undefined : firstDay} onOpen={openEvent} />
                    ) : error ? null : (
                      <CalendarMessage
                        title={state.view === "events" && searchEvents ? "No matching events" : earlier.length ? "Nothing else scheduled" : "No events scheduled"}
                        description={state.view === "events" && searchEvents ? "Try a different search." : archive ? "Add an event when you’re ready." : "Your timed events, tasks and routines will appear here."}
                      >
                        {!(state.view === "events" && searchEvents) && <Button variant="outline" className="min-h-11" onClick={addEvent}>Add an event</Button>}
                      </CalendarMessage>
                    )}
                    {earlier.length > 0 && (
                      <details open={earlierOpen} className="mt-5 border-t border-border/60" onToggle={event => {
                        const open = event.currentTarget.open;
                        if (open === earlierOpen) return;
                        const toggled = new URLSearchParams(queryParams);
                        if (open) toggled.set("earlier", "1");
                        else toggled.delete("earlier");
                        journey.replace("/calendar" + (toggled.size ? "?" + toggled : ""));
                      }}>
                        <summary className="flex min-h-11 items-center gap-2 py-2 text-sm font-medium text-muted-foreground cursor-pointer">
                          <ChevronRight className="size-4" aria-hidden="true" /> Earlier today ({earlier.length})
                        </summary>
                        <EventList rows={earlier} groupFrom={dayStart} onOpen={openEvent} />
                      </details>
                    )}
                    {!archive && !!agenda.data?.uncertain.length && <p role="status" className="py-2 text-xs text-muted-foreground">Some schedule data could not be confirmed for this period.</p>}
                    {state.view === "agenda" && <Button variant="ghost" className="mt-3 min-h-11" onClick={() => journey.replace(calendarViewHref("agenda", addDays(dayStart, agendaDays)))}>Next {agendaDays} days</Button>}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
      {owner && !isSignedOut && <CalendarConnectionsSheet open={connectionsOpen} onOpenChange={setConnectionsOpen} ownerId={owner} />}
      {owner && !isSignedOut && composer && (
        <CalendarEventComposer
          returnFocus={composer.trigger}
          date={composer.date} event={composer.event} occurrenceOnly={!!composer.occurrence} onClose={() => setComposer(null)}
          onSave={async (draft, requestId) => {
            const editing = composer.event;
            if (composer.occurrence) {
              const current = composer.occurrence;
              if (!current.source.occurrenceStart) throw new Error("The selected occurrence is unavailable");
              const savePath = calendarOccurrenceApiPath(current.source.eventId, current.source.occurrenceStart, current.source.timezone ?? deviceTimezone());
              const { isAllDay, location, meetingLink } = calendarDetails(draft.linkedMeta);
              const saved = await (await apiRequest("PATCH", savePath, {
                expectedOwner: owner, revision: current.revision,
                details: { title: draft.title, description: draft.description ?? null, eventType: draft.eventType ?? null,
                  startTime: draft.startTime, endTime: draft.endTime, isAllDay, location, meetingLink },
              })).json() as CalendarOccurrenceView;
              if (saved.event.userId !== owner || saved.source.eventId !== current.source.eventId ||
                saved.source.occurrenceStart !== current.source.occurrenceStart) throw new Error("Occurrence update receipt unavailable");
              queryClient.setQueryData(occurrenceQueryKey, saved);
              setComposer(null);
              return;
            }
            const saved = editing
              ? await (await apiRequest("PATCH", "/api/calendar/" + encodeURIComponent(editing.id), draft)).json() as CalendarEvent
              : await createCalendarEvent(draft, requestId, owner);
            if (editing) {
              if (saved?.id !== editing.id || saved.userId !== owner) throw new Error("Calendar update receipt unavailable");
              rememberCalendarEvent(saved);
            }
            setComposer(null);
            const firstOccurrence = !editing && saved.isRecurring ? calendarDate(saved.startTime)?.toISOString() : undefined;
            const href = calendarEventHref(saved.id, calendarDate(saved.startTime) ?? composer.date, state.returnView, firstOccurrence, deviceTimezone());
            if (editing) journey.replace(href);
            else journey.open(href);
          }}
        />
      )}
      <AlertDialog open={Boolean(deleteTarget && selectedEvent && selected) && !isSignedOut} onOpenChange={open => { if (!open && !deleting) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{deleteTarget === "occurrence" ? "Delete this occurrence?" : selectedEvent?.isRecurring ? "Delete this series?" : "Delete this event?"}</AlertDialogTitle>
            <AlertDialogDescription>{deleteTarget === "occurrence" ? `Remove ${selectedEvent?.title} on ${selected?.start ? format(selected.start, "MMMM d") : "this date"}. The series continues.`
              : `${selectedEvent?.isRecurring ? "All occurrences of " : ""}${selectedEvent?.title} will be removed from your calendar.`}</AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <p className="text-sm text-destructive" role="alert">Calendar couldn’t confirm the deletion. Try again.</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={deleting} onClick={() => void deleteEvent()}>{deleting ? "Deleting…" : deleteTarget === "occurrence" ? "Delete occurrence" : selectedEvent?.isRecurring ? "Delete series" : "Delete event"}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
