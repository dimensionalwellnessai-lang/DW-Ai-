import { useAuth } from "@/hooks/use-auth";
import { CalendarEventComposer } from "@/components/calendar-event-composer";
import { createCalendarEvent, calendarDetails, calendarImportKey, localCalendarDraft } from "@/lib/calendar-records";
import { calendarActivityHref } from "@/lib/calendar-activity";
import { useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { getAuthReturnPath, isCalendarEntryPath } from "@/lib/onboarding";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { CalendarCSVImportDialog } from "@/components/calendar-csv-import-dialog";
import { EventDetailSheet } from "@/components/event-detail-sheet";
import { parseCalendarCSV, type CSVCalendarEvent } from "@/lib/csv-calendar-import";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  X,
  Check,
  MapPin,
  Link as LinkIcon,
  Loader2,
  Upload,
  FileText,
  Sparkles,
  Pencil,
  Repeat,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
  startOfWeek,
  endOfWeek,
  setHours,
  setMinutes,
} from "date-fns";
import type { CalendarEvent as DbCalendarEvent } from "@shared/schema";
import {
  getCalendarEvents,
  saveCalendarEvent,
  deleteCalendarEvent,
  updateCalendarEvent,
  type CalendarEvent as LocalCalendarEvent,
  type WellnessDimension,
} from "@/lib/guest-storage";
import { usePageMeta } from "@/hooks/use-page-meta";


interface DisplayEvent {
  id: string;
  title: string;
  description?: string | null;
  startTime: Date;
  endTime?: Date | null;
  isAllDay?: boolean;
  dimensionTags?: string[];
  location?: string | null;
  meetingLink?: string | null;
  linkedType?: string | null;
  linkedId?: string | null;
  linkedRoute?: string | null;
  linkedMeta?: unknown;
  recurring?: boolean;
  recurrencePattern?: string | null;
  source: "db" | "local";
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const DIMENSION_OPTIONS: { id: WellnessDimension; label: string }[] = [
  { id: "physical", label: "Physical" },
  { id: "emotional", label: "Emotional" },
  { id: "social", label: "Social" },
  { id: "intellectual", label: "Intellectual" },
  { id: "spiritual", label: "Spiritual" },
  { id: "occupational", label: "Occupational" },
  { id: "financial", label: "Financial" },
  { id: "environmental", label: "Environmental" },
];

export function CalendarPlansPage() {
  usePageMeta("Calendar Plans", "Manage and organize your calendar plans.");
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [addEventOpen, setAddEventOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [editEventOpen, setEditEventOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<DisplayEvent | null>(null);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [localEvents, setLocalEvents] = useState<LocalCalendarEvent[]>(getCalendarEvents());
  const [, setLocation] = useLocation();
  const search = useSearch();
  const returnTo = getAuthReturnPath(search);
  const calendarReturn = returnTo && isCalendarEntryPath(returnTo.split(/[?#]/, 1)[0]) ? returnTo : null;
  const backPath = calendarReturn?.split(/[?#]/, 1)[0] === "/calendar" ? calendarReturn : "/calendar";
  const { toast } = useToast();
  const { user, hasKnownSession } = useAuth();
  const [importingGuest, setImportingGuest] = useState(false);
  const [guestReceipt, setGuestReceipt] = useState<string>();
  const [chosenEvents,setChosenEvents]=useState<string[]>([]);
  const [guestImportOpen, setGuestImportOpen] = useState(false);
  const guestCandidates = localEvents.filter(event => {
    const claim = localStorage.getItem("dw:calendar-claim:" + event.id);
    return (!claim || claim === user?.id) && !localStorage.getItem("dw:calendar-copied:" + event.id);
  });

  const { data: dbEvents = [], isLoading, isError } = useQuery<DbCalendarEvent[]>({
    queryKey: ["/api/calendar"],
    enabled: Boolean(user),
    retry: false,
  });

  const updateEventMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: { title: string; description: string; startTime: Date; endTime: Date } }) => {
      return apiRequest("PATCH", `/api/calendar/${id}`, {
        title: updates.title,
        description: updates.description,
        startTime: updates.startTime.toISOString(),
        endTime: updates.endTime.toISOString(),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/calendar"] });
    },
  });

  const allEvents: DisplayEvent[] = [
    ...dbEvents.map(e => ({
      id: e.id,
      title: e.title,
      description: e.description,
      startTime: new Date(e.startTime),
      endTime: e.endTime ? new Date(e.endTime) : null,
      ...calendarDetails(e.linkedMeta),
      dimensionTags: e.dimensionTags || [],
      linkedType: e.linkedType && e.linkedType !== "none" ? e.linkedType : e.eventType,
      linkedId: e.linkedId || e.routineId || e.projectId,
      linkedRoute: e.linkedRoute,
      linkedMeta: e.linkedMeta,
      recurring: e.isRecurring || false,
      recurrencePattern: e.recurrenceRule || null,
      source: "db" as const,
    })),
    ...(hasKnownSession && !user ? localEvents : []).map(e => ({
      id: e.id,
      title: e.title,
      description: e.description,
      startTime: new Date(e.startTime),
      endTime: e.endTime ? new Date(e.endTime) : null,
      isAllDay: e.isAllDay,
      dimensionTags: [...(e.dimension ? [e.dimension] : []), ...(e.tags || [])],
      location: e.location,
      meetingLink: e.virtualLink,
      recurring: e.recurring,
      recurrencePattern: e.recurrencePattern,
      source: "local" as const,
    })),
  ];

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const selectedDateEvents = allEvents.filter((event) => {
    const eventDate = new Date(event.startTime);
    return isSameDay(eventDate, selectedDate);
  });

  const getEventsForDay = (day: Date) => {
    return allEvents.filter((event) => {
      const eventDate = new Date(event.startTime);
      return isSameDay(eventDate, day);
    });
  };

  const handleAddEvent = async (event: Omit<LocalCalendarEvent, "id" | "createdAt" | "updatedAt">) => {
    if (user) {
      const draft = localCalendarDraft(event);
      await createCalendarEvent(draft, await calendarImportKey(draft), user.id);
    } else if (hasKnownSession) {
      saveCalendarEvent(event);
      setLocalEvents(getCalendarEvents());
    } else {
      throw new Error("Calendar session unavailable");
    }
    setAddEventOpen(false);
  };

  const importGuestEvents = async () => {
    if (!user || importingGuest) return;
    setImportingGuest(true);
    let confirmed = 0;
    try {
      for (const event of guestCandidates.filter(item=>chosenEvents.includes(item.id))) {
        const claimKey = "dw:calendar-claim:" + event.id;
        const claim = localStorage.getItem(claimKey);
        if (claim && claim !== user.id) continue;
        localStorage.setItem(claimKey, user.id);
        const saved = await createCalendarEvent(localCalendarDraft(event), "guest-calendar:" + event.id, user.id);
        if (saved.userId !== user.id || !saved.id) throw new Error("Calendar receipt unavailable");
        // A receipt never erases the guest original or reoffers it to another account.
        localStorage.setItem("dw:calendar-copied:" + event.id, "1");
        localStorage.removeItem(claimKey);
        confirmed++;
      }
      setGuestReceipt(`${confirmed} device event${confirmed === 1 ? '' : 's'} saved to this account.`);
    } catch {
      setGuestReceipt(`${confirmed} events confirmed. Unconfirmed events are still on this device. Retry from this account.`);
    } finally {
      setLocalEvents(getCalendarEvents());
      setImportingGuest(false);
      setGuestImportOpen(false);
    }
  };

  const getEventDeepLink = (event: DisplayEvent): string | null => calendarActivityHref(event) ?? null;

  const handleEventClick = (event: DisplayEvent) => {
    setSelectedEvent(event);
    setDetailSheetOpen(true);
  };

  const handleUpdateEvent = async (eventId: string, updates: { title: string; description: string; startTime: Date; endTime: Date }, source: "db" | "local") => {
    if (source === "local") {
      const updated = updateCalendarEvent(eventId, { ...updates, startTime: updates.startTime.getTime(), endTime: updates.endTime.getTime() });
      if (!updated) throw new Error("This event is no longer on the device.");
      setLocalEvents(getCalendarEvents());
    } else {
      await updateEventMutation.mutateAsync({ id: eventId, updates });
    }
  };

  const handleDeleteEvent = async (eventId: string, source: "db" | "local") => {
    try {
      if (source === "local") {
        deleteCalendarEvent(eventId);
        setLocalEvents(getCalendarEvents());
      } else {
        await apiRequest("DELETE", "/api/calendar/" + eventId);
        await queryClient.invalidateQueries({ queryKey: ["/api/calendar"] });
      }
      setEditEventOpen(false);
      setSelectedEvent(null);
      toast({ title: "Event deleted" });
    } catch {
      toast({ title: "Calendar couldn’t confirm the deletion", description: "The event stays visible until Calendar confirms the change.", variant: "destructive" });
    }
  };

  const handleCSVImport = async (events: CSVCalendarEvent[]) => {
    for (const event of events) {
      const deviceEvent = {
        title: event.title,
        description: event.description || "",
        dimension: null,
        startTime: event.startTime.getTime(),
        endTime: event.endTime?.getTime() || event.startTime.getTime() + 60 * 60 * 1000,
        isAllDay: Boolean(event.isAllDay),
        location: event.location || null,
        virtualLink: null,
        reminders: [],
        recurring: false,
        recurrencePattern: null,
        recurrenceEndDate: null,
        relatedFoundationIds: [],
        tags: event.dimensionTags || [],
      };
      if (user) {
        const draft = { ...localCalendarDraft(deviceEvent), eventType: event.eventType, linkedId: event.linkedId,
          linkedRoute: event.linkedRoute, linkedType: event.linkedType };
        await createCalendarEvent(draft, await calendarImportKey(draft), user.id);
      } else {
        await handleAddEvent(deviceEvent);
      }
    }
    toast({ title: "Calendar import confirmed", description: `${events.length} entries processed.` });
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeader
        placement="flow"
        title="Calendar tools"
        backPath={backPath}
        backLabel="Back to calendar"
        replaceBack
        rightContent={
          <div className="flex items-center gap-1.5">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setCsvImportOpen(true)} 
              data-testid="button-csv-import"
              className="gap-1.5"
              aria-label="Import CSV"
            >
              <Upload className="h-4 w-4" />
              <span className="hidden sm:inline">Import CSV</span>
            </Button>
            <Button 
              size="sm" 
              onClick={() => setAddEventOpen(true)} 
              data-testid="button-add-event"
              className="gap-1.5"
              aria-label="Add"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Add</span>
            </Button>
          </div>
        }
      />

      {!user && <p className="px-4 py-2 text-sm text-muted-foreground">These are events stored on this device. Sign in to move them to your account.</p>}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0 w-full">
        {user && guestCandidates.length > 0 && <Button variant="outline" onClick={() => {setChosenEvents([]);setGuestImportOpen(true);}}>Review device event import</Button>}
        {guestReceipt && <p role="status" className="text-sm text-muted-foreground">{guestReceipt}</p>}

        <div className="flex-1 flex flex-col border-b lg:border-b-0 lg:border-r min-w-0">
          <div className="px-4 pt-4 pb-2">
            <div className="flex items-center justify-between mb-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                data-testid="button-prev-month"
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <h2 className="font-display font-semibold text-lg text-foreground">
                {format(currentMonth, "MMMM yyyy")}
              </h2>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                data-testid="button-next-month"
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>

            <div className="grid grid-cols-7 gap-1 mb-2">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="text-center text-xs font-medium text-muted-foreground py-2"
                >
                  {day}
                </div>
              ))}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-auto px-4 pb-4">
            <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((day, idx) => {
              const dayEvents = getEventsForDay(day);
              const isCurrentMonth = isSameMonth(day, currentMonth);
              const isSelected = isSameDay(day, selectedDate);
              const isToday = isSameDay(day, new Date());

              return (
                <button
                  key={idx}
                  onClick={() => setSelectedDate(day)}
                  className={`
                    aspect-square p-1 rounded-md text-sm relative transition-colors
                    ${isCurrentMonth ? "" : "text-muted-foreground/40"}
                    ${isSelected ? "bg-primary text-primary-foreground" : "hover-elevate"}
                    ${isToday && !isSelected ? "ring-1 ring-primary" : ""}
                  `}
                  data-testid={`button-day-${format(day, "yyyy-MM-dd")}`}
                >
                  <span className="block">{format(day, "d")}</span>
                  {dayEvents.length > 0 && (
                    <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-0.5">
                      {dayEvents.slice(0, 3).map((_, i) => (
                        <div
                          key={i}
                          className={`w-1 h-1 rounded-full ${
                            isSelected ? "bg-primary-foreground" : "bg-primary"
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
            </div>
          </div>
        </div>

        <div className="w-full lg:w-80 p-4 overflow-auto">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-medium">
                {format(selectedDate, "EEEE, MMMM d")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {selectedDateEvents.length === 0 ? (
                <div className="py-6 text-center space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Nothing scheduled yet
                  </p>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setAddEventOpen(true)}
                    data-testid="button-add-event-empty"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add something
                  </Button>
                </div>
              ) : (
                <ScrollArea className="h-64">
                  <div className="space-y-3">
                    {selectedDateEvents.map((event) => {
                      const deepLink = getEventDeepLink(event);
                      return (
                        <button
                          key={event.id}
                          className="w-full p-3 rounded-md bg-muted/50 text-left hover-elevate active-elevate-2 transition-colors"
                          onClick={() => handleEventClick(event)}
                          data-testid={`event-${event.id}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-medium text-sm">{event.title}</div>
                            {deepLink && (
                              <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                            )}
                          </div>
                          {event.startTime && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                              <Clock className="h-3 w-3" />
                              {format(new Date(event.startTime), "h:mm a")}
                              {event.endTime && (
                                <> - {format(new Date(event.endTime), "h:mm a")}</>
                              )}
                              {event.recurring && (
                                <span className="ml-2 flex items-center gap-0.5">
                                  <Repeat className="h-3 w-3" />
                                  <span className="capitalize">{event.recurrencePattern}</span>
                                </span>
                              )}
                            </div>
                          )}
                          {event.dimensionTags && event.dimensionTags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {event.dimensionTags.map((tag) => (
                                <Badge key={tag} variant="outline" className="text-xs">
                                  {tag}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      {user && addEventOpen ? <CalendarEventComposer
        date={selectedDate}
        onClose={() => setAddEventOpen(false)}
        onSave={async (draft, requestId) => {
          const saved = await createCalendarEvent(draft, requestId, user.id);
          setAddEventOpen(false);
          setSelectedDate(new Date(saved.startTime));
          setCurrentMonth(new Date(saved.startTime));
          setSelectedEvent({
            ...saved, ...calendarDetails(saved.linkedMeta),
            startTime: new Date(saved.startTime), endTime: new Date(saved.endTime),
            dimensionTags: saved.dimensionTags ?? [],
            source: "db",
          });
          setDetailSheetOpen(true);
        }}
      /> : <AddEventDialog
        open={addEventOpen}
        onOpenChange={setAddEventOpen}
        selectedDate={selectedDate}
        onSave={handleAddEvent}
      />}
      <Dialog open={guestImportOpen} onOpenChange={open => { if (!importingGuest) setGuestImportOpen(open); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import events from this device?</DialogTitle>
            <DialogDescription>Only select events that belong to you. Copy {chosenEvents.length} to {user?.email ?? "this account"}. Originals stay on this device in guest mode.</DialogDescription>
          </DialogHeader>
          <ul aria-label="Device events to import" className="max-h-[35dvh] list-disc space-y-1 overflow-auto pl-5 text-sm">
            {guestCandidates.map(event => <li key={event.id}><label className="flex items-center gap-3 min-h-11"><input type="checkbox" disabled={importingGuest} checked={chosenEvents.includes(event.id)} onChange={e=>setChosenEvents(e.target.checked?[...chosenEvents,event.id]:chosenEvents.filter(id=>id!==event.id))}/>{event.title} · {new Date(event.startTime).toLocaleDateString()}</label></li>)}
          </ul>
          <Button disabled={importingGuest || !chosenEvents.length} onClick={() => void importGuestEvents()}>{importingGuest ? "Confirming events…" : "Import my device events"}</Button>
        </DialogContent>
      </Dialog>
      <UploadDocDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        selectedDate={selectedDate}
        onSave={handleAddEvent}
      />
      <EventDetailSheet
        event={detailSheetOpen ? selectedEvent : null}
        onClose={() => { setDetailSheetOpen(false); setSelectedEvent(null); }}
        onEdit={() => { setDetailSheetOpen(false); setEditEventOpen(true); }}
      />
      {selectedEvent && (
        <EditEventDialog
          open={editEventOpen}
          onOpenChange={(open) => {
            setEditEventOpen(open);
            if (!open) setSelectedEvent(null);
          }}
          event={selectedEvent}
          onSave={handleUpdateEvent}
          onDelete={handleDeleteEvent}
        />
      )}
      <CalendarCSVImportDialog
        open={csvImportOpen}
        onOpenChange={setCsvImportOpen}
        onImport={handleCSVImport}
      />
    </div>
  );
}

interface AddEventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedDate: Date;
  onSave: (event: Omit<LocalCalendarEvent, "id" | "createdAt" | "updatedAt">) => Promise<void>;
}

function AddEventDialog({ open, onOpenChange, selectedDate, onSave }: AddEventDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dimension, setDimension] = useState<WellnessDimension | "">("");
  const [startHour, setStartHour] = useState("09");
  const [startMinute, setStartMinute] = useState("00");
  const [endHour, setEndHour] = useState("10");
  const [endMinute, setEndMinute] = useState("00");
  const [isAllDay, setIsAllDay] = useState(false);
  const [location, setLocation] = useState("");
  const [virtualLink, setVirtualLink] = useState("");
  const [recurrence, setRecurrence] = useState<"none" | "daily" | "weekly" | "monthly">("none");
  const [recurrenceEndDate, setRecurrenceEndDate] = useState<string>("");
  const { toast } = useToast();

  const handleSave = async () => {
    if (!title.trim()) {
      toast({
        title: "Please add a title",
        variant: "destructive",
      });
      return;
    }

    const startTime = isAllDay
      ? new Date(new Date(selectedDate).setHours(0, 0, 0, 0)).getTime()
      : setMinutes(setHours(selectedDate, parseInt(startHour)), parseInt(startMinute)).getTime();

    const endTime = isAllDay
      ? new Date(new Date(selectedDate).setHours(23, 59, 59, 999)).getTime()
      : setMinutes(setHours(selectedDate, parseInt(endHour)), parseInt(endMinute)).getTime();

    await onSave({
      title: title.trim(),
      description: description.trim(),
      dimension: dimension || null,
      startTime,
      endTime,
      isAllDay,
      location: location.trim() || null,
      virtualLink: virtualLink.trim() || null,
      reminders: [],
      recurring: recurrence !== "none",
      recurrencePattern: recurrence !== "none" ? recurrence : null,
      recurrenceEndDate: recurrence !== "none" && recurrenceEndDate ? recurrenceEndDate : null,
      relatedFoundationIds: [],
      tags: [],
    });

    setTitle("");
    setDescription("");
    setDimension("");
    setStartHour("09");
    setStartMinute("00");
    setEndHour("10");
    setEndMinute("00");
    setIsAllDay(false);
    setLocation("");
    setVirtualLink("");
    setRecurrence("none");
    setRecurrenceEndDate("");

    toast({
      title: "Event added",
      description: "Your appointment has been saved to the calendar.",
    });
  };

  const hours = Array.from({ length: 24 }, (_, i) => i.toString().padStart(2, "0"));
  const minutes = ["00", "15", "30", "45"];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Event</DialogTitle>
          <DialogDescription>
            {format(selectedDate, "EEEE, MMMM d, yyyy")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              placeholder="What's happening?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              data-testid="input-event-title"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description (optional)</Label>
            <Textarea
              id="description"
              placeholder="Add details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="resize-none"
              data-testid="input-event-description"
            />
          </div>

          <div className="flex items-center gap-2">
            <Switch
              id="all-day"
              checked={isAllDay}
              onCheckedChange={setIsAllDay}
              data-testid="switch-all-day"
            />
            <Label htmlFor="all-day">All day</Label>
          </div>

          {!isAllDay && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Start time</Label>
                <div className="flex gap-1">
                  <Select value={startHour} onValueChange={setStartHour}>
                    <SelectTrigger className="w-[70px]" data-testid="select-start-hour">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {hours.map((h) => (
                        <SelectItem key={h} value={h}>{h}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span className="self-center">:</span>
                  <Select value={startMinute} onValueChange={setStartMinute}>
                    <SelectTrigger className="w-[70px]" data-testid="select-start-minute">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {minutes.map((m) => (
                        <SelectItem key={m} value={m}>{m}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>End time</Label>
                <div className="flex gap-1">
                  <Select value={endHour} onValueChange={setEndHour}>
                    <SelectTrigger className="w-[70px]" data-testid="select-end-hour">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {hours.map((h) => (
                        <SelectItem key={h} value={h}>{h}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span className="self-center">:</span>
                  <Select value={endMinute} onValueChange={setEndMinute}>
                    <SelectTrigger className="w-[70px]" data-testid="select-end-minute">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {minutes.map((m) => (
                        <SelectItem key={m} value={m}>{m}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label>Recurrence</Label>
            <Select value={recurrence} onValueChange={(v) => setRecurrence(v as "none" | "daily" | "weekly" | "monthly")}>
              <SelectTrigger data-testid="select-recurrence">
                <SelectValue placeholder="Select frequency" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Does not repeat</SelectItem>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {recurrence !== "none" && (
            <div className="space-y-2">
              <Label htmlFor="recurrence-end-date">Repeat until (optional)</Label>
              <Input
                id="recurrence-end-date"
                type="date"
                value={recurrenceEndDate}
                onChange={(e) => setRecurrenceEndDate(e.target.value)}
                min={format(selectedDate, "yyyy-MM-dd")}
                data-testid="input-recurrence-end-date"
              />
            </div>
          )}

          <div className="space-y-2">
            <Label>Dimension (optional)</Label>
            <Select value={dimension} onValueChange={(v) => setDimension(v as WellnessDimension)}>
              <SelectTrigger data-testid="select-dimension">
                <SelectValue placeholder="Link to a wellness dimension" />
              </SelectTrigger>
              <SelectContent>
                {DIMENSION_OPTIONS.map((d) => (
                  <SelectItem key={d.id} value={d.id}>{d.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="location">Location (optional)</Label>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="location"
                placeholder="Add location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="pl-9"
                data-testid="input-event-location"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="virtual-link">Meeting link (optional)</Label>
            <div className="relative">
              <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="virtual-link"
                placeholder="Add video call link"
                value={virtualLink}
                onChange={(e) => setVirtualLink(e.target.value)}
                className="pl-9"
                data-testid="input-event-link"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-event">
              Cancel
            </Button>
            <Button onClick={handleSave} data-testid="button-save-event">
              <Check className="h-4 w-4 mr-1" />
              Save
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface UploadDocDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedDate: Date;
  onSave: (event: Omit<LocalCalendarEvent, "id" | "createdAt" | "updatedAt">) => Promise<void>;
}

function UploadDocDialog({ open, onOpenChange, onSave }: UploadDocDialogProps) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [extractedEvents, setExtractedEvents] = useState<Array<{
    title: string;
    date: string;
    time?: string;
    end?: number;
    isAllDay?: boolean;
    description?: string;
  }>>([]);
  const [selectedEvents, setSelectedEvents] = useState<Set<number>>(new Set());
  const [uploadError, setUploadError] = useState<string | null>(null);
  const { toast } = useToast();

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsAnalyzing(true);
    setUploadError(null);
    setExtractedEvents([]);

    try {
      if (!/\.(txt|csv)$/i.test(file.name)) {
        setUploadError("This build can’t extract events from PDFs or images. Export a text or CSV calendar instead.");
        return;
      }
      const parsed = parseCalendarCSV(await file.text());
      if (parsed.errors.length || !parsed.events.length) {
        setUploadError(parsed.errors[0] ?? "No events could be verified in this text file.");
        return;
      }
      const events = parsed.events.map(event => ({
        title: event.title,
        description: event.description,
        date: format(event.startTime, "yyyy-MM-dd"),
        time: format(event.startTime, "HH:mm"),
        end: event.endTime?.getTime(),
        isAllDay: event.isAllDay,
      }));
      setExtractedEvents(events);
      setSelectedEvents(new Set(events.map((_, index) => index)));
    } catch (error) {
      setUploadError("Could not analyze this file. Please try a different format.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const toggleEvent = (index: number) => {
    const newSelected = new Set(selectedEvents);
    if (newSelected.has(index)) {
      newSelected.delete(index);
    } else {
      newSelected.add(index);
    }
    setSelectedEvents(newSelected);
  };

  const [importing, setImporting] = useState(false);
  const handleConfirm = async () => {
    setImporting(true);
    try {
      let addedCount = 0;
    
      for (const [index, event] of extractedEvents.entries()) {
        if (selectedEvents.has(index)) {
          const eventDate = new Date(event.date + "T00:00:00");
          const [hours, minutes] = (event.time || "09:00").split(":").map(Number);
          const startTime = setMinutes(setHours(eventDate, hours), minutes).getTime();
          const endTime = event.end ?? setMinutes(setHours(eventDate, hours + 1), minutes).getTime();
        
          await onSave({
            title: event.title,
            description: event.description || "",
            dimension: null,
            startTime,
            endTime,
            isAllDay: Boolean(event.isAllDay),
            location: null,
            virtualLink: null,
            reminders: [],
            recurring: false,
            recurrencePattern: null,
            recurrenceEndDate: null,
            relatedFoundationIds: [],
            tags: [],
          });
          addedCount++;
        }
      }

      toast({
        title: `${addedCount} event${addedCount !== 1 ? 's' : ''} added`,
        description: "Your imported events have been added to the calendar.",
      });

      setExtractedEvents([]);
      setSelectedEvents(new Set());
      onOpenChange(false);
    } catch {
      toast({ title: "Calendar import wasn’t fully confirmed", description: "Retry to finish saving the selected events.", variant: "destructive" });
    } finally {
      setImporting(false);
    }
  };

  const handleClose = () => {
    setExtractedEvents([]);
    setSelectedEvents(new Set());
    setUploadError(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Quick Import
          </DialogTitle>
          <DialogDescription>
            Review events found in a structured text file before adding them.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {extractedEvents.length === 0 ? (
            <>
              <div className="border-2 border-dashed rounded-lg p-8 text-center">
                {isAnalyzing ? (
                  <div className="space-y-3">
                    <div className="w-10 h-10 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
                      <Sparkles className="h-5 w-5 text-primary animate-pulse" />
                    </div>
                    <p className="text-sm text-muted-foreground">Analyzing document...</p>
                  </div>
                ) : (
                  <label className="cursor-pointer space-y-3 block">
                    <div className="w-10 h-10 mx-auto bg-muted rounded-full flex items-center justify-center">
                      <Upload className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">Upload a document</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        CSV or text with Title, Start Date, and Start Time columns
                      </p>
                    </div>
                    <input
                      type="file"
                      className="hidden"
                      accept=".txt,.csv,.pdf,.png,.jpg,.jpeg"
                      onChange={handleFileUpload}
                      data-testid="input-file-upload"
                    />
                  </label>
                )}
              </div>

              {uploadError && (
                <p className="text-sm text-destructive text-center">{uploadError}</p>
              )}

              <p className="text-xs text-muted-foreground text-center">
                Use the Calendar CSV template for the supported field names.
              </p>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <p className="text-sm font-medium">Found {extractedEvents.length} potential events:</p>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {extractedEvents.map((event, index) => (
                    <div
                      key={index}
                      className={`p-3 rounded-md border cursor-pointer transition-colors ${
                        selectedEvents.has(index) 
                          ? "border-primary bg-primary/5" 
                          : "border-muted hover-elevate"
                      }`}
                      onClick={() => toggleEvent(index)}
                      data-testid={`extracted-event-${index}`}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 mt-0.5 ${
                          selectedEvents.has(index) 
                            ? "border-primary bg-primary" 
                            : "border-muted-foreground/30"
                        }`}>
                          {selectedEvents.has(index) && (
                            <Check className="h-3 w-3 text-primary-foreground" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm">{event.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {event.date} {event.time && `at ${event.time}`}
                          </p>
                          {event.description && (
                            <p className="text-xs text-muted-foreground mt-1">{event.description}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={handleClose} data-testid="button-cancel-import">
                  Cancel
                </Button>
                <Button 
                  onClick={handleConfirm}
                  disabled={importing || selectedEvents.size === 0}
                  data-testid="button-confirm-import"
                >
                  <Check className="h-4 w-4 mr-1" />
                  Add {selectedEvents.size} Event{selectedEvents.size !== 1 ? 's' : ''}
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface EditEventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: DisplayEvent;
  onSave: (eventId: string, updates: { title: string; description: string; startTime: Date; endTime: Date }, source: "db" | "local") => Promise<void>;
  onDelete: (eventId: string, source: "db" | "local") => void;
}

function EditEventDialog({ open, onOpenChange, event, onSave, onDelete }: EditEventDialogProps) {
  const [title, setTitle] = useState(event.title);
  const [description, setDescription] = useState(event.description || "");
  const [startHour, setStartHour] = useState(format(event.startTime, "HH"));
  const [startMinute, setStartMinute] = useState(format(event.startTime, "mm"));
  const [endHour, setEndHour] = useState(event.endTime ? format(event.endTime, "HH") : format(event.startTime, "HH"));
  const [endMinute, setEndMinute] = useState(event.endTime ? format(event.endTime, "mm") : "00");
  const { toast } = useToast();

  const hours = Array.from({ length: 24 }, (_, i) => i.toString().padStart(2, "0"));
  const minutes = ["00", "15", "30", "45"];

  const [saving, setSaving] = useState(false);
  const handleSave = async () => {
    const baseDate = event.startTime;
    const newStartTime = new Date(baseDate);
    newStartTime.setHours(parseInt(startHour), parseInt(startMinute), 0, 0);
    
    const newEndTime = new Date(baseDate);
    newEndTime.setHours(parseInt(endHour), parseInt(endMinute), 0, 0);
    
    if (!title.trim() || newEndTime <= newStartTime) {
      toast({ title: "Enter a title and an end time after the start time", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await onSave(event.id, {
        title,
        description,
        startTime: newStartTime,
        endTime: newEndTime,
      }, event.source);
      toast({ title: "Event updated", description: "Your changes have been saved." });
      onOpenChange(false);
    } catch {
      toast({ title: "Calendar couldn’t confirm the edit", description: "Try saving again when connected.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-4 w-4" />
            Edit Event
          </DialogTitle>
          <DialogDescription>
            {format(event.startTime, "EEEE, MMMM d, yyyy")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit-title">Title</Label>
            <Input
              id="edit-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              data-testid="input-edit-event-title"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-description">Description</Label>
            <Textarea
              id="edit-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="resize-none"
              data-testid="input-edit-event-description"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Start time</Label>
              <div className="flex gap-1">
                <Select value={startHour} onValueChange={setStartHour}>
                  <SelectTrigger className="w-[70px]" data-testid="select-edit-start-hour">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {hours.map((h) => (
                      <SelectItem key={h} value={h}>{h}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="self-center">:</span>
                <Select value={startMinute} onValueChange={setStartMinute}>
                  <SelectTrigger className="w-[70px]" data-testid="select-edit-start-minute">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {minutes.map((m) => (
                      <SelectItem key={m} value={m}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>End time</Label>
              <div className="flex gap-1">
                <Select value={endHour} onValueChange={setEndHour}>
                  <SelectTrigger className="w-[70px]" data-testid="select-edit-end-hour">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {hours.map((h) => (
                      <SelectItem key={h} value={h}>{h}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="self-center">:</span>
                <Select value={endMinute} onValueChange={setEndMinute}>
                  <SelectTrigger className="w-[70px]" data-testid="select-edit-end-minute">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {minutes.map((m) => (
                      <SelectItem key={m} value={m}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="flex justify-between gap-2 pt-4">
            <Button 
              variant="destructive" 
              onClick={() => onDelete(event.id, event.source)} 
              data-testid="button-delete-event"
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Delete
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-edit">
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={saving} data-testid="button-save-edit">
                <Check className="h-4 w-4 mr-1" />
                Save Changes
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
