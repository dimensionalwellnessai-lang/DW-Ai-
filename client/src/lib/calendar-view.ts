import { format } from "date-fns";
import { calendarDate } from "@/lib/calendar-activity";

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

export function calendarEventHref(id: string, date?: Date, from: CalendarViewMode = "events"): string {
  const params = new URLSearchParams({ view: "event", selected: id, from });
  if (date) params.set("date", format(date, "yyyy-MM-dd"));
  return "/calendar?" + params;
}

export function readCalendarView(search: string, today = new Date()) {
  const params = new URLSearchParams(search);
  const requestedView = params.get("view");
  const eventId = params.get("selected") || null;
  const showingEvent = requestedView === "event" || Boolean(eventId);
  const dateParam = params.get("date") ?? "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? calendarDate(dateParam) : null;
  const view = readView(requestedView) ?? (showingEvent ? "events" : "agenda");
  return {
    date: date ?? today,
    view: showingEvent ? "events" as const : view,
    showingEvent,
    eventId,
    returnView: showingEvent ? readView(params.get("from")) ?? view : view,
  };
}
