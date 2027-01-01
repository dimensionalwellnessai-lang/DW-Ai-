import { saveCalendarEvent, type CalendarEvent as DeviceCalendarEvent } from "@/lib/guest-storage";
import type { CalendarEvent, InsertCalendarEvent } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useQuery } from "@tanstack/react-query";
import { guidedCalendarKey, guidedCalendarSource, type GuidedCalendarReport } from "@shared/guided-calendar-outcome";

export const calendarQueryKey = ["/api/calendar"] as const;
export type CalendarDraft = Omit<InsertCalendarEvent, "userId">;
export const calendarOutcomesPath = "/api/life-os/together/calendar-outcomes";
type CalendarOutcome = Pick<GuidedCalendarReport, "occurrenceKey" | "status">;

export function useCalendarOutcomes(owner?: string) {
  return useQuery<CalendarOutcome[]>({
    queryKey: [calendarOutcomesPath, owner],
    enabled: !!owner,
    retry: false,
    queryFn: async () => (await apiRequest("GET", calendarOutcomesPath)).json(),
  });
}

export function reportedCalendarStatus(event: CalendarEvent, outcomes?: readonly CalendarOutcome[]) {
  const source = guidedCalendarSource(event);
  if (source) {
    const key = guidedCalendarKey(source);
    return outcomes?.find(outcome => outcome.occurrenceKey === key)?.status;
  }
}

export async function createCalendarEvent(draft: CalendarDraft, requestId: string, expectedOwner?: string): Promise<CalendarEvent> {
  const response = await apiRequest("POST", "/api/calendar", { ...draft, requestId, expectedOwner });
  const event: CalendarEvent = await response.json();
  if (!event?.id || (expectedOwner && event.userId !== expectedOwner)) throw new Error("Calendar receipt unavailable");
  rememberCalendarEvent(event);
  return event;
}

export function rememberCalendarEvent(event: CalendarEvent) {
  const auth = queryClient.getQueryData<{ user?: { id: string } } | null>(["/api/auth/me"]);
  if (auth?.user?.id !== event.userId) return;
  queryClient.setQueryData<CalendarEvent[]>(calendarQueryKey, current =>
    [...(current ?? []).filter(other => other.id !== event.id), event]);
  void queryClient.invalidateQueries({ queryKey: calendarQueryKey });
}

export function calendarDetails(meta: unknown) {
  const value = meta as { isAllDay?: unknown; location?: unknown; meetingLink?: unknown } | null;
  return {
    isAllDay: value?.isAllDay === true,
    location: typeof value?.location === "string" ? value.location : null,
    meetingLink: typeof value?.meetingLink === "string" ? value.meetingLink : null,
  };
}

export async function calendarImportKey(draft: CalendarDraft) {
  const data = new TextEncoder().encode(JSON.stringify(draft));
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return "import:" + Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

export function localCalendarDraft(event: Omit<DeviceCalendarEvent, "id" | "createdAt" | "updatedAt">): CalendarDraft {
  return {
    title: event.title, description: event.description,
    startTime: new Date(event.startTime).toISOString(), endTime: new Date(event.endTime).toISOString(),
    dimensionTags: [...(event.dimension ? [event.dimension] : []), ...(event.tags || [])],
    isRecurring: event.recurring, recurrenceRule: event.recurrencePattern, recurrenceEndDate: event.recurrenceEndDate,
    linkedMeta: {
      isAllDay: event.isAllDay, location: event.location, meetingLink: event.virtualLink,
      reminders: event.reminders, relatedFoundationIds: event.relatedFoundationIds,
    },
  };
}

export async function scheduleDeviceActivity(
  event: Omit<DeviceCalendarEvent, "id" | "createdAt" | "updatedAt">,
  eventType: string,
  linkedRoute?: string,
  guidedSteps?: string[],
) {
  const auth = queryClient.getQueryData<{ user?: { id: string } } | null>(["/api/auth/me"]);
  if (auth === null) return saveCalendarEvent(event);
  if (!auth?.user?.id) throw new Error("Calendar account not verified");
  const draft = { ...localCalendarDraft(event), eventType, linkedRoute, ...(guidedSteps?.length ? {linkedMeta:{guidedSteps}} : {}) };
  return createCalendarEvent(draft, await calendarImportKey(draft), auth.user.id);
}
