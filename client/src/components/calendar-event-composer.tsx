import { useRef, useState } from "react";
import type { CalendarEvent } from "@shared/schema";
import { localDateTime } from "@shared/operating-cycle";
import { deviceTimezone } from "@/hooks/use-life-projections";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { calendarDate } from "@/lib/calendar-activity";
import { calendarLocalDate, calendarOccurrenceZone } from "@/lib/calendar-view";
import { calendarDetails, type CalendarDraft } from "@/lib/calendar-records";

const eventTypes = [
  ["event", "Event"], ["workout", "Workout"], ["meal", "Meal"], ["routine", "Routine"],
  ["meditation", "Meditation"], ["learning", "Learning"], ["work", "Work"],
  ["wake_up", "Morning anchor"], ["wind_down", "Wind down"], ["meal_prep", "Meal prep"],
] as const;

export function CalendarEventComposer({ date, event, occurrenceOnly = false, onClose, onSave, returnFocus }: {
  returnFocus?: HTMLButtonElement;
  date: Date;
  event?: CalendarEvent;
  occurrenceOnly?: boolean;
  onClose: () => void;
  onSave: (draft: CalendarDraft, requestId: string) => Promise<void>;
}) {
  const savedStart = event && calendarDate(event.startTime);
  const savedEnd = event && calendarDate(event.endTime);
  const start = savedStart || date;
  const end = savedEnd || start;
  const metadata = event?.linkedMeta as { recurrenceTimezone?: unknown } | null | undefined;
  const savedZone = event?.isRecurring && typeof metadata?.recurrenceTimezone === "string"
    ? calendarOccurrenceZone(metadata.recurrenceTimezone) : undefined;
  const zone = savedZone ?? deviceTimezone();
  const displayTime = (date: Date) => date.toLocaleTimeString("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const details = calendarDetails(event?.linkedMeta);
  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [eventType, setEventType] = useState(event?.eventType ?? "event");
  const [day, setDay] = useState(calendarLocalDate(start, zone));
  const [endDay, setEndDay] = useState(calendarLocalDate(end, zone));
  const [startTime, setStartTime] = useState(savedStart ? displayTime(savedStart) : "09:00");
  const [endTime, setEndTime] = useState(savedEnd ? displayTime(savedEnd) : "10:00");
  const [allDay, setAllDay] = useState(details.isAllDay);
  const [location, setLocation] = useState(details.location ?? "");
  const [meetingLink, setMeetingLink] = useState(details.meetingLink ?? "");
  const [recur, setRecur] = useState(occurrenceOnly ? "" : event?.recurrenceRule ?? "");
  const [until, setUntil] = useState(occurrenceOnly ? "" : event?.recurrenceEndDate?.slice(0, 10) ?? "");
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const request = useRef<{ draft: string; id: string }>();

  async function save() {
    if (saving) return;
    const start = localDateTime(day, allDay ? "00:00" : startTime, zone);
    const end = localDateTime(endDay, allDay ? "23:59:59.999" : endTime, zone);
    if (start === null || end === null) {
      setError(`Choose a date and time that exists in ${zone}.`);
      return;
    }
    if (!title.trim() || end <= start) {
      setError("Enter a title and an end time after the start time.");
      return;
    }
    if (until && until < day) {
      setError("The repeat end date must be on or after the event date.");
      return;
    }
    const draft: CalendarDraft = {
      title: title.trim(),
      description: description.trim(),
      startTime: new Date(start).toISOString(),
      endTime: new Date(end).toISOString(),
      eventType,
      isRecurring: Boolean(recur),
      recurrenceRule: recur || null,
      recurrenceEndDate: recur && until ? until : null,
      linkedMeta: {
        ...(event?.linkedMeta as object | undefined),
        isAllDay: allDay,
        recurrenceTimezone: recur ? zone : null,
        location: location.trim() || null,
        meetingLink: meetingLink.trim() || null,
      },
    };
    const serialized = JSON.stringify(draft);
    if (request.current?.draft !== serialized) request.current = { draft: serialized, id: crypto.randomUUID() };
    setError(undefined);
    setSaving(true);
    try {
      await onSave(draft, request.current.id);
    } catch (failure) {
      setError(occurrenceOnly && failure instanceof Error && failure.message.startsWith("409:")
        ? "This occurrence changed. Close the editor and reload its details."
        : navigator.onLine
        ? "Calendar could not confirm the save. Try again. The same request won’t create another event."
        : "You’re offline. Keep this sheet open and retry when connected.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}>
      <DialogContent
        className="dw-calendar-editor overflow-y-auto"
        aria-busy={saving}
        onCloseAutoFocus={e => {
          // Touch activation in iOS does not focus buttons. Restore the
          // actual opener even when the title field had the keyboard.
          if (returnFocus?.isConnected && !returnFocus.disabled) {
            e.preventDefault();
            returnFocus.focus({ preventScroll: true });
          }
        }}
        onOpenAutoFocus={e => {
          // Announce the dialog first. Focusing the title input immediately
          // selects its contents and opens the iOS keyboard over the times.
          if (heading.current) {
            e.preventDefault();
            heading.current.focus({ preventScroll: true });
          }
        }}
      >
        <DialogHeader>
          <DialogTitle ref={heading} tabIndex={-1}>{occurrenceOnly ? "Edit this occurrence" : event?.isRecurring ? "Edit series" : event ? "Edit event" : "Add event"}</DialogTitle>
          <DialogDescription>{occurrenceOnly ? "Apply these changes to the selected occurrence." : "Set the time and include what you want to do with DW."}</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={e => { e.preventDefault(); void save(); }}>
          <fieldset disabled={saving} className="min-w-0 space-y-3">
            <div>
              <Label htmlFor="calendar-event-title">Title</Label>
              <Input id="calendar-event-title" data-testid="input-event-title" required value={title} onChange={e => setTitle(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <Label htmlFor="calendar-event-type">Activity type</Label>
                <select id="calendar-event-type" value={eventType} onChange={e => setEventType(e.target.value)} className="h-10 w-full rounded-md border bg-background px-2 text-sm">
                  {!eventTypes.some(([value]) => value === eventType) && <option value={eventType}>{eventType}</option>}
                  {eventTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div className="min-w-0">
                <Label htmlFor="calendar-event-date">Date</Label>
                <Input id="calendar-event-date" type="date" required value={day} onChange={e => { if (endDay === day) setEndDay(e.target.value); setDay(e.target.value); }} />
              </div>
            </div>
            <label className="flex min-h-8 items-center gap-2 text-sm">
              <input type="checkbox" checked={allDay} onChange={e => setAllDay(e.target.checked)} /> All day
            </label>
            {!allDay && (
              <div className="grid grid-cols-2 gap-3">
                <div><Label htmlFor="calendar-event-start">Start time</Label><Input id="calendar-event-start" type="time" required value={startTime} onChange={e => setStartTime(e.target.value)} /></div>
                <div><Label htmlFor="calendar-event-end">End time</Label><Input id="calendar-event-end" type="time" required value={endTime} onChange={e => setEndTime(e.target.value)} /></div>
              </div>
            )}
            <div>
              <Label htmlFor="calendar-event-description">Notes and steps for DW</Label>
              <Textarea id="calendar-event-description" data-testid="input-event-description" value={description} onChange={e => setDescription(e.target.value)} placeholder="One instruction per line" />
            </div>
            <details className="space-y-3 rounded-lg border p-3">
              <summary className="cursor-pointer text-sm">{occurrenceOnly ? "End date and location" : "End date, location and repeat"}</summary>
              <div><Label htmlFor="calendar-event-end-date">End date</Label><Input id="calendar-event-end-date" type="date" min={day} required value={endDay} onChange={e => setEndDay(e.target.value)} /></div>
              <div><Label htmlFor="calendar-event-location">Location</Label><Input id="calendar-event-location" value={location} onChange={e => setLocation(e.target.value)} /></div>
              <div><Label htmlFor="calendar-event-link">Meeting link</Label><Input id="calendar-event-link" type="url" value={meetingLink} onChange={e => setMeetingLink(e.target.value)} /></div>
              {!occurrenceOnly && <div>
                <Label htmlFor="calendar-event-repeat">Repeat</Label>
                <select id="calendar-event-repeat" value={recur} onChange={e => setRecur(e.target.value)} className="h-10 w-full rounded-md border bg-background px-2 text-sm">
                  <option value="">Never</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
                  {!["", "daily", "weekly", "monthly"].includes(recur) && <option value={recur}>Existing repeat rule</option>}
                </select>
              </div>}
              {recur && <div><Label htmlFor="calendar-event-until">Repeat until</Label><Input id="calendar-event-until" type="date" min={day} value={until} onChange={e => setUntil(e.target.value)} /></div>}
              {recur && <p className="text-xs text-muted-foreground">Repeats in {zone}.</p>}
            </details>
          </fieldset>
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
          <Button className="w-full" type="submit" disabled={saving} data-testid="button-save-event">
            {saving ? "Saving…" : occurrenceOnly ? "Save occurrence" : "Save event"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
