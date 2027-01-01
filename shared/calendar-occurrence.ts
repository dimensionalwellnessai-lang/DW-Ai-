import { z } from "zod";
import type { GuidedCalendarSource, GuidedCalendarStatus } from "./guided-calendar-outcome";
import type { CalendarEvent } from "./schema";

export const calendarOccurrenceMetadataKey = "calendarOccurrenceOverrides";

export const occurrenceDetailsSchema = z.object({
  title: z.string().trim().min(1).max(300),
  description: z.string().max(50_000).nullable(),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  eventType: z.string().min(1).max(80).nullable(),
  isAllDay: z.boolean(),
  location: z.string().max(500).nullable(),
  meetingLink: z.string().url().max(2000).refine(value => /^https?:\/\//i.test(value)).nullable(),
}).strict().refine(details => Date.parse(details.endTime) > Date.parse(details.startTime));
export type CalendarOccurrenceDetails = z.infer<typeof occurrenceDetailsSchema>;

const occurrenceVersion = {
  revision: z.number().int().positive(),
  originalEnd: z.string().datetime(),
  timezone: z.string().min(1).max(80),
};
const overrideSchema = z.discriminatedUnion("kind", [
  z.object({ ...occurrenceVersion, kind: z.literal("cancelled") }).strict(),
  z.object({ ...occurrenceVersion, kind: z.literal("edited"), details: occurrenceDetailsSchema }).strict(),
]);
export type CalendarOccurrenceOverride = z.infer<typeof overrideSchema>;

export function calendarMetadata(metadata: unknown): Record<string, unknown> {
  return metadata && typeof metadata === "object" && !Array.isArray(metadata) ? metadata as Record<string, unknown> : {};
}

/** Only the occurrence action can change the stored exception map. */
export function omitCalendarOccurrenceOverrides(metadata: unknown): unknown {
  const record = calendarMetadata(metadata);
  if (!Object.hasOwn(record, calendarOccurrenceMetadataKey)) return metadata;
  const clone = { ...record };
  delete clone[calendarOccurrenceMetadataKey];
  return clone;
}

export function calendarOccurrenceOverrides(metadata: unknown): Map<string, CalendarOccurrenceOverride> {
  const overrides = calendarMetadata(calendarMetadata(metadata)[calendarOccurrenceMetadataKey]);
  const valid = new Map<string, CalendarOccurrenceOverride>();
  for (const [identity, override] of Object.entries(overrides)) {
    const result = overrideSchema.safeParse(override);
    if (result.success && z.string().datetime().safeParse(identity).success) valid.set(identity, result.data);
  }
  return valid;
}

export type CalendarOccurrenceView = {
  event: CalendarEvent;
  source: GuidedCalendarSource;
  revision: number;
  guidedStatus?: GuidedCalendarStatus;
};
