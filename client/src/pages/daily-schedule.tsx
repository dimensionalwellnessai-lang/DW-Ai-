import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import { CalendarViewNav } from "@/components/calendar-view-nav";
import { CalendarTogetherButton } from "@/components/calendar-together-button";
import { calendarActivityHref, calendarDate, calendarDayHref } from "@/lib/calendar-activity";
import { addDays, format, isSameDay } from "date-fns";
import { 
  Calendar,
  Clock,
  Sun,
  Moon,
  Utensils,
  Dumbbell,
  Plus,
  ChevronRight,
  Sparkles,
  Edit,
  Trash2,
  LayoutList,
  Grid3X3,
} from "lucide-react";
import { useLocation, Link, useSearch } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useSystemPreferences, useScheduleEvents } from "@/hooks/use-systems-data";
import { type ScheduleEvent, type SystemType } from "@/lib/guest-storage";
import type { CalendarEvent } from "@shared/schema";
import { usePageMeta } from "@/hooks/use-page-meta";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const SYSTEM_INFO: Record<SystemType, { name: string; icon: typeof Sun; route: string; color: string }> = {
  wake_up: { name: "Morning Anchor", icon: Sun, route: "/systems/wake-up", color: "text-amber-500" },
  meals: { name: "Nourishment", icon: Utensils, route: "/meal-prep", color: "text-emerald-500" },
  meal_prep: { name: "Meal Prep", icon: Utensils, route: "/meal-prep", color: "text-emerald-500" },
  training: { name: "Movement", icon: Dumbbell, route: "/systems/training", color: "text-blue-500" },
  wind_down: { name: "Wind Down", icon: Moon, route: "/systems/wind-down", color: "text-indigo-500" },
  meditation: { name: "Meditation", icon: Sparkles, route: "/spiritual", color: "text-purple-500" },
  spiritual: { name: "Spiritual", icon: Sparkles, route: "/spiritual", color: "text-pink-500" },
};

const LINKED_TYPE_ICONS: Record<string, typeof Dumbbell> = {
  workout: Dumbbell,
  meal: Utensils,
  routine: Sparkles,
  meditation: Sparkles,
  none: Calendar,
};

const LINKED_TYPE_COLORS: Record<string, string> = {
  workout: "text-blue-500",
  meal: "text-emerald-500",
  routine: "text-purple-500",
  meditation: "text-pink-500",
  none: "text-muted-foreground",
};

function formatTime12Hour(time24: string): string {
  if (!time24) return "";
  const [hours, minutes] = time24.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const hours12 = hours % 12 || 12;
  return `${hours12}:${minutes.toString().padStart(2, "0")} ${period}`;
}

interface DisplayScheduleEvent {
  id: string;
  title: string;
  description?: string | null;
  startTime: string;
  endTime?: string | null;
  linkedType?: string | null;
  linkedId?: string | null;
  linkedRoute?: string | null;
  systemType?: SystemType | null;
  isRecurring?: boolean | null;
  scheduledTime: string;
  source: "db" | "local";
}

const VIEW_MODE_KEY = "dw:schedule:viewMode";

type ViewMode = "timeline" | "block";

function loadViewMode(): ViewMode {
  try {
    const v = localStorage.getItem(VIEW_MODE_KEY);
    if (v === "block") return "block";
  } catch {}
  return "timeline";
}

export default function DailySchedulePage() {
  usePageMeta("Calendar", "Your full day schedule and plan.");
  const [, setLocation] = useLocation();
  const searchParams = useSearch();
  const params = new URLSearchParams(searchParams);
  const selectedId = params.get("selected");
  const dayParam = params.get("day");
  const today = new Date();
  const oldWeekday = dayParam === null ? today.getDay() : Number(dayParam);
  const { data: dbEvents = [], isLoading: dbEventsLoading } = useQuery<CalendarEvent[]>({
    queryKey: ["/api/calendar"],
  });
  const linkedEvent = selectedId
    ? dbEvents.find(event => event.id === selectedId) ?? dbEvents.find(event => event.linkedId === selectedId)
    : undefined;
  const linkedEventId = linkedEvent?.id;
  const selectedDate = calendarDate(linkedEvent?.startTime ?? "")
    ?? calendarDate(params.get("date") ?? "") ?? (
    Number.isInteger(oldWeekday) && oldWeekday >= 0 && oldWeekday < DAYS.length
      ? addDays(today, oldWeekday - today.getDay())
      : today
  );
  const selectedDay = selectedDate.getDay();
  const { toast } = useToast();
  const [viewMode, setViewMode] = useState<ViewMode>(loadViewMode);
  const [addEventOpen, setAddEventOpen] = useState(false);
  const [eventDetailOpen, setEventDetailOpen] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const selectedEvent = dbEvents.find(event => event.id === selectedEventId);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [newEvent, setNewEvent] = useState({
    title: "",
    scheduledTime: "09:00",
    endTime: "",
    systemType: "" as SystemType | "",
    notes: "",
  });
  
  const { prefs, isLoading: prefsLoading, isSystemEnabled: checkSystemEnabled } = useSystemPreferences();
  const { events: localEvents, isLoading: eventsLoading, createEvent } = useScheduleEvents(selectedDay);
  
  useEffect(() => {
    if (!linkedEventId) return;
    setSelectedEventId(linkedEventId);
    setEventDetailOpen(true);
    setHighlightedId(linkedEventId);
    const timer = setTimeout(() => setHighlightedId(null), 3000);
    return () => clearTimeout(timer);
  }, [linkedEventId]);

  const deleteEventMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/calendar/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/calendar"] });
      toast({ title: "Event deleted" });
      setEventDetailOpen(false);
      setSelectedEventId(null);
    },
  });

  const dayEvents = dbEvents.filter(event => {
    const date = calendarDate(event.startTime);
    return date ? isSameDay(date, selectedDate) : /^\d{1,2}:\d{2}$/.test(event.startTime);
  });

  const displayTime = (value: string) => {
    const date = calendarDate(value);
    return date ? format(date, "HH:mm") : value;
  };

  const allEvents: DisplayScheduleEvent[] = [
    ...dayEvents.map(e => ({
      id: e.id,
      title: e.title,
      description: e.description,
      startTime: e.startTime,
      endTime: e.endTime ? displayTime(e.endTime) : null,
      linkedType: e.linkedType,
      linkedId: e.linkedId,
      linkedRoute: e.linkedRoute,
      isRecurring: e.isRecurring,
      source: "db" as const,
      scheduledTime: displayTime(e.startTime).padStart(5, "0"),
    })),
    ...localEvents.map(e => ({
      id: e.id,
      title: e.title,
      description: e.notes || "",
      startTime: e.scheduledTime,
      endTime: e.endTime || "",
      linkedType: e.systemType || "none",
      linkedRoute: e.systemReference || null,
      systemType: e.systemType,
      source: "local" as const,
      scheduledTime: e.scheduledTime,
    })),
  ].sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

  const handleAddEvent = () => {
    if (!newEvent.title || !newEvent.scheduledTime) return;
    
    createEvent({
      title: newEvent.title,
      scheduledTime: newEvent.scheduledTime,
      endTime: newEvent.endTime || null,
      dayOfWeek: selectedDay,
      systemReference: newEvent.systemType ? SYSTEM_INFO[newEvent.systemType]?.route || null : null,
      systemType: (newEvent.systemType as SystemType) || null,
      isRecurring: false,
      notes: newEvent.notes,
      createdAt: Date.now(),
    });
    
    setAddEventOpen(false);
    setNewEvent({ title: "", scheduledTime: "09:00", endTime: "", systemType: "", notes: "" });
  };

  const handleEventClick = (event: DisplayScheduleEvent) => {
    const activityHref = calendarActivityHref(event);
    if (activityHref) {
      setLocation(activityHref);
      return;
    }

    if (event.systemType && SYSTEM_INFO[event.systemType]) {
      setLocation(SYSTEM_INFO[event.systemType].route);
      return;
    }
    
    if (event.source === "db") {
      const dbEvent = dbEvents.find(e => e.id === event.id);
      if (dbEvent) {
        setSelectedEventId(dbEvent.id);
        setEventDetailOpen(true);
      }
    }
  };

  const suggestedSchedule = [
    { time: prefs.preferredWakeTime || "07:00", system: "wake_up" as SystemType, title: "Morning Anchor" },
    { time: "08:00", system: "meals" as SystemType, title: "Breakfast" },
    { time: "12:30", system: "meals" as SystemType, title: "Lunch" },
    { time: "17:00", system: "training" as SystemType, title: "Movement Practice" },
    { time: "19:00", system: "meals" as SystemType, title: "Dinner" },
    { time: (parseInt(prefs.preferredSleepTime?.split(":")[0] || "22") - 1).toString().padStart(2, "0") + ":00", system: "wind_down" as SystemType, title: "Wind Down" },
  ].filter(s => checkSystemEnabled(s.system));

  const getEventIcon = (event: DisplayScheduleEvent) => {
    if (event.systemType && SYSTEM_INFO[event.systemType]) {
      return SYSTEM_INFO[event.systemType].icon;
    }
    const linkedType = event.linkedType || "none";
    return LINKED_TYPE_ICONS[linkedType] || Calendar;
  };

  const getEventColor = (event: DisplayScheduleEvent) => {
    if (event.systemType && SYSTEM_INFO[event.systemType]) {
      return SYSTEM_INFO[event.systemType].color;
    }
    const linkedType = event.linkedType || "none";
    return LINKED_TYPE_COLORS[linkedType] || "text-muted-foreground";
  };

  const hasDeepLink = (event: DisplayScheduleEvent) => {
    return Boolean(calendarActivityHref(event) || event.systemType);
  };

  const toggleViewMode = () => {
    setViewMode((prev) => {
      const next: ViewMode = prev === "timeline" ? "block" : "timeline";
      try { localStorage.setItem(VIEW_MODE_KEY, next); } catch {}
      return next;
    });
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <PageHeader 
        title="Calendar" 
        rightContent={
          <div className="flex items-center gap-2">
            <Button
              size="icon"
              variant="ghost"
              onClick={toggleViewMode}
              title={viewMode === "timeline" ? "Switch to block view" : "Switch to timeline view"}
              data-testid="button-toggle-view"
            >
              {viewMode === "timeline" ? (
                <Grid3X3 className="w-4 h-4" />
              ) : (
                <LayoutList className="w-4 h-4" />
              )}
            </Button>
            <Button size="sm" onClick={() => setAddEventOpen(true)} data-testid="button-add-event">
              <Plus className="w-4 h-4 mr-2" />
              Add Something
            </Button>
          </div>
        }
      />
      <div className="px-4 py-2 border-b border-border/40">
        <CalendarViewNav active="day" />
      </div>
      <ScrollArea className="flex-1 overflow-auto">
        <div className="p-4 max-w-2xl mx-auto space-y-4 pb-8">

        <div className="grid grid-cols-7 gap-1 w-full">
          {DAYS.map((day, idx) => (
            <Button
              key={day}
              variant={selectedDay === idx ? "default" : "outline"}
              size="sm"
              onClick={() => setLocation(calendarDayHref(addDays(selectedDate, idx - selectedDay)))}
              className="px-1 text-xs w-full"
              data-testid={`button-day-${idx}`}
            >
              <span className="flex flex-col items-center">
                <span>{day.slice(0, 3)}</span>
                {isSameDay(addDays(selectedDate, idx - selectedDay), today) && (
                  <span className="text-[10px] opacity-70">Today</span>
                )}
              </span>
            </Button>
          ))}
        </div>

        {allEvents.length === 0 && !dbEventsLoading && !eventsLoading && (
          <Card className="border-dashed">
            <CardContent className="p-6 text-center space-y-4">
              <Calendar className="w-12 h-12 mx-auto text-muted-foreground" />
              <div>
                <h3 className="font-semibold text-foreground mb-1">Nothing scheduled yet</h3>
                <p className="text-sm text-muted-foreground">
                  Want help planning your day?
                </p>
              </div>
              <div className="flex justify-center gap-2 flex-wrap">
                <Button onClick={() => setAddEventOpen(true)} data-testid="button-add-event-empty">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Event
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/">
                    <Sparkles className="w-4 h-4 mr-2" />
                    Ask AI
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {allEvents.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                {format(selectedDate, "EEEE, MMM d")}
              </h2>
              <Badge variant="outline" className="text-xs capitalize">
                {viewMode === "timeline" ? "Timeline" : "Block"} view
              </Badge>
            </div>

            {/* ── Timeline view: time-anchored list ── */}
            {viewMode === "timeline" && (
              <div className="relative space-y-0" data-testid="view-timeline">
                {allEvents.map((event, idx) => {
                  const Icon = getEventIcon(event);
                  const color = getEventColor(event);
                  const isClickable = hasDeepLink(event) || event.source === "db";
                  const isLast = idx === allEvents.length - 1;

                  return (
                    <div key={event.id} className="flex gap-3">
                      {/* Time column */}
                      <div className="flex flex-col items-center w-14 shrink-0">
                        <span className="text-xs font-medium text-muted-foreground leading-tight pt-3">
                          {formatTime12Hour(event.scheduledTime)}
                        </span>
                        {/* Vertical connector */}
                        {!isLast && (
                          <div className="w-px flex-1 bg-border mt-1 min-h-[12px]" />
                        )}
                      </div>

                      {/* Event card */}
                      <div className="flex-1 pb-3">
                        <Card
                          className={`hover-elevate ${isClickable ? "cursor-pointer" : ""} ${highlightedId === event.id ? "ring-2 ring-primary animate-pulse" : ""}`}
                          onClick={() => handleEventClick(event)}
                          data-testid={`card-event-${event.id}`}
                        >
                          <CardContent className="p-3">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                                <Icon className={`w-4 h-4 ${color}`} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <h3 className="font-medium text-foreground truncate text-sm">{event.title}</h3>
                                {event.endTime && (
                                  <p className="text-xs text-muted-foreground">
                                    until {formatTime12Hour(event.endTime)}
                                  </p>
                                )}
                              </div>
                              {isClickable && (
                                <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                              )}
                            </div>
                            {event.source === "db" && <CalendarTogetherButton event={event} />}
                          </CardContent>
                        </Card>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ── Block / segment view: grouped by type ── */}
            {viewMode === "block" && (
              <div className="space-y-2" data-testid="view-block">
                {allEvents.map((event) => {
                  const Icon = getEventIcon(event);
                  const color = getEventColor(event);
                  const isClickable = hasDeepLink(event) || event.source === "db";
                  
                  return (
                    <Card 
                      key={event.id}
                      className={`hover-elevate ${isClickable ? "cursor-pointer" : ""} ${highlightedId === event.id ? "ring-2 ring-primary animate-pulse" : ""}`}
                      onClick={() => handleEventClick(event)}
                      data-testid={`card-event-${event.id}`}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-full bg-muted flex items-center justify-center shrink-0`}>
                            <Icon className={`w-5 h-5 ${color}`} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium text-foreground truncate">{event.title}</h3>
                            {event.linkedType && event.linkedType !== "none" && (
                              <p className="text-sm text-muted-foreground capitalize">
                                {event.linkedType}
                              </p>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-sm font-medium">{formatTime12Hour(event.scheduledTime)}</p>
                            {event.endTime && (
                              <p className="text-xs text-muted-foreground">{formatTime12Hour(event.endTime)}</p>
                            )}
                          </div>
                          {isClickable && (
                            <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />
                          )}
                        </div>
                        {event.source === "db" && <CalendarTogetherButton event={event} />}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
              Suggested Schedule
            </h2>
          </div>
          <Card>
            <CardContent className="p-4 space-y-3">
              {suggestedSchedule.map((item, idx) => {
                const systemInfo = SYSTEM_INFO[item.system];
                const Icon = systemInfo.icon;
                
                return (
                  <div 
                    key={idx}
                    className="flex items-center gap-4 p-2 rounded-md hover-elevate cursor-pointer"
                    onClick={() => setLocation(systemInfo.route)}
                    data-testid={`suggested-${item.system}-${idx}`}
                  >
                    <p className="text-sm font-medium text-foreground min-w-[50px]">{item.time}</p>
                    <Icon className={`w-4 h-4 ${systemInfo.color}`} />
                    <p className="text-sm text-foreground">{item.title}</p>
                    <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto" />
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        <Dialog open={addEventOpen} onOpenChange={setAddEventOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Add Schedule Event</DialogTitle>
              <DialogDescription>
                Create an event that references a life system
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="title">Event Title</Label>
                <Input
                  id="title"
                  placeholder="e.g., Morning Routine"
                  value={newEvent.title}
                  onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                  data-testid="input-event-title"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="time">Start Time</Label>
                  <Input
                    id="time"
                    type="time"
                    value={newEvent.scheduledTime}
                    onChange={(e) => setNewEvent({ ...newEvent, scheduledTime: e.target.value })}
                    data-testid="input-event-time"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endTime">End Time (optional)</Label>
                  <Input
                    id="endTime"
                    type="time"
                    value={newEvent.endTime}
                    onChange={(e) => setNewEvent({ ...newEvent, endTime: e.target.value })}
                    data-testid="input-event-end-time"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Link to System (optional)</Label>
                <Select
                  value={newEvent.systemType}
                  onValueChange={(v) => setNewEvent({ ...newEvent, systemType: v as SystemType })}
                >
                  <SelectTrigger data-testid="select-system">
                    <SelectValue placeholder="Select a system" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="wake_up">Morning Anchor</SelectItem>
                    <SelectItem value="meals">Nourishment</SelectItem>
                    <SelectItem value="training">Movement Practice</SelectItem>
                    <SelectItem value="wind_down">Wind Down</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setAddEventOpen(false)} className="flex-1">
                Cancel
              </Button>
              <Button onClick={handleAddEvent} className="flex-1" data-testid="button-save-event">
                Add Event
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={eventDetailOpen} onOpenChange={setEventDetailOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Event Details</DialogTitle>
              <DialogDescription>
                View or manage this event
              </DialogDescription>
            </DialogHeader>
            {selectedEvent && (
              <div className="space-y-4 py-4">
                <div>
                  <h3 className="font-semibold text-lg text-foreground">{selectedEvent.title}</h3>
                  {selectedEvent.description && (
                    <p className="text-sm text-muted-foreground mt-1">{selectedEvent.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  <span>{format(selectedDate, "EEE, MMM d")} · {formatTime12Hour(displayTime(selectedEvent.startTime))}</span>
                  {selectedEvent.endTime && (
                    <>
                      <span>-</span>
                      <span>{formatTime12Hour(displayTime(selectedEvent.endTime))}</span>
                    </>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <CalendarTogetherButton event={selectedEvent} onOpen={() => setEventDetailOpen(false)} />
                  <Button 
                    variant="destructive" 
                    size="sm"
                    onClick={() => deleteEventMutation.mutate(selectedEvent.id)}
                    data-testid="button-delete-event"
                  >
                    <Trash2 className="w-4 h-4 mr-1" />
                    Delete
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
        </div>
      </ScrollArea>
    </div>
  );
}
