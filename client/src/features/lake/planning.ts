import { isCalendarEntryPath } from "@/lib/onboarding";

const planningPages = new Set([
  "/day/start",
  "/my-life",
  "/my-plan",
  "/weekly-review",
  "/calendar/manage",
]);

export function isPlanningPage(path: string) {
  return isCalendarEntryPath(path) || planningPages.has(path);
}
