import { isCalendarEntryPath } from "@/lib/onboarding";

const planningPages = new Set([
  "/projects", "/relationships", "/community", "/spiritual", "/cosmic", "/cosmic-insights",
  "/goals", "/library", "/values-rules-profile", "/mood-tracker", "/finances", "/plans", "/feed",
  "/day/start",
  "/my-life",
  "/my-plan",
  "/weekly-review",
  "/calendar/manage", "/settings", "/tools", "/home/tools", "/workout", "/workout/analytics", "/meal-prep", "/shopping-list",
  "/journal", "/recovery", "/tasks", "/routines", "/app-tour",
]);

export function isPlanningPage(path: string) {
  return path.startsWith("/plans/") || path.startsWith("/community/") || path.startsWith("/routines/") || isCalendarEntryPath(path) || planningPages.has(path);
}
