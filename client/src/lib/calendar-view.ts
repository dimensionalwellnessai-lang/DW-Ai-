import { format } from "date-fns";
import { calendarDate } from "@/lib/calendar-activity";
import { isTimezone, type CycleAgendaItem } from "@shared/operating-cycle";

export const calendarViews = ["agenda", "day", "week", "month", "events"] as const;
export type CalendarViewMode = (typeof calendarViews)[number];

function readView(value: string | null): CalendarViewMode | undefined {
  return calendarViews.find(view => view === value);
}

export function calendarViewHref(view: CalendarViewMode, date?: Date): string {
  const params = new URLSearchParams({ view });
  if (date) params.set("date", format(date, "yyyy-MM-dd"));
  return "/calendar?" + params;
}

export function calendarLocalDate(date: Date, timezone?: string): string {
  if (!timezone) return format(date, "yyyy-MM-dd");
  const parts = new Intl.DateTimeFormat("en", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  return ["year", "month", "day"].map(type => parts.find(part => part.type === type)?.value).join("-");
}

export function calendarOccurrenceZone(value: string | null): string | undefined {
  return value && value.length <= 80 && isTimezone(value) ? value : undefined;
}

export function calendarOccurrenceApiPath(eventId: string, occurrenceStart: string, timezone: string): string {
  return "/api/calendar/" + encodeURIComponent(eventId) + "/occurrences/" + encodeURIComponent(occurrenceStart) +
    "?" + new URLSearchParams({ timezone });
}

export function calendarEventHref(id: string, date?: Date, from: CalendarViewMode = "events", occurrenceStart?: string | null, timezone?: string): string {
  const params = new URLSearchParams({ view: "event", selected: id, from });
  if (date) params.set("date", format(date, "yyyy-MM-dd"));
  if (occurrenceStart) params.set("occurrence", occurrenceStart);
  if (occurrenceStart && timezone) params.set("zone", timezone);
  return "/calendar?" + params;
}

export function calendarAgendaItemHref(item: Pick<CycleAgendaItem, "id" | "kind" | "start" | "calendarSource" | "external">, from: CalendarViewMode = "day", returnDate?: Date, timezone?: string): string | undefined {
  const start = calendarDate(item.start);
  if (!start) return;
  const date = returnDate ?? start;
  if (item.calendarSource) return calendarEventHref(item.calendarSource.eventId, date, from, item.calendarSource.occurrenceStart, item.calendarSource.timezone);
  const kind = item.external ? "external" : item.kind;
  if (kind === "event") return;
  return "/calendar?" + new URLSearchParams({
    view: "event", from, date: format(date, "yyyy-MM-dd"), kind,
    selected: item.id, occurrence: item.start,
    ...(timezone ? { zone: timezone } : {}),
  });
}

export function readCalendarView(search: string, today = new Date()) {
  const params = new URLSearchParams(search);
  const requestedView = params.get("view");
  const eventId = params.get("selected") || null;
  const kind = params.get("kind");
  const showingEvent = requestedView === "event" || Boolean(eventId);
  const dateParam = params.get("date") ?? "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? calendarDate(dateParam) : null;
  const view = readView(requestedView) ?? (showingEvent ? "events" : "agenda");
  return {
    date: date ?? today,
    view: showingEvent ? "events" as const : view,
    showingEvent,
    eventId,
    detailKind: kind === "external" || kind === "routine" || kind === "task" ? kind : "event" as const,
    occurrenceStart: params.get("occurrence"),
    occurrenceZone: calendarOccurrenceZone(params.get("zone")),
    returnView: showingEvent ? readView(params.get("from")) ?? view : view,
  };
}
