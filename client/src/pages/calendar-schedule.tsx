import { useAuth } from "@/hooks/use-auth";
import { calendarEventHref, calendarViewHref } from "@/lib/calendar-view";
import { JourneyLink, useJourneyNavigation, useJourneyScroll } from "@/lib/journey-navigation";
import { guidedCalendarSource } from "@shared/guided-calendar-outcome";
import { CalendarViewNav } from "@/components/calendar-view-nav";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Calendar,
  Clock,
  Search,
  Dumbbell,
  Utensils,
  Heart,
  CheckSquare,
  Brain,
  Sparkles,
  ChevronRight,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { calendarDate } from "@/lib/calendar-activity";
import { calendarQueryKey } from "@/lib/calendar-records";
import { apiRequest } from "@/lib/queryClient";
import type { CalendarEvent } from "@shared/schema";
import { format, parseISO, startOfToday } from "date-fns";
import { usePageMeta } from "@/hooks/use-page-meta";

const savedFilters = new Map<string, { search: string; type: string | null; past: boolean }>();

// ── Event type config (for filter chips + compact icon) ─────────────────────

const EVENT_TYPE_CONFIG: Record<string, { icon: typeof Calendar; color: string; label: string }> = {
  workout:   { icon: Dumbbell,      color: "bg-blue-500",    label: "Workout" },
  meal:      { icon: Utensils,      color: "bg-orange-500",  label: "Meal" },
  routine:   { icon: Heart,         color: "bg-purple-500",  label: "Routine" },
  event:     { icon: Calendar,      color: "bg-sky-500",     label: "Event" },
  task:      { icon: CheckSquare,   color: "bg-yellow-500",  label: "Task" },
  meditation:{ icon: Brain,         color: "bg-purple-600",  label: "Meditation" },
  spiritual: { icon: Sparkles,      color: "bg-pink-500",    label: "Spiritual" },
};

// ── Component ────────────────────────────────────────────────────────────────

export default function CalendarSchedulePage() {
  usePageMeta("Schedule", "View and manage your schedule.");
  const session = useAuth();
  return <ScheduleCatalog key={session.user?.id ?? "guest"} session={session} />;
}

function ScheduleCatalog({ session }: { session: ReturnType<typeof useAuth> }) {
  const { user, hasKnownSession, sessionUnavailable, refetch: refetchSession } = session;
  const journey = useJourneyNavigation();
  const scroll = useRef<HTMLDivElement>(null);
  const previous = user ? savedFilters.get(user.id) : undefined;
  const [searchQuery, setSearchQuery] = useState(previous?.search ?? "");
  const [filterType, setFilterType] = useState<string | null>(previous?.type ?? null);
  const [showPast, setShowPast] = useState(previous?.past ?? false);

  useEffect(() => {
    if (!user) return;
    savedFilters.delete(user.id);
    savedFilters.set(user.id, { search: searchQuery, type: filterType, past: showPast });
    const oldest = savedFilters.keys().next().value;
    if (savedFilters.size > 10 && oldest) savedFilters.delete(oldest);
  }, [user?.id, searchQuery, filterType, showPast]);

  const { data: events, isPending, isError, refetch, fetchStatus } = useQuery<CalendarEvent[]>({
    queryKey: calendarQueryKey,
    queryFn: async () => (await apiRequest("GET", "/api/calendar")).json(),
    enabled: Boolean(user),
    retry: false,
  });
  useJourneyScroll("calendar-catalog:" + (user?.id ?? "guest"), scroll, !user || !isPending);

  const today = startOfToday();

  const allEvents = user ? (events ?? []).filter(event => event.userId === user.id) : [];
  const datedEvents = allEvents.flatMap(event => {
    const date = calendarDate(event.startTime);
    return date ? [{ event, date }] : [];
  });
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  const filteredEvents = datedEvents
    .filter(({ event, date }) => {
      if (searchQuery && !event.title.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      if (filterType && event.eventType !== filterType) return false;
      if (!showPast) {
        if (date < today) return false;
      }
      return true;
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  const groupedEvents: Record<string, CalendarEvent[]> = {};
  filteredEvents.forEach(({ event, date }) => {
    const dateKey = format(date, "yyyy-MM-dd");
    if (!groupedEvents[dateKey]) groupedEvents[dateKey] = [];
    groupedEvents[dateKey].push(event);
  });

  return (
    <div className="flex flex-col h-full bg-background">
      <PageHeader title="Calendar" backPath={calendarViewHref("events")} replaceBack backLabel="Back to calendar" />
      <div className="px-4 py-2"><CalendarViewNav active="events"/></div>

      {/* DW opening line */}
      {user && !isError && !isPending && (() => {
        const todayKey = format(startOfToday(), "yyyy-MM-dd");
        const todayEvents = datedEvents.filter(
          ({ date }) => format(date, "yyyy-MM-dd") === todayKey,
        );
        let line = "Your schedule is a map of what you value — keep it honest.";
        if (todayEvents.length > 0) line = `${todayEvents.length} saved event${todayEvents.length !== 1 ? "s" : ""} today.`;
        else if (datedEvents.length > 0) line = "No saved events today.";
        return (
          <p className="text-sm text-muted-foreground italic px-5 pt-3 pb-1" data-testid="text-dw-line-calendar">{line}</p>
        );
      })()}

      <div ref={scroll} className="min-h-0 flex-1 overflow-y-auto">
        <div className="p-4 max-w-lg mx-auto space-y-4 pb-8">
          {!hasKnownSession ? <p role="status" className="text-sm">
            {sessionUnavailable ? <>Reconnect to verify your session. <Button variant="ghost" onClick={() => void refetchSession()}>Retry</Button></> : "Checking your account…"}
          </p> : !user ? <p className="text-sm">Sign in to see your saved events. <Link className="underline" href={"/login?" + new URLSearchParams({ returnTo: journey.address })}>Sign in</Link></p> : <>
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Search saved events"
              placeholder="Search events..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
              data-testid="input-search-events"
            />
          </div>

          {/* Filter chips */}
          <div className="flex gap-2 flex-wrap">
            <Button
              size="sm"
              variant={filterType === null ? "default" : "outline"}
              aria-pressed={filterType === null}
              onClick={() => setFilterType(null)}
              data-testid="filter-all"
            >
              All
            </Button>
            {Object.entries(EVENT_TYPE_CONFIG).map(([type, config]) => (
              <Button
                key={type}
                size="sm"
                variant={filterType === type ? "default" : "outline"}
                aria-pressed={filterType === type}
                onClick={() => setFilterType(filterType === type ? null : type)}
                className="gap-1"
                data-testid={`filter-${type}`}
              >
                <config.icon className="w-3 h-3" />
                {config.label}
              </Button>
            ))}
          </div>

          {/* Count + toggle past */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              {filteredEvents.length} event{filteredEvents.length !== 1 ? "s" : ""}
            </span>
            <Button
              size="sm"
              variant="ghost"
              aria-pressed={showPast}
              onClick={() => setShowPast(!showPast)}
              data-testid="button-toggle-past"
            >
              {showPast ? "Hide" : "Show"} past
            </Button>
          </div>

          {datedEvents.length < allEvents.length && <p role="status" className="text-sm text-muted-foreground">Some events have no valid date.</p>}

          {/* Events */}
          {isPending ? (
            <p role="status" className="text-sm text-muted-foreground">{fetchStatus === "paused" ? "Reconnect to load your saved events." : "Loading saved events…"}</p>
          ) : isError ? (
            <p role="status" className="text-sm text-muted-foreground">Calendar events are unavailable. <Button variant="ghost" onClick={() => void refetch()}>Try again</Button></p>
          ) : filteredEvents.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Calendar className="w-12 h-12 mx-auto mb-3 opacity-40" />
              <p className="mb-1 font-medium">No events found</p>
              <p className="text-sm">
                {searchQuery || filterType ? "Try adjusting your filters" : "Events you add will appear here"}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(groupedEvents).map(([dateKey, dayEvents]) => (
                <div key={dateKey} className="space-y-2">
                  <div className="flex items-center gap-2 sticky top-0 bg-background py-2 z-10">
                    <Badge variant="outline">{format(parseISO(dateKey), "EEE, MMM d")}</Badge>
                    <span className="text-xs text-muted-foreground">
                      {dayEvents.length} event{dayEvents.length !== 1 ? "s" : ""}
                    </span>
                  </div>

                  {dayEvents.map(event => {
                    const config = EVENT_TYPE_CONFIG[event.eventType || "event"];
                    const Icon = config?.icon || Calendar;
                    const start = calendarDate(event.startTime)!;
                    const end = calendarDate(event.endTime);
                    const source = guidedCalendarSource(event, zone);

                    return (
                      <JourneyLink
                        key={event.id}
                        className="block rounded-xl focus-visible:ring-2 focus-visible:ring-primary"
                        href={calendarEventHref(event.id, start, "events", source?.occurrenceStart, source?.timezone)}
                        data-testid={`card-event-${event.id}`}
                      >
                      <Card className="hover:shadow-md transition-shadow">
                        <CardContent className="p-4">
                          <div className="flex items-start gap-3">
                            {/* Color dot + icon */}
                            <div className={`w-10 h-10 rounded-xl ${config?.color || "bg-primary"} flex items-center justify-center shrink-0 mt-0.5`}>
                              <Icon className="w-5 h-5 text-white" />
                            </div>

                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-sm leading-snug">{event.title}</p>
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                                <Clock className="w-3 h-3" />
                                <span>
                                  {format(start, "h:mm a")}{end && " – " + format(end, "h:mm a")}
                                </span>
                              </div>
                              {event.description && (
                                <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2">{event.description}</p>
                              )}

                              <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary">Event details <ChevronRight className="size-3" aria-hidden="true" /></span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      </JourneyLink>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
          </>}
        </div>
      </div>

    </div>
  );
}
