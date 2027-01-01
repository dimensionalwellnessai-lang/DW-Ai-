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
  timezone: z.string().min(1).max(80).optional(),
}).strict();
const occurrenceKeySchema = z.tuple([
  guidedCalendarSourceSchema.shape.eventId,
  guidedCalendarSourceSchema.shape.occurrenceStart,
]);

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

/** A one-off event keeps its identity when moved. A series uses the exact UTC
 * start of the selected occurrence and the zone used to expand the series. */
export function guidedCalendarSource(event: CalendarSourceEvent, timezone?: string): GuidedCalendarSource | undefined {
  if (!event.isRecurring) return { eventId: event.id, occurrenceStart: null };
  if (!z.string().datetime({ offset: true }).safeParse(event.startTime).success) return undefined;
  const time = Date.parse(event.startTime);
  if (!Number.isFinite(time)) return undefined;
  return { eventId: event.id, occurrenceStart: new Date(time).toISOString(), ...(timezone ? { timezone } : {}) };
}

export function guidedCalendarKey(source: GuidedCalendarSource): string {
  return JSON.stringify([source.eventId, source.occurrenceStart]);
}

export function readGuidedCalendarKey(key: string): GuidedCalendarSource | undefined {
  try {
    const parsed = occurrenceKeySchema.safeParse(JSON.parse(key));
    if (parsed.success) return { eventId: parsed.data[0], occurrenceStart: parsed.data[1] };
  } catch {
    // Historical receipt text can still be shown without an actionable link.
  }
}
