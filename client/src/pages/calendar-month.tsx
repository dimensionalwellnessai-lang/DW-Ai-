import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  addDays, addMonths, addWeeks, eachDayOfInterval, endOfMonth, endOfWeek,
  format, isSameDay, isToday, startOfDay, startOfMonth, startOfWeek,
} from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Ellipsis, Plus } from "lucide-react";
import type { CalendarEvent, CalendarEventTask } from "@shared/schema";
import { PageHeader } from "@/components/page-header";
import { CalendarViewNav } from "@/components/calendar-view-nav";
import { CalendarEventComposer } from "@/components/calendar-event-composer";
import { CalendarConnectionsSheet } from "@/components/calendar-connections-sheet";
import { CalendarTogetherButton } from "@/components/calendar-together-button";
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
import { calendarEventHref, calendarViewHref, readCalendarView } from "@/lib/calendar-view";
import { usePageMeta } from "@/hooks/use-page-meta";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { JourneyLink, useJourneyNavigation, useJourneyScroll } from "@/lib/journey-navigation";

type ScheduledEvent = { event: CalendarEvent; start: Date | null; end: Date | null; outcome?: GuidedCalendarStatus };

const eventLabels: Record<string, string> = {
  workout: "Workout",
  nutrition: "Nutrition",
  recovery: "Recovery",
  journal: "Reflection",
  focus: "Focus",
  routine: "Routine",
  transition: "Transition",
};

function eventTime(row: ScheduledEvent) {
  if (!row.start) return "Date unavailable";
  if (calendarDetails(row.event.linkedMeta).isAllDay) return "All day";
  const start = format(row.start, "h:mm a");
  if (!row.end) return start;
  return start + " – " + format(row.end, isSameDay(row.start, row.end) ? "h:mm a" : "MMM d, h:mm a");
}

function overlaps(row: ScheduledEvent, start: Date, end: Date) {
  return row.start !== null && row.start < end && (
    row.start >= start || (row.end !== null && row.end > start)
  );
}

function EventList({ rows, groupFrom, onOpen }: {
  rows: ScheduledEvent[];
  groupFrom?: Date;
  onOpen: (row: ScheduledEvent) => void;
}) {
  const groups = new Map<string, ScheduledEvent[]>();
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
          <h3 className="px-1 pb-1 text-sm font-medium text-foreground">
            {key === "undated" ? "Needs a date" : format(calendarDate(key)!, "EEEE, MMM d, yyyy")}
          </h3>
          <ul className="divide-y divide-border/50">
            {group.map(row => (
              <li key={row.event.id} data-testid={"event-card-" + row.event.id}>
                <button
                  id={"calendar-event-link-" + row.event.id}
                  type="button"
                  aria-label={"Open event: " + row.event.title}
                  onClick={() => onOpen(row)}
                  className="flex w-full min-h-14 items-center gap-3 px-1 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className="w-[4.4rem] shrink-0 text-xs text-muted-foreground tabular-nums">
                    {row.start && groupFrom && row.start < groupFrom ? "Continues"
                      : row.start && !calendarDetails(row.event.linkedMeta).isAllDay ? format(row.start, "h:mm a") : eventTime(row)}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5 border-s border-primary/35 ps-3 text-sm">
                    <span className="break-words font-medium">{row.event.title}</span>
                    {(row.outcome || eventLabels[row.event.eventType ?? ""]) && (
                      <span className="text-xs text-muted-foreground">{row.outcome ? guidedCalendarStatusLabels[row.outcome] : eventLabels[row.event.eventType ?? ""]}</span>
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
  rows: ScheduledEvent[];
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
            aria-label={format(day, "EEEE, MMMM d") + (count ? `, ${count} ${count === 1 ? "event" : "events"}` : "")}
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

function EventTasks({ eventId }: { eventId: string }) {
  const url = "/api/calendar/" + encodeURIComponent(eventId) + "/tasks";
  const tasks = useQuery<CalendarEventTask[]>({
    queryKey: ["/api/calendar", eventId, "tasks"],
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
      <h3 className="text-sm font-medium">Event steps</h3>
      <ul className="mt-1 list-disc pl-5 text-sm">
        {tasks.data.map(task => <li key={task.id}>{task.title}{task.isCompleted && <span className="text-muted-foreground"> · Done</span>}</li>)}
      </ul>
    </section>
  );
}

export default function CalendarMonthPage() {
  usePageMeta("Calendar", "View and manage your scheduled events.");
  const journey = useJourneyNavigation();
  const search = useSearch();
  const queryParams = new URLSearchParams(search);
  const earlierOpen = queryParams.get("earlier") === "1";
  const today = new Date();
  const state = readCalendarView(search, today);
  const { user } = useAuth();
  const [connectionsOpen, setConnectionsOpen] = useState(false);
  const [composer, setComposer] = useState<{ date: Date; event?: CalendarEvent } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const searchEvents = queryParams.get("q") ?? "";
  const scroll = useRef<HTMLDivElement>(null);
  const eventHeading = useRef<HTMLHeadingElement>(null);
  const lastOpened = useRef<string | null>(null);

  const events = useQuery<CalendarEvent[]>({ queryKey: calendarQueryKey, enabled: Boolean(user), retry: false });
  const outcomes = useCalendarOutcomes(user?.id);
  const rows = useMemo<ScheduledEvent[]>(() => (events.data ?? [])
    .map(event => ({ event, start: calendarDate(event.startTime), end: calendarDate(event.endTime), outcome: reportedCalendarStatus(event, outcomes.data) }))
    .sort((a, b) => (a.start?.getTime() ?? Infinity) - (b.start?.getTime() ?? Infinity) || a.event.id.localeCompare(b.event.id)), [events.data, outcomes.data]);
  const selected = rows.find(row => row.event.id === state.eventId);
  const isSignedOut = !user || (events.error instanceof Error && events.error.message.startsWith("401"));
  const returnPath = calendarViewHref(state.returnView, state.date);
  const calendarPath = state.showingEvent && state.eventId
    ? calendarEventHref(state.eventId, state.date, state.returnView)
    : calendarViewHref(state.view, state.date);
  const calendarReady = isSignedOut || Boolean(events.data) || events.isError;
  const scrollParams = new URLSearchParams(queryParams);
  scrollParams.delete("earlier");
  useJourneyScroll("calendar:" + (user?.id ?? "guest") + ":" + scrollParams.toString(), scroll, calendarReady);

  const selectedId = selected?.event.id;
  useEffect(() => {
    if (state.showingEvent && selectedId) eventHeading.current?.focus({ preventScroll: true });
    if (!state.showingEvent && lastOpened.current && calendarReady) {
      document.getElementById("calendar-event-link-" + lastOpened.current)?.focus({ preventScroll: true });
      lastOpened.current = null;
    }
  }, [state.showingEvent, selectedId, calendarReady]);

  const dayStart = startOfDay(state.date);
  const firstDay = state.view === "week" ? startOfWeek(state.date) : dayStart;
  const lastDay = addDays(firstDay, state.view === "week" ? 7 : 1);
  const visible = state.view === "events"
    ? rows.filter(row => row.event.title.toLocaleLowerCase().includes(searchEvents.trim().toLocaleLowerCase()))
    : state.view === "agenda"
      ? rows.filter(row => row.start && (row.start >= dayStart || (row.end && row.end > dayStart)))
      : rows.filter(row => overlaps(row, firstDay, lastDay));
  const agendaToday = state.view === "agenda" && isToday(state.date);
  const earlier = agendaToday ? visible.filter(row => row.start && row.start < today && (row.end ?? row.start) <= today) : [];
  const earlierIds = new Set(earlier.map(row => row.event.id));
  const upcoming = agendaToday ? visible.filter(row => !earlierIds.has(row.event.id)) : visible;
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

  function openEvent(row: ScheduledEvent) {
    lastOpened.current = row.event.id;
    journey.open(calendarEventHref(row.event.id, state.date, state.view));
  }

  function changeSearch(value: string) {
    const url = new URL(calendarViewHref("events", state.date), window.location.origin);
    if (value) url.searchParams.set("q", value);
    journey.replace(url.pathname + url.search);
  }

  const addEvent = () => setComposer({ date: selected?.start ?? state.date });
  const showPeriod = state.view === "day" || state.view === "week" || state.view === "month";
  const showGrid = state.view === "month" || state.view === "week";
  const owner = user?.id;
  const location = selected ? calendarDetails(selected.event.linkedMeta).location : null;
  const dimension = selected?.event.dimensionTags?.[0];
  const fromPath = journey.origin?.split(/[?#]/, 1)[0];
  const backLabel = fromPath === "/command-center" ? "Back to Home" : fromPath === "/day/start" ? "Back to Today"
    : fromPath === "/my-life" ? "Back to My Life" : "Back to Calendar";

  async function deleteEvent() {
    if (!selected || deleting) return;
    setDeleting(true);
    setDeleteError(false);
    try {
      await apiRequest("DELETE", "/api/calendar/" + encodeURIComponent(selected.event.id));
      queryClient.setQueryData<CalendarEvent[]>(calendarQueryKey, current => current?.filter(event => event.id !== selected.event.id));
      void queryClient.invalidateQueries({ queryKey: calendarQueryKey });
      setDeleteOpen(false);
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
        showBack={state.showingEvent}
        backPath={state.showingEvent ? returnPath : undefined}
        replaceBack
        backLabel={backLabel}
        showSearch={isSignedOut && !state.showingEvent}
        rightContent={!isSignedOut && !state.showingEvent && (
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
      <div ref={scroll} id="calendar-panel" role={state.showingEvent ? "region" : "tabpanel"} aria-label={state.showingEvent ? "Event details" : undefined} aria-labelledby={state.showingEvent ? undefined : "calendar-tab-" + state.view} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[18px] pb-5">
        <div className="mx-auto w-full max-w-2xl">
          {isSignedOut ? (
            <CalendarMessage title="Sign in to see your calendar" description="Use your account to see saved events or add a new one.">
              <Button asChild className="min-h-11"><Link replace href={"/login?" + new URLSearchParams({ returnTo: calendarPath })}>Sign in to Calendar</Link></Button>
            </CalendarMessage>
          ) : events.isPending ? (
            <p role="status" className="py-6 text-center text-sm text-muted-foreground">
              {events.fetchStatus === "paused" ? "Reconnect to load your calendar." : "Loading Calendar…"}
            </p>
          ) : events.isError && !events.data ? (
            <CalendarMessage title="Calendar couldn’t load" description="Check your connection and try again.">
              <Button variant="outline" className="min-h-11" onClick={() => void events.refetch()}>Retry</Button>
            </CalendarMessage>
          ) : (
            <>
              {events.isError && <p role="alert" className="py-2 text-sm text-muted-foreground">Showing saved events. <button type="button" className="underline" onClick={() => void events.refetch()}>Retry refresh</button></p>}
              {state.showingEvent ? (
                selected ? (
                  <article data-testid={"event-card-" + selected.event.id} className="space-y-4 py-5">
                    <div className="space-y-2">
                      {eventLabels[selected.event.eventType ?? ""] && <p className="text-sm text-primary">{eventLabels[selected.event.eventType ?? ""]}</p>}
                      <h2 ref={eventHeading} tabIndex={-1} className="break-words text-2xl font-medium focus:outline-none">{selected.event.title}</h2>
                      <p className="text-sm text-muted-foreground">{selected.start && format(selected.start, "EEEE, MMMM d") + " · "}{eventTime(selected)}</p>
                      {selected.outcome && <p role="status" className="text-sm text-primary">{guidedCalendarStatusLabels[selected.outcome]}</p>}
                      {dimension && <p className="text-xs capitalize text-muted-foreground">{dimension}</p>}
                    </div>
                    {location && <p className="text-sm text-muted-foreground">{location}</p>}
                    <div className="flex flex-wrap items-center gap-2 border-b border-border/60 pb-4">
                      {selected.outcome === "completed"
                        ? <Button variant="outline" asChild className="min-h-11"><JourneyLink href="/my-life?view=review">Open Weekly Review</JourneyLink></Button>
                        : <CalendarTogetherButton event={selected.event} />}
                      <Button variant="outline" asChild className="min-h-11">
                        <JourneyLink href={"/talk?" + new URLSearchParams({ calendarEvent: selected.event.id })}>Talk to DW about this event</JourneyLink>
                      </Button>
                      {calendarActivityHref(selected.event) && <Button variant="ghost" asChild className="min-h-11"><JourneyLink href={calendarActivityHref(selected.event)!}>Open related plan</JourneyLink></Button>}
                    </div>
                    {selected.event.description && <div className="space-y-2"><h3 className="text-sm font-medium">Notes</h3><p className="whitespace-pre-wrap break-words text-sm">{selected.event.description}</p></div>}
                    <EventTasks eventId={selected.event.id} />
                    <div className="flex flex-wrap items-center gap-2">
                      <Button variant="ghost" className="min-h-11 px-0" onClick={() => setComposer({ date: selected.start ?? state.date, event: selected.event })}>Edit event</Button>
                      <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild><Button variant="ghost" className="size-11" aria-label="Event actions"><Ellipsis className="size-5" aria-hidden="true" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent><DropdownMenuItem className="min-h-11 text-destructive" onSelect={() => { setDeleteError(false); setDeleteOpen(true); }}>Delete event</DropdownMenuItem></DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </article>
                ) : events.isError ? (
                  <CalendarMessage title="Couldn’t confirm this event" description="Check your connection and try again.">
                    <Button className="min-h-11" variant="outline" onClick={() => void events.refetch()}>Retry</Button>
                  </CalendarMessage>
                ) : (
                  <CalendarMessage title="Event unavailable" description="Open an event from your calendar to see its details." />
                )
              ) : (
                <>
                  <h2 className="pt-5 pb-2 text-[1.7rem] leading-tight font-medium">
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
                    <span className="text-xs text-muted-foreground">From {format(state.date, "MMM d")}</span>
                    <Button variant="ghost" className="min-h-11 text-xs" onClick={() => journey.replace(calendarViewHref("agenda", today))}>Today</Button>
                  </div>}
                  {state.view === "events" && rows.length > 0 && <Input className="my-3 min-h-11" type="search" maxLength={120} aria-label="Search calendar events" placeholder="Search events" value={searchEvents} onChange={e => changeSearch(e.target.value)} />}
                  <div className="pt-3">
                    {upcoming.length > 0 ? (
                      <EventList rows={upcoming} groupFrom={state.view === "events" ? undefined : firstDay} onOpen={openEvent} />
                    ) : events.isError ? null : (
                      <CalendarMessage
                        title={state.view === "events" && searchEvents ? "No matching events" : earlier.length ? "Nothing else scheduled" : "No events scheduled"}
                        description={state.view === "events" && searchEvents ? "Try a different search." : "Add an event when you’re ready."}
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
          date={composer.date} event={composer.event} onClose={() => setComposer(null)}
          onSave={async (draft, requestId) => {
            const editing = composer.event;
            const saved = editing
              ? await (await apiRequest("PATCH", "/api/calendar/" + encodeURIComponent(editing.id), draft)).json() as CalendarEvent
              : await createCalendarEvent(draft, requestId, owner);
            if (editing) {
              if (saved?.id !== editing.id || saved.userId !== owner) throw new Error("Calendar update receipt unavailable");
              rememberCalendarEvent(saved);
            }
            setComposer(null);
            const href = calendarEventHref(saved.id, calendarDate(saved.startTime) ?? composer.date, state.returnView);
            if (editing) journey.replace(href);
            else journey.open(href);
          }}
        />
      )}
      <AlertDialog open={deleteOpen && Boolean(selected) && !isSignedOut} onOpenChange={open => { if (!deleting) setDeleteOpen(open); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this event?</AlertDialogTitle>
            <AlertDialogDescription>{selected?.event.title} will be removed from your calendar.</AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <p className="text-sm text-destructive" role="alert">Calendar couldn’t confirm the deletion. Try again.</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={deleting} onClick={() => void deleteEvent()}>{deleting ? "Deleting…" : "Delete event"}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
