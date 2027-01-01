import { and, eq } from "drizzle-orm";
import type { Express } from "express";
import { z } from "zod";
import {
  calendarMetadata, calendarOccurrenceMetadataKey, calendarOccurrenceOverrides, occurrenceDetailsSchema,
  type CalendarOccurrenceDetails, type CalendarOccurrenceOverride, type CalendarOccurrenceView,
} from "@shared/calendar-occurrence";
import { guidedCalendarKey } from "@shared/guided-calendar-outcome";
import { isTimezone, resolveCalendarOccurrence } from "@shared/operating-cycle";
import { calendarEvents, guidedCalendarReports, type CalendarEvent } from "@shared/schema";
import { db } from "../db";
import { requireAuth } from "./_shared";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Resolved = NonNullable<ReturnType<typeof resolveCalendarOccurrence>>;
const scope = z.object({
  id: z.string().min(1).max(128),
  slot: z.string().datetime().transform(value => new Date(value).toISOString()),
  timezone: z.string().min(1).max(80).refine(isTimezone),
});
const mutation = z.object({
  expectedOwner: z.string().min(1), revision: z.number().int().nonnegative(), details: occurrenceDetailsSchema.optional(),
}).strict();

async function view(tx: Tx, row: CalendarEvent, selected: Resolved): Promise<CalendarOccurrenceView> {
  const { originalStart, timezone, startTime, endTime, details, revision } = selected;
  const source = { eventId: row.id, occurrenceStart: originalStart, timezone };
  const [report] = await tx.select({ status: guidedCalendarReports.status }).from(guidedCalendarReports).where(and(
    eq(guidedCalendarReports.userId, row.userId), eq(guidedCalendarReports.occurrenceKey, guidedCalendarKey(source)),
  ));
  const linkedMeta = { ...calendarMetadata(row.linkedMeta) };
  delete linkedMeta[calendarOccurrenceMetadataKey];
  return {
    source, revision, guidedStatus: report?.status,
    event: {
      ...row, startTime, endTime, linkedMeta,
      ...(details ? {
        title: details.title, description: details.description, eventType: details.eventType,
        linkedMeta: { ...linkedMeta, isAllDay: details.isAllDay, location: details.location, meetingLink: details.meetingLink },
      } : {}),
    },
  };
}

export function registerCalendarOccurrenceRoutes(app: Express) {
  const path = "/api/calendar/:id/occurrences/:slot";
  app.get(path, requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const parsed = scope.safeParse({ ...req.params, timezone: req.query.timezone });
    if (!parsed.success) return res.status(400).json({ error: "Select a valid Calendar occurrence." });
    const { id, slot, timezone } = parsed.data;
    try {
      const result = await db.transaction(async tx => {
        const [row] = await tx.select().from(calendarEvents).where(and(
          eq(calendarEvents.id, id), eq(calendarEvents.userId, req.session.userId!),
        ));
        const selected = row && resolveCalendarOccurrence(row, slot, timezone);
        return selected ? view(tx, row, selected) : undefined;
      }, { isolationLevel: "repeatable read", accessMode: "read only" });
      return result ? res.json(result) : res.status(404).json({ error: "This occurrence is no longer available." });
    } catch {
      return res.status(503).json({ error: "Could not read this occurrence." });
    }
  });

  app.patch(path, requireAuth, (req, res) => change(req, res, "edited"));
  app.delete(path, requireAuth, (req, res) => change(req, res, "cancelled"));

  async function change(req: import("express").Request, res: import("express").Response, kind: CalendarOccurrenceOverride["kind"]) {
    res.set("Cache-Control", "private, no-store");
    const parsed = scope.safeParse({ ...req.params, timezone: req.query.timezone });
    const body = mutation.safeParse(req.body);
    if (!parsed.success || !body.success || (kind === "edited") !== Boolean(body.data.details)) {
      return res.status(400).json({ error: "Check the occurrence and its proposed changes." });
    }
    const owner = req.session.userId!;
    if (body.data.expectedOwner !== owner) return res.status(409).json({ error: "The signed-in account changed. Reopen Calendar to continue." });
    const { id, slot, timezone } = parsed.data;
    const details: CalendarOccurrenceDetails | undefined = body.data.details;
    try {
      const result = await db.transaction(async tx => {
        const [row] = await tx.select().from(calendarEvents).where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, owner))).for("update");
        if (!row?.isRecurring) return { status: 404, error: "This occurrence is no longer available." } as const;
        const overrides = calendarOccurrenceOverrides(row.linkedMeta);
        const previous = overrides.get(slot);
        if (previous?.kind === "cancelled" && kind === "cancelled") {
          return { status: 200, data: { success: true, eventId: id, occurrenceStart: slot, revision: previous.revision } } as const;
        }
        const selected = resolveCalendarOccurrence(row, slot, timezone);
        if (!selected) return { status: 404, error: "This occurrence is no longer available." } as const;
        if (details && previous?.kind === "edited" && JSON.stringify(previous.details) === JSON.stringify(details)) {
          return { status: 200, data: await view(tx, row, selected) } as const;
        }
        if (body.data.revision !== selected.revision) return { status: 409, error: "This occurrence changed. Reopen it to review the latest version." } as const;
        const update = { revision: selected.revision + 1, originalEnd: selected.originalEnd, timezone: selected.timezone };
        const override: CalendarOccurrenceOverride = details ? { ...update, kind: "edited", details } : { ...update, kind: "cancelled" };
        overrides.set(slot, override);
        const linkedMeta = { ...calendarMetadata(row.linkedMeta), recurrenceTimezone: selected.timezone,
          [calendarOccurrenceMetadataKey]: Object.fromEntries(overrides) };
        await tx.update(calendarEvents).set({ linkedMeta }).where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, owner)));
        if (kind === "cancelled") return { status: 200, data: { success: true, eventId: id, occurrenceStart: slot, revision: update.revision } } as const;
        const saved = { ...row, linkedMeta };
        return { status: 200, data: await view(tx, saved, resolveCalendarOccurrence(saved, slot, timezone)!) } as const;
      });
      return result.status === 200 ? res.json(result.data) : res.status(result.status).json({ error: result.error });
    } catch {
      return res.status(503).json({ error: "Calendar could not confirm this change." });
    }
  }
}
