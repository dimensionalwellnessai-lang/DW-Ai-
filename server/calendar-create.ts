import { and, eq } from "drizzle-orm";
import { createHash } from "node:crypto";
import { z } from "zod";
import { calendarEvents, insertCalendarEventSchema } from "@shared/schema";
import { omitCalendarOccurrenceOverrides } from "@shared/calendar-occurrence";
import { db } from "./db";
import { storage } from "./storage";

const calendarRequest = z.string().regex(/^[a-zA-Z0-9:_-]{1,180}$/);
function occurrenceId(ownerId: string, requestId: string) {
  const hex = createHash("sha256").update(JSON.stringify(["dwai-calendar", ownerId, requestId])).digest("hex");
  // Version 8 is an application-defined UUID. Keep the existing UUID shape.
  return [hex.slice(0, 8), hex.slice(8, 12), "8" + hex.slice(13, 16), "a" + hex.slice(17, 20), hex.slice(20, 32)].join("-");
}

export async function createCalendarOccurrence(body: Record<string, unknown>, ownerId: string) {
  const data = insertCalendarEventSchema.parse({ ...body, linkedMeta: omitCalendarOccurrenceOverrides(body.linkedMeta), userId: ownerId });
  if (body.requestId === undefined) return storage.createCalendarEvent(data);

  const requestId = calendarRequest.parse(body.requestId);
  const start = Date.parse(data.startTime);
  const end = Date.parse(data.endTime);
  if (!data.title.trim() || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    throw new z.ZodError([{ code: "custom", path: ["startTime"], message: "Enter a title and a time range that ends after it starts." }]);
  }

  const id = occurrenceId(ownerId, requestId);
  const [created] = await db.insert(calendarEvents).values({ ...data, id }).onConflictDoNothing().returning();
  if (created) return created;
  const [existing] = await db.select().from(calendarEvents)
    .where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, ownerId)));
  if (!existing) throw new Error("Calendar occurrence unavailable");
  return existing;
}
