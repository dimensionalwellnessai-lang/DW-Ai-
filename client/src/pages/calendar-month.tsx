import {JourneyPanel} from "@/components/journey";
import { useState, useEffect } from "react";
import type { ComponentType } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth,
  isSameDay, addMonths, subMonths, addDays, startOfWeek, endOfWeek,
  addWeeks, subWeeks, isToday, getHours,
} from "date-fns";
import type { CalendarEvent, CalendarEventTask } from "@shared/schema";
import { PageHeader } from "@/components/page-header";
import { CalendarViewNav } from "@/components/calendar-view-nav";
import { CalendarEventComposer } from "@/components/calendar-event-composer";
import { createCalendarEvent, calendarQueryKey } from "@/lib/calendar-records";
import { queryClient } from "@/lib/queryClient";
import { CalendarTogetherButton } from "@/components/calendar-together-button";
import { calendarActivityHref } from "@/lib/calendar-activity";
import { usePageMeta } from "@/hooks/use-page-meta";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import {
  ChevronLeft, ChevronRight, ChevronDown, Plus, Dumbbell, Utensils,
  Brain, Clock, Calendar, Sparkles, Check, Loader2, Link2, Copy, ExternalLink,
} from "lucide-react";
import { SiApple, SiGooglecalendar } from "react-icons/si";

type CalendarView = "day" | "week" | "month";

const EVENT_CONFIG: Record<string, { dot: string; pill: string; icon: ComponentType<{ className?: string }> }> = {
  workout:  { dot: "bg-green-500",  pill: "bg-green-500/15 border border-green-500/30 text-green-700 dark:text-green-300",  icon: Dumbbell },
  meal:     { dot: "bg-orange-500", pill: "bg-orange-500/15 border border-orange-500/30 text-orange-700 dark:text-orange-300", icon: Utensils },
  work:     { dot: "bg-violet-500", pill: "bg-violet-500/15 border border-violet-500/30 text-violet-700 dark:text-violet-300", icon: Brain },
  event:    { dot: "bg-blue-500",   pill: "bg-blue-500/15 border border-blue-500/30 text-blue-700 dark:text-blue-300",   icon: Calendar },
  routine:  { dot: "bg-purple-500", pill: "bg-purple-500/15 border border-purple-500/30 text-purple-700 dark:text-purple-300", icon: Sparkles },
};
const defaultConfig = EVENT_CONFIG.event;

const DIM_COLORS: Record<string, string> = {
  physical:      "text-emerald-600 bg-emerald-500/10",
  intellectual:  "text-violet-600 bg-violet-500/10",
  environmental: "text-sky-600 bg-sky-500/10",
  spiritual:     "text-indigo-600 bg-indigo-500/10",
  financial:     "text-amber-600 bg-amber-500/10",
  social:        "text-pink-600 bg-pink-500/10",
  emotional:     "text-rose-600 bg-rose-500/10",
};

function eventConfig(type?: string | null) {
  return EVENT_CONFIG[type ?? ""] ?? defaultConfig;
}

function formatTime(isoStr: string) {
  const d = new Date(isoStr);
  return format(d, "h:mm a");
}

// ─── Month View ──────────────────────────────────────────────────────────────
function MonthView({
  currentDate, events, onDayClick,
}: { currentDate: Date; events: CalendarEvent[]; onDayClick: (d: Date) => void }) {
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const paddingDays = Array(monthStart.getDay()).fill(null);

  const getEventsForDay = (day: Date) =>
    events.filter(e => isSameDay(new Date(e.startTime), day));

  return (
    <div>
      <div className="grid grid-cols-7 mb-1">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <div key={i} className="text-center text-xs font-medium text-muted-foreground py-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {paddingDays.map((_, i) => <div key={`p-${i}`} />)}
        {days.map(day => {
          const dayEvents = getEventsForDay(day);
          const isCurrentMonth = isSameMonth(day, currentDate);
          const isDayToday = isToday(day);
          return (
            <button
              key={day.toISOString()}
              onClick={() => onDayClick(day)}
              data-testid={`day-${format(day, "yyyy-MM-dd")}`}
              className={`
                flex flex-col items-center py-1.5 rounded-xl transition-all active:scale-95
                ${isDayToday ? "bg-primary text-primary-foreground" : isCurrentMonth ? "hover:bg-muted" : "opacity-30"}
              `}
            >
              <span className={`text-sm font-medium leading-none mb-1 ${isDayToday ? "text-primary-foreground" : "text-foreground"}`}>
                {format(day, "d")}
              </span>
              <div className="flex gap-0.5 justify-center flex-wrap min-h-[8px]">
                {dayEvents.slice(0, 3).map((e, i) => (
                  <span key={i} className={`w-1.5 h-1.5 rounded-full ${eventConfig(e.eventType).dot}`} />
                ))}
                {dayEvents.length > 3 && (
                  <span className="text-[9px] text-muted-foreground leading-none">+{dayEvents.length - 3}</span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Week View ───────────────────────────────────────────────────────────────
function WeekView({
  currentDate, events, onDayClick,
}: { currentDate: Date; events: CalendarEvent[]; onDayClick: (d: Date) => void }) {
  const weekStart = startOfWeek(currentDate);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const getEventsForDay = (day: Date) =>
    events.filter(e => isSameDay(new Date(e.startTime), day))
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  return (
    <div className="space-y-1">
      {/* Day headers */}
      <div className="grid grid-cols-7 gap-1 mb-2">
        {days.map(day => {
          const isDayToday = isToday(day);
          return (
            <button
              key={day.toISOString()}
              onClick={() => onDayClick(day)}
              className={`flex flex-col items-center py-2 rounded-xl transition-all ${isDayToday ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              <span className={`text-[10px] font-medium uppercase ${isDayToday ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                {format(day, "EEE")}
              </span>
              <span className={`text-sm font-semibold mt-0.5 ${isDayToday ? "text-primary-foreground" : "text-foreground"}`}>
                {format(day, "d")}
              </span>
            </button>
          );
        })}
      </div>

      {/* Events per day column */}
      <div className="grid grid-cols-7 gap-1 items-start">
        {days.map(day => {
          const dayEvents = getEventsForDay(day);
          return (
            <div key={day.toISOString()} className="space-y-1 min-h-[60px]">
              {dayEvents.map(evt => {
                const cfg = eventConfig(evt.eventType);
                return (
                  <div
                    key={evt.id}
                    onClick={() => onDayClick(day)}
                    className={`${cfg.pill} rounded-md px-1 py-0.5 cursor-pointer text-[10px] font-medium leading-tight truncate`}
                  >
                    {format(new Date(evt.startTime), "h:mma")}
                    <br />
                    <span className="opacity-90">{evt.title}</span>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Day View ────────────────────────────────────────────────────────────────
function DayView({ currentDate, events, onEvent }: { currentDate: Date; events: CalendarEvent[]; onEvent: (event: CalendarEvent) => void }) {
  const dayEvents = events
    .filter(e => isSameDay(new Date(e.startTime), currentDate))
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  if (dayEvents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <Calendar className="w-10 h-10 text-muted-foreground/40 mb-3" />
        <p className="text-sm text-muted-foreground">Nothing scheduled</p>
        <p className="text-xs text-muted-foreground/60 mt-1">Tap + to add an event</p>
      </div>
    );
  }

  const hours = Array.from({ length: 24 }, (_, i) => i);
  const firstEvent = dayEvents[0];
  const firstHour = Math.max(0, getHours(new Date(firstEvent.startTime)) - 1);

  return (
    <div className="space-y-0">
      {hours.filter(h => h >= firstHour).map(hour => {
        const hourEvents = dayEvents.filter(e => getHours(new Date(e.startTime)) === hour);
        return (
          <div key={hour} className="flex gap-3 min-h-[52px]">
            <span className="w-10 text-right text-xs text-muted-foreground pt-1 shrink-0">
              {hour === 0 ? "12 AM" : hour < 12 ? `${hour} AM` : hour === 12 ? "12 PM" : `${hour - 12} PM`}
            </span>
            <div className="flex-1 border-t border-border/40 pt-1 space-y-1">
              {hourEvents.map(evt => {
                const cfg = eventConfig(evt.eventType);
                const Icon = cfg.icon;
                const dim = evt.dimensionTags?.[0];
                return (
                  <button type="button" key={evt.id} onClick={() => onEvent(evt)} className={`${cfg.pill} w-full text-left rounded-lg px-3 py-2 flex items-start gap-2`}>
                    <Icon className="w-3.5 h-3.5 mt-0.5 shrink-0 opacity-70" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold truncate">{evt.title}</p>
                      <p className="text-[10px] opacity-70 mt-0.5">
                        {formatTime(evt.startTime)} – {evt.endTime ? formatTime(evt.endTime) : "–"}
                      </p>
                    </div>
                    {dim && (
                      <Badge variant="outline" className={`text-[9px] shrink-0 ${DIM_COLORS[dim] ?? ""}`}>
                        {dim}
                      </Badge>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Event Tasks (loaded lazily when an event is expanded) ───────────────────
function EventTasksSection({ eventId }: { eventId: string }) {
  const { data: tasks = [], isLoading, isError, refetch } = useQuery<CalendarEventTask[]>({
    queryKey: ["/api/calendar", eventId, "tasks"],
    queryFn: async () => (await apiRequest("GET", `/api/calendar/${eventId}/tasks`)).json(),
  });

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-2 opacity-50">
        <Loader2 className="w-3 h-3 animate-spin" />
        <span className="text-xs">Loading steps…</span>
      </div>
    );
  }
  if (isError) return <p role="status" className="text-xs">Couldn’t load tasks. <button type="button" className="underline" onClick={() => void refetch()}>Retry</button></p>;
  if (tasks.length === 0) {
    return <p className="text-xs opacity-50 py-2">No steps recorded for this block.</p>;
  }
  return (
    <ul className="mt-2 space-y-1.5">
      {tasks.map((task, i) => (
        <li key={task.id} className="flex items-start gap-2">
          <div className="mt-0.5 w-4 h-4 rounded-full border border-current/25 flex items-center justify-center shrink-0">
            {task.isCompleted
              ? <Check className="w-2.5 h-2.5 opacity-70" />
              : <span className="text-[9px] font-bold opacity-40">{i + 1}</span>
            }
          </div>
          <span className="text-xs opacity-80 leading-snug">{task.title}</span>
        </li>
      ))}
    </ul>
  );
}

// ─── Day Sheet ───────────────────────────────────────────────────────────────
function DaySheet({
  date, events, navigate, onClose, onEdit, initialEventId,
}: { date: Date; events: CalendarEvent[]; navigate: (path: string) => void; onClose: () => void; onEdit: (event: CalendarEvent) => void; initialEventId: string | null }) {
  const [expandedId, setExpandedId] = useState<string | null>(initialEventId);

  return (
    <>
      <SheetHeader className="px-4 pt-2 pb-3 border-b shrink-0">
        <SheetTitle className="text-left">{format(date, "EEEE, MMMM d")}</SheetTitle>
        <SheetDescription className="text-left text-xs text-muted-foreground">
          {events.length === 0 ? "No events scheduled" : `${events.length} event${events.length === 1 ? "" : "s"} · Tap any to see steps`}
        </SheetDescription>
      </SheetHeader>

      {/* iOS-compatible scroll: native overflow-y-auto with -webkit touch */}
      <div
        className="px-4 py-3 space-y-2"
        style={{
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          maxHeight: "calc(75vh - 72px)",
        }}
      >
        {events.length === 0 ? (
          <div className="py-10 text-center">
            <Calendar className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">Nothing scheduled for this day.</p>
            <p className="text-xs text-muted-foreground/50 mt-1">Re-import your life system to populate your schedule.</p>
          </div>
        ) : (
          events.map(evt => {
            const cfg = eventConfig(evt.eventType);
            const Icon = cfg.icon;
            const dim = evt.dimensionTags?.[0];
            const activityHref = calendarActivityHref(evt);
            const isExpanded = expandedId === String(evt.id);
            return (
              <div
                key={evt.id}
                className={`${cfg.pill} rounded-xl overflow-hidden transition-all`}
                data-testid={`event-card-${evt.id}`}
              >
                {/* Tap row — toggles expanded steps */}
                <button
                  className="w-full text-left px-4 py-3 flex items-start gap-3"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedId(isExpanded ? null : String(evt.id))}
                >
                  <div className="mt-0.5 shrink-0">
                    <Icon className="w-4 h-4 opacity-70" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold leading-snug">{evt.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Clock className="w-3 h-3 opacity-60 shrink-0" />
                      <span className="text-xs opacity-70">
                        {formatTime(evt.startTime)}{evt.endTime ? ` – ${formatTime(evt.endTime)}` : ""}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {dim && (
                      <Badge variant="outline" className={`text-[10px] ${DIM_COLORS[dim] ?? ""}`}>
                        {dim}
                      </Badge>
                    )}
                    <ChevronDown className={`w-3.5 h-3.5 opacity-40 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
                  </div>
                </button>

                {/* Expanded: show bullet-point steps + optional nav link */}
                {isExpanded && (
                  <div className="px-4 pb-3 border-t border-black/[0.06] dark:border-white/[0.06]">
                    <EventTasksSection eventId={String(evt.id)} />
                    <CalendarTogetherButton event={evt} onOpen={onClose} />
                    <Button variant="ghost" size="sm" onClick={() => onEdit(evt)}>Edit event</Button>
                    {activityHref && (
                      <button
                        className="mt-3 flex items-center gap-1 text-xs font-medium opacity-60 hover:opacity-100 transition-opacity"
                        onClick={() => { onClose(); navigate(activityHref); }}
                        data-testid={`event-nav-${evt.id}`}
                      >
                        Open in section
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
        {/* Bottom padding so last item clears the rounded sheet edge */}
        <div className="h-4" />
      </div>
    </>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function CalendarMonthPage() {
  usePageMeta("Calendar", "Plan your month and schedule wellness activities.");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [view, setView] = useState<CalendarView>("month");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [composer, setComposer] = useState<{ date: Date; event?: CalendarEvent } | null>(null);
  const [initialEventId, setInitialEventId] = useState<string | null>(null);

  const subscription = useQuery<{ url: string }>({
    queryKey: ["/api/calendar/ical-token", user?.id],
    queryFn: async () => (await apiRequest("GET", "/api/calendar/ical-token")).json(),
    enabled: subscribeOpen && !!user,
    retry: false,
  });
  const google = useQuery<{ available: boolean; connected: boolean; hasSourceSnapshot: boolean }>({
    queryKey: ["/api/life-os/calendar", user?.id],
    queryFn: async () => (await apiRequest("GET", "/api/life-os/calendar")).json(),
    enabled: subscribeOpen && !!user,
    retry: false,
  });
  const icalData = subscription.data;

  // Honor ?view=day|week|month in the URL (e.g. from the Home "Now" card pills)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get("view");
    if (v === "day" || v === "week" || v === "month") {
      setView(v);
      if (v === "day") setCurrentDate(new Date());
    }
  }, []);

  const { data: events = [], isLoading, isError, refetch } = useQuery<CalendarEvent[]>({ queryKey: calendarQueryKey });
  const showSavedEvent = (event: CalendarEvent) => {
    const date = new Date(event.startTime);
    setComposer(null);
    setCurrentDate(date);
    setSelectedDate(date);
    setInitialEventId(event.id);
    setSheetOpen(true);
  };

  const getEventsForDay = (day: Date) =>
    events
      .filter(e => isSameDay(new Date(e.startTime), day))
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  const handleDayClick = (day: Date) => {
    if (view === "day") return;
    setInitialEventId(null);
    setSelectedDate(day);
    setSheetOpen(true);
  };

  const goBack = () => {
    if (view === "month") setCurrentDate(prev => subMonths(prev, 1));
    else if (view === "week") setCurrentDate(prev => subWeeks(prev, 1));
    else setCurrentDate(prev => addDays(prev, -1));
  };
  const goForward = () => {
    if (view === "month") setCurrentDate(prev => addMonths(prev, 1));
    else if (view === "week") setCurrentDate(prev => addWeeks(prev, 1));
    else setCurrentDate(prev => addDays(prev, 1));
  };

  const headerLabel =
    view === "month" ? format(currentDate, "MMMM yyyy") :
    view === "week"  ? `${format(startOfWeek(currentDate), "MMM d")} – ${format(endOfWeek(currentDate), "MMM d")}` :
    format(currentDate, "EEE, MMM d");

  return (
    <div className="flex flex-col h-full bg-background">
      <PageHeader
        title="Calendar"
        rightContent={
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setSubscribeOpen(true)}
              data-testid="button-subscribe-calendar"
              aria-label="Calendar connections"
              title="Calendar connections"
            >
              <Link2 className="w-5 h-5" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setComposer({ date: selectedDate ?? (view === "month" && isSameMonth(currentDate, new Date()) ? new Date() : currentDate) })}
              data-testid="button-add-event"
              aria-label="Add event"
            >
              <Plus className="w-5 h-5" />
            </Button>
          </div>
        }
      />

        <JourneyPanel compact/>
      {/* ── Subscribe / Sync Sheet ── */}
      <Sheet open={subscribeOpen} onOpenChange={setSubscribeOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl pb-8">
          <SheetHeader className="mb-4">
            <SheetTitle className="flex items-center gap-2">
              <Link2 className="w-4 h-4" /> Calendar connections
            </SheetTitle>
            <SheetDescription>
              Choose how DWAI shares or reads calendar events.
            </SheetDescription>
          </SheetHeader>

          {!user ? <p className="text-sm">Sign in to connect calendars or use a subscription link.</p> : (
            <div className="space-y-6">
              <section className="space-y-3" aria-label="Subscribe to DWAI events">
                <h3 className="text-sm font-semibold">Show DWAI events in Apple or Google Calendar</h3>
                <p className="text-sm text-muted-foreground">
                  A read-only subscription shows events from DWAI in your other calendar. That calendar controls when it refreshes.
                </p>
                {icalData?.url ? (
                  <div className="space-y-4">
                    {/* URL display */}
                    <div className="bg-muted rounded-xl px-3 py-2.5 flex items-center gap-2">
                      <p className="flex-1 text-xs text-muted-foreground font-mono truncate" data-testid="text-ical-url">
                        {icalData.url}
                      </p>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="shrink-0 h-7 px-2"
                        data-testid="button-copy-ical-url"
                        aria-label="Copy subscription link"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(icalData.url);
                            toast({ title: "Copied", description: "Paste this URL into Apple or Google Calendar." });
                          } catch {
                            toast({ title: "Could not copy the link", description: "Select and copy it directly.", variant: "destructive" });
                          }
                        }}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                    </div>

                    {/* Quick-action buttons */}
                    <div className="grid grid-cols-2 gap-3">
                      <a
                        href={`webcal://${icalData.url.replace(/^https?:\/\//, "")}`}
                        className="flex items-center gap-2 justify-center px-4 py-3 rounded-xl bg-card border border-border/60 hover:border-border transition-all"
                        data-testid="link-apple-calendar"
                      >
                        <SiApple className="w-4 h-4" />
                        <span className="text-sm font-medium">Apple Calendar</span>
                      </a>
                      <a
                        href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(icalData.url)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 justify-center px-4 py-3 rounded-xl bg-card border border-border/60 hover:border-border transition-all"
                        data-testid="link-google-calendar"
                      >
                        <SiGooglecalendar className="w-4 h-4 text-blue-500" />
                        <span className="text-sm font-medium">Google Calendar</span>
                      </a>
                    </div>

                    <p className="text-[11px] text-muted-foreground text-center px-2">
                      Anyone with this link can read the events and descriptions in the feed. Share it only with your calendar app.
                    </p>
                  </div>
                ) : subscription.isError ? (
                  <div className="space-y-2">
                    <p role="status" className="text-sm">Could not load your subscription link.</p>
                    <Button size="sm" variant="outline" onClick={() => void subscription.refetch()}>Retry subscription link</Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground" role="status">
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading subscription link…
                  </div>
                )}
              </section>
              <section className="space-y-3 border-t pt-4" aria-label="Read Google Calendar in DWAI">
                <h3 className="text-sm font-semibold">Read Google Calendar events in DWAI</h3>
                <p className="text-sm text-muted-foreground">DWAI can read selected Google calendars for your private agenda. Changes are made in the original calendar.</p>
                {google.isError ? (
                  <Button size="sm" variant="outline" onClick={() => void google.refetch()}>Retry Google connection status</Button>
                ) : google.isPending ? (
                  <p className="text-sm text-muted-foreground" role="status">Checking Google connection status…</p>
                ) : (
                  <p className="text-sm" role="status">
                    {google.data.connected && google.data.available ? "Google is connected. Review your selection and refresh status in calendar setup."
                      : !google.data.available ? "This server has not enabled Google calendar reads."
                      : !google.data.hasSourceSnapshot ? "Reading event details requires an approved private Life OS calendar snapshot."
                      : "Your calendar snapshot is ready to connect."}
                  </p>
                )}
                <Button asChild size="sm" variant="outline">
                  <Link href="/my-plan?view=learning" onClick={() => setSubscribeOpen(false)}>Open calendar setup</Link>
                </Button>
              </section>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* View toggle + nav */}
      <div className="px-4 py-2 flex items-center justify-between gap-2 border-b border-border/40">
        {/* Shared Day | Week | Month switcher — ties the three calendar
            surfaces together. Day/Week route to the dedicated schedule
            pages (which keep their full editing feature set); Month stays
            here. Deep links like /calendar?view=day still render the
            internal day/week view below for back-compat. */}
        <CalendarViewNav active={view} />

        {/* Month/Week/Day nav */}
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={goBack} data-testid="button-prev">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-xs font-medium text-muted-foreground min-w-[100px] text-center">{headerLabel}</span>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={goForward} data-testid="button-next">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Calendar body */}
      <ScrollArea className="flex-1">
        <div className="px-3 py-3">
          {isLoading && <p role="status" className="p-3 text-sm text-muted-foreground">Loading Calendar…</p>}
          {isError && <div role="alert" className="flex items-center justify-between gap-2 p-3 text-sm">Calendar couldn’t refresh.<Button variant="outline" size="sm" onClick={() => void refetch()}>Retry</Button></div>}
          {!isLoading && (!isError || events.length > 0) && view === "month" && (
            <MonthView currentDate={currentDate} events={events} onDayClick={handleDayClick} />
          )}
          {view === "week" && (
            <WeekView currentDate={currentDate} events={events} onDayClick={handleDayClick} />
          )}
          {view === "day" && (
            <DayView currentDate={currentDate} events={events} onEvent={showSavedEvent} />
          )}
        </div>
      </ScrollArea>

      <Link href="/calendar/manage" className="mx-4 mb-2 self-start text-sm underline">Calendar tools and imports</Link>
      {composer && (
        <CalendarEventComposer
          date={composer.date}
          event={composer.event}
          onClose={() => setComposer(null)}
          onSave={async (draft, requestId) => {
            const saved = composer.event
              ? await (await apiRequest("PATCH", `/api/calendar/${composer.event.id}`, draft)).json() as CalendarEvent
              : await createCalendarEvent(draft, requestId, user?.id);
            if (composer.event) await queryClient.invalidateQueries({ queryKey: calendarQueryKey });
            showSavedEvent(saved);
          }}
        />
      )}

      {/* Day events bottom sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl p-0 max-h-[80vh]">
          {selectedDate && (
            <DaySheet
              key={format(selectedDate, "yyyy-MM-dd") + (initialEventId ?? "")}
              date={selectedDate}
              events={getEventsForDay(selectedDate)}
              initialEventId={initialEventId}
              onEdit={event => {
                setSheetOpen(false);
                setComposer({ date: new Date(event.startTime), event });
              }}
              navigate={navigate}
              onClose={() => setSheetOpen(false)}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
