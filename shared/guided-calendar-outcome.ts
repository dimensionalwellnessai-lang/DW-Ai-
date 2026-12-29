import { z } from "zod";

export const guidedCalendarStatuses = ["completed", "partial", "continue_later"] as const;
export type GuidedCalendarStatus = (typeof guidedCalendarStatuses)[number];

export const guidedCalendarStatusLabels: Record<GuidedCalendarStatus, string> = {
  completed: "Reported complete",
  partial: "Reported partial progress",
  continue_later: "Continue later",
};

export const guidedCalendarSourceSchema = z.object({
  eventId: z.string().min(1).max(128),
  occurrenceStart: z.string().datetime().nullable(),
}).strict();

export type GuidedCalendarSource = z.infer<typeof guidedCalendarSourceSchema>;
export const guidedCalendarReceiptSchema = z.object({
  revision: z.number().int().positive(),
  status: z.enum(guidedCalendarStatuses),
  reportedAt: z.string().datetime(),
}).strict();

export type GuidedCalendarReport = {
  occurrenceKey: string;
  eventId: string;
  title: string;
  status: GuidedCalendarStatus;
  reportedAt: Date | string;
};

type CalendarSourceEvent = {
  id: string;
  startTime: string;
  isRecurring?: boolean | null;
};

/** A one-off event keeps its identity when moved. A series needs an exact,
 * timezone-qualified occurrence; Calendar currently opens its saved base. */
export function guidedCalendarSource(event: CalendarSourceEvent): GuidedCalendarSource | undefined {
  if (!event.isRecurring) return { eventId: event.id, occurrenceStart: null };
  if (!z.string().datetime({ offset: true }).safeParse(event.startTime).success) return undefined;
  const time = Date.parse(event.startTime);
  if (!Number.isFinite(time)) return undefined;
  return { eventId: event.id, occurrenceStart: new Date(time).toISOString() };
}

export function guidedCalendarKey(source: GuidedCalendarSource): string {
  return JSON.stringify([source.eventId, source.occurrenceStart]);
}
