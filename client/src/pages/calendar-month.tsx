import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useSearch } from "wouter";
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
import { calendarDetails, calendarQueryKey, createCalendarEvent, rememberCalendarEvent } from "@/lib/calendar-records";
import { calendarEventHref, calendarViewHref, readCalendarView } from "@/lib/calendar-view";
import { usePageMeta } from "@/hooks/use-page-meta";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";

type ScheduledEvent = { event: CalendarEvent; start: Date | null; end: Date | null };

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
                  type="button"
                  aria-label={"Open event: " + row.event.title}
                  onClick={() => onOpen(row)}
                  className="flex w-full min-h-14 items-center gap-3 px-1 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className="w-[5.2rem] shrink-0 text-xs text-muted-foreground tabular-nums">
                    {row.start && groupFrom && row.start < groupFrom ? "Continues" : eventTime(row)}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5 border-s border-primary/35 ps-3 text-sm">
                    <span className="break-words font-medium">{row.event.title}</span>
                    {eventLabels[row.event.eventType ?? ""] && (
                      <span className="text-xs text-muted-foreground">{eventLabels[row.event.eventType ?? ""]}</span>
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
  if (tasks.isPending) return <p role="status" className="text-sm text-muted-foreground">Loading event steps…</p>;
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
  const [, navigate] = useLocation();
  const search = useSearch();
  const today = new Date();
  const state = readCalendarView(search, today);
  const { user } = useAuth();
  const [connectionsOpen, setConnectionsOpen] = useState(false);
  const [composer, setComposer] = useState<{ date: Date; event?: CalendarEvent } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const [searchEvents, setSearchEvents] = useState("");
  const scroll = useRef<HTMLDivElement>(null);
  const eventHeading = useRef<HTMLHeadingElement>(null);

  const events = useQuery<CalendarEvent[]>({ queryKey: calendarQueryKey, enabled: Boolean(user), retry: false });
  const rows = useMemo<ScheduledEvent[]>(() => (events.data ?? [])
    .map(event => ({ event, start: calendarDate(event.startTime), end: calendarDate(event.endTime) }))
    .sort((a, b) => (a.start?.getTime() ?? Infinity) - (b.start?.getTime() ?? Infinity) || a.event.id.localeCompare(b.event.id)), [events.data]);
  const selected = rows.find(row => row.event.id === state.eventId);
  const isSignedOut = !user || (events.error instanceof Error && events.error.message.startsWith("401"));
  const dateKey = format(state.date, "yyyy-MM-dd");
  const returnPath = calendarViewHref(state.returnView, state.date);
  const calendarPath = state.showingEvent && state.eventId
    ? calendarEventHref(state.eventId, state.date, state.returnView)
    : calendarViewHref(state.view, state.date);
  const go = (path: string) => navigate(path, { replace: true });

  useEffect(() => { if (scroll.current) scroll.current.scrollTop = 0; }, [state.view, state.showingEvent, state.eventId, dateKey]);
  const selectedId = selected?.event.id;
  useEffect(() => {
    if (state.showingEvent && selectedId) eventHeading.current?.focus({ preventScroll: true });
  }, [state.showingEvent, selectedId]);

  const dayStart = startOfDay(state.date);
  const firstDay = state.view === "week" ? startOfWeek(state.date) : dayStart;
  const lastDay = addDays(firstDay, state.view === "week" ? 7 : 1);
  const visible = state.view === "events"
    ? rows.filter(row => row.event.title.toLocaleLowerCase().includes(searchEvents.trim().toLocaleLowerCase()))
    : state.view === "agenda"
      ? rows.filter(row => row.start && (row.start >= dayStart || (row.end && row.end > dayStart)))
      : rows.filter(row => overlaps(row, firstDay, lastDay));
  const periodLabel = state.view === "month"
    ? format(state.date, "MMMM yyyy")
    : state.view === "week"
      ? format(firstDay, "MMM d") + " – " + format(endOfWeek(state.date), "MMM d")
      : format(state.date, "EEE, MMM d");

  function movePeriod(direction: number) {
    const next = state.view === "month" ? addMonths(state.date, direction)
      : state.view === "week" ? addWeeks(state.date, direction)
      : addDays(state.date, direction);
    go(calendarViewHref(state.view, next));
  }

  function openEvent(row: ScheduledEvent) {
    go(calendarEventHref(row.event.id, state.date, state.view));
  }

  const addEvent = () => setComposer({ date: selected?.start ?? state.date });
  const showPeriod = state.view === "day" || state.view === "week" || state.view === "month";
  const showGrid = state.view === "month" || state.view === "week";
  const owner = user?.id;
  const location = selected ? calendarDetails(selected.event.linkedMeta).location : null;
  const dimension = selected?.event.dimensionTags?.[0];

  async function deleteEvent() {
    if (!selected || deleting) return;
    setDeleting(true);
    setDeleteError(false);
    try {
      await apiRequest("DELETE", "/api/calendar/" + encodeURIComponent(selected.event.id));
      queryClient.setQueryData<CalendarEvent[]>(calendarQueryKey, current => current?.filter(event => event.id !== selected.event.id));
      void queryClient.invalidateQueries({ queryKey: calendarQueryKey });
      setDeleteOpen(false);
      go(returnPath);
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
        backLabel="Back to calendar"
        rightContent={!isSignedOut && (
          <div className="flex items-center gap-1">
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-11" aria-label="Calendar options" data-testid="calendar-options">
                  <Ellipsis className="size-5" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem className="min-h-11" onSelect={() => setConnectionsOpen(true)}>Calendar connections</DropdownMenuItem>
                <DropdownMenuItem className="min-h-11" onSelect={() => go("/calendar/manage?" + new URLSearchParams({ returnTo: calendarPath }))}>Calendar tools and imports</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="ghost" size="icon" className="size-11" onClick={addEvent} aria-label="Add event" data-testid="button-add-event">
              <Plus className="size-5" aria-hidden="true" />
            </Button>
          </div>
        )}
      />
      <CalendarViewNav active={state.view} panelId="calendar-panel" onChange={view => go(calendarViewHref(view, state.date))} />
      <div ref={scroll} id="calendar-panel" role="tabpanel" aria-labelledby={"calendar-tab-" + state.view} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[18px] pb-5">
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
                    <div className="space-y-1">
                      <h2 ref={eventHeading} tabIndex={-1} className="break-words text-2xl font-medium focus:outline-none">{selected.event.title}</h2>
                      <p className="text-sm text-muted-foreground">{selected.start && format(selected.start, "EEEE, MMMM d") + " · "}{eventTime(selected)}</p>
                      {dimension && <p className="text-xs capitalize text-muted-foreground">{dimension}</p>}
                    </div>
                    {location && <p className="text-sm">{location}</p>}
                    {selected.event.description && <p className="whitespace-pre-wrap break-words text-sm">{selected.event.description}</p>}
                    <EventTasks eventId={selected.event.id} />
                    <div className="flex flex-wrap items-center gap-2">
                      <CalendarTogetherButton event={selected.event} />
                      <Button variant="outline" className="min-h-11" onClick={() => setComposer({ date: selected.start ?? state.date, event: selected.event })}>Edit event</Button>
                      <Button variant="ghost" asChild className="min-h-11">
                        <Link href={"/talk?" + new URLSearchParams({ calendarEvent: selected.event.id })}>Talk to DW about this event</Link>
                      </Button>
                      {calendarActivityHref(selected.event) && <Button variant="ghost" asChild className="min-h-11"><Link href={calendarActivityHref(selected.event)!}>Open related plan</Link></Button>}
                    </div>
                    <Button variant="ghost" className="min-h-11 px-0 text-destructive" onClick={() => { setDeleteError(false); setDeleteOpen(true); }}>Delete event</Button>
                  </article>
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
                  {showPeriod && <div className="flex items-center justify-between gap-1 py-2">
                    <Button size="icon" variant="ghost" className="size-11" aria-label={"Previous " + state.view} onClick={() => movePeriod(-1)}><ChevronLeft className="size-4" aria-hidden="true" /></Button>
                    <span className="text-center text-sm font-medium" aria-live="polite">{periodLabel}</span>
                    <Button size="icon" variant="ghost" className="size-11" aria-label={"Next " + state.view} onClick={() => movePeriod(1)}><ChevronRight className="size-4" aria-hidden="true" /></Button>
                    <Button variant="ghost" className="min-h-11 px-2 text-xs" onClick={() => go(calendarViewHref(state.view, today))}>Today</Button>
                  </div>}
                  {showGrid && <DateGrid date={state.date} rows={rows} week={state.view === "week"} onSelect={day => go(calendarViewHref(state.view === "week" ? "day" : "month", day))} />}
                  {state.view === "agenda" && !isToday(state.date) && <div className="flex items-center justify-between border-b border-border/60 py-1">
                    <span className="text-xs text-muted-foreground">From {format(state.date, "MMM d")}</span>
                    <Button variant="ghost" className="min-h-11 text-xs" onClick={() => go(calendarViewHref("agenda", today))}>Today</Button>
                  </div>}
                  {state.view === "events" && rows.length > 0 && <Input className="my-3 min-h-11" type="search" aria-label="Search calendar events" placeholder="Search events" value={searchEvents} onChange={e => setSearchEvents(e.target.value)} />}
                  <div className="pt-3">
                    {visible.length > 0 ? (
                      <EventList rows={visible} groupFrom={state.view === "events" ? undefined : firstDay} onOpen={openEvent} />
                    ) : events.isError ? null : (
                      <CalendarMessage
                        title={state.view === "events" && searchEvents ? "No matching events" : "No events scheduled"}
                        description={state.view === "events" && searchEvents ? "Try a different search." : "Add an event when you’re ready."}
                      >
                        {!(state.view === "events" && searchEvents) && <Button variant="outline" className="min-h-11" onClick={addEvent}>Add an event</Button>}
                      </CalendarMessage>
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
            go(calendarEventHref(saved.id, calendarDate(saved.startTime) ?? composer.date, state.returnView));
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
