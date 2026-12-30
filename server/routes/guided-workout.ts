import { sql } from "drizzle-orm";
import { z } from "zod";
import { calendarEvents } from "@shared/schema";
import { agendaFor, isTimezone } from "@shared/operating-cycle";
import { ids, instructions, type Move } from "@shared/guided-workout";
import { readCycle } from "../lib/operating-cycle-read";
import type { Express } from "express";
import { and, eq, desc } from "drizzle-orm";
import { workoutSessions, workoutSessionSteps } from "@shared/schema";
import { logSchema, timed, moves } from "@shared/guided-workout";
import { db } from "../db";
import { requireAuth } from "./_shared";
import { actionIds } from "../lib/operating-cycle-action";

export function registerGuidedWorkout(app: Express) {
  const path = "/api/operating-cycle/workouts";
  app.post(path + "/schedule", requireAuth, async (req, res) => {
    const parsed = z
      .object({
        start: z.string().datetime(),
        timezone: z.string().refine(isTimezone),
        minutes: z.number().int().min(5).max(120),
        sets: z.number().int().min(1).max(3),
        reps: z.number().int().min(1).max(20),
        list: z
          .array(z.enum(ids as [Move, ...Move[]]))
          .min(1)
          .max(ids.length),
      })
      .strict()
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Check the workout details." });
    const { start, timezone, minutes, sets, reps, list } = parsed.data;
    const a = Date.parse(start),
      b = a + minutes * 60000,
      userId = req.session.userId!;
    if (a <= Date.now() || new Set(list).size !== list.length)
      return res.status(400).json({ error: "Select a future workout." });
    try {
      const saved = await db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
        const agenda = agendaFor(await readCycle(tx, userId), a, b, timezone);
        if (agenda.items.some(item => item.start < item.end) || agenda.uncertain.length) return false;
        await tx
          .insert(calendarEvents)
          .values({
            userId,
            title: "Guided workout",
            startTime: start,
            endTime: new Date(b).toISOString(),
            description:
              instructions(list, sets, reps) + "\nRest as needed. Stop for pain or dizziness.",
            eventType: "workout",
            linkedRoute: "/my-plan?view=movement",
          });
        return true;
      });
      if (!saved)
        return res.status(409).json({ error: "Schedule conflicts or cannot be verified." });
      res.status(201).json({ saved: true });
    } catch {
      res.status(500).json({ error: "Unable to verify the schedule." });
    }
  });
  app.get(path, requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    try {
      const rows = await db
        .select({ at: workoutSessions.completedAt, metadata: workoutSessions.metadata })
        .from(workoutSessions)
        .where(
          and(
            eq(workoutSessions.userId, req.session.userId!),
            eq(workoutSessions.title, "Guided practice"),
            eq(workoutSessions.status, "completed")
          )
        )
        .orderBy(desc(workoutSessions.completedAt))
        .limit(30);
      res.json(
        rows.flatMap((r) => {
          const result = logSchema.safeParse(r.metadata);
          return result.success ? [{ at: r.at, ...result.data }] : [];
        })
      );
    } catch {
      res.status(500).json({ error: "Unable to read workout history." });
    }
  });
  app.post(path, requireAuth, async (req, res) => {
    const result = logSchema.safeParse(req.body);
    if (!result.success) return res.status(400).json({ error: "Check your activity totals." });
    const userId = req.session.userId!,
      data = result.data,
      id = "practice-" + actionIds(userId, data.requestId).eventId;
    try {
      const ok = await db.transaction(async (tx) => {
        const rows = await tx
          .insert(workoutSessions)
          .values({
            id,
            userId,
            title: "Guided practice",
            status: "completed",
            sessionType: "custom",
            voiceCoachEnabled: false,
            completedAt: new Date(),
            metadata: data,
          })
          .onConflictDoNothing()
          .returning({ id: workoutSessions.id });
        if (!rows.length) {
          const [prior] = await tx
            .select()
            .from(workoutSessions)
            .where(and(eq(workoutSessions.id, id), eq(workoutSessions.userId, userId)));
          const saved = logSchema.safeParse(prior?.metadata);
          return saved.success && JSON.stringify(saved.data) === JSON.stringify(data);
        }
        await tx
          .insert(workoutSessionSteps)
          .values(
            data.entries.map(({ move, values }, stepIndex) => ({
              sessionId: id,
              userId,
              stepIndex,
              title: moves[move][0],
              completed: true,
              ...(timed(move)
                ? { stepType: "timed", durationSeconds: values.reduce((a, b) => a + b, 0) * 60 }
                : {
                    stepType: "strength",
                    setsCompleted: values.length,
                    repsPerSet: JSON.stringify(values),
                  }),
            }))
          );
        return true;
      });
      if (!ok)
        return res
          .status(409)
          .json({ error: "This log has already been saved with different values." });
      res.json({ id });
    } catch {
      res.status(500).json({ error: "Could not confirm workout log." });
    }
  });
}
