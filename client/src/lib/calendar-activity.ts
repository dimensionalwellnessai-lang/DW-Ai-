import { format, isValid, parseISO } from "date-fns";

type ActivityLink = {
  linkedRoute?: string | null;
  linkedType?: string | null;
  linkedId?: string | null;
};

const activitySections: Record<string, string> = {
  workout: "/workout",
  meal: "/meal-prep",
  routine: "/routines",
  meditation: "/spiritual",
  wake_up: "/systems/wake-up",
  wind_down: "/systems/wind-down",
  meal_prep: "/meal-prep",
  learning: "/guidance",
};

export function calendarActivityHref(event: ActivityLink): string | undefined {
  const route = event.linkedRoute || (
    event.linkedType ? activitySections[event.linkedType] : undefined
  );
  if (!route?.startsWith("/") || route.startsWith("//") || route.includes("\\")) {
    return undefined;
  }

  const origin = "https://dwai.invalid";
  const url = new URL(route, origin);
  if (url.origin !== origin) return undefined;
  // These spellings were written by older schedule and import flows.
  if (url.pathname === "/talk-it-out") url.pathname = "/talk";
  const legacyWorkout = url.pathname === "/workouts";
  if (legacyWorkout) url.pathname = "/workout";

  const usesSelected = url.pathname === "/routines" ||
    (url.pathname === "/workout" && !legacyWorkout && event.linkedType === "workout") ||
    (url.pathname === "/meal-prep" && event.linkedType === "meal" && !url.searchParams.has("plan")) ||
    url.pathname === "/daily-schedule";
  if (usesSelected && event.linkedId && !url.searchParams.has("selected")) {
    url.searchParams.set("selected", event.linkedId);
  }
  return url.pathname + url.search + url.hash;
}

export function calendarDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}(?:[T ]|$)/.test(value)) return null;
  const date = parseISO(value);
  return isValid(date) ? date : null;
}

export function calendarDayHref(date: Date, eventId?: string): string {
  const params = new URLSearchParams({ date: format(date, "yyyy-MM-dd") });
  if (eventId) params.set("selected", eventId);
  return "/daily-schedule?" + params;
}
