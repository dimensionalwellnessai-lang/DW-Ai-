import {dayCheckSchema} from "@shared/day-adjustment";
import {readDayAdjustment} from "../lib/day-adjustment-chat";
import { registerRecoveryRoutes } from "./recovery";
import { registerTogether } from "./together";
import { registerGuidedWorkout } from "./guided-workout";
import { registerKnowledgeRoutes } from "./knowledge";
import { registerExecutionRoutes } from "./execution";
import { registerJourney } from "../lib/journey";
import type { Express } from "express";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import { requireAuth } from "./_shared";
import { agendaDateBounds, buildOperatingCycle, isTimezone, MAX_AGENDA_DAYS, type CycleAgendaView } from "@shared/operating-cycle";
import { tasks, calendarEvents } from "@shared/schema";
import { readCalendarAgenda, readCycle } from "../lib/operating-cycle-read";
import { CycleError, planAction, scheduleRequestSchema } from "../lib/operating-cycle-action";

import { getOperatingCycleStatus, setOperatingCyclePreferences } from "../operating-cycle-scheduler";

export function registerOperatingCycleRoutes(app: Express) {
  registerJourney(app);
  registerGuidedWorkout(app);
  registerTogether(app);
  registerExecutionRoutes(app);
  registerKnowledgeRoutes(app);
  registerRecoveryRoutes(app);
  app.post("/api/operating-cycle/adjust-day",requireAuth,async(req,res)=>{
    const check=dayCheckSchema.safeParse(req.body);
    const timezone = z.string().max(80).refine(isTimezone).optional().safeParse(req.query.timezone);
    if(!check.success||!timezone.success)return res.status(400).json({error:"Check the changes and time zone before reviewing your day."});
    try{res.set("Cache-Control","private,no-store").json(await readDayAdjustment(req.session.userId!,check.data,Date.now(),timezone.data));}
    catch{return res.status(503).json({error:"Could not confirm your current saved day. No changes made."});}
  });
  app.get("/api/operating-cycle/proactive", requireAuth, async (req, res) => {
    try {
      res.set("Cache-Control","private, no-store").json(await getOperatingCycleStatus(req.session.userId!));
    } catch { res.status(500).json({error:"Could not load background check-ins."}); }
  });
  app.put("/api/operating-cycle/proactive", requireAuth, async (req, res) => {
    const parsed = z.object({
      enabled:z.boolean(), attentionEnabled:z.boolean(),
      timezone:z.string().min(1).max(80).refine(isTimezone),
    }).strict().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({error:"Check your background check-in preferences."});
    try {
      res.set("Cache-Control","private, no-store").json(await setOperatingCyclePreferences(req.session.userId!,parsed.data));
    } catch { res.status(500).json({error:"Could not save background check-ins."}); }
  });
  app.get("/api/operating-cycle", requireAuth, async (req, res) => {
    const parsed = z.string().min(1).max(80).refine(isTimezone).safeParse(req.query.timezone);
    if (!parsed.success) return res.status(400).json({ error: "A valid time zone is required." });
    try {
      const input = await db.transaction((tx) => readCycle(tx, req.session.userId!), {
        isolationLevel: "repeatable read",
        accessMode: "read only",
      });
      res
        .set("Cache-Control", "private, no-store")
        .json(buildOperatingCycle(input, Date.now(), parsed.data));
    } catch {
      res.status(500).json({ error: "Could not load your operating cycle." });
    }
  });
  app.get("/api/operating-cycle/agenda",requireAuth,async(req,res)=>{
    res.set("Cache-Control","private, no-store");
    const query = z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      timezone: z.string().min(1).max(80).refine(isTimezone),
      days: z.coerce.number().int().min(1).max(MAX_AGENDA_DAYS).optional(),
    }).safeParse(req.query);
    if(!query.success)return res.status(400).json({error:"Select a valid date, timezone and calendar range."});
    const { date, timezone, days } = query.data;
    let range:[number,number];
    try{range=agendaDateBounds(date, days ?? 1, timezone);}
    catch{return res.status(400).json({error:"Select a valid local calendar date."});}
    try{
      const agenda = await db.transaction(tx => readCalendarAgenda(tx, req.session.userId!, ...range, timezone), {
        isolationLevel: "repeatable read", accessMode: "read only",
      });
      res.json({ ...query.data, ...agenda } satisfies CycleAgendaView);
    }catch{res.status(500).json({error:"Could not verify the saved schedule."});}
  });
  app.post("/api/operating-cycle/actions", requireAuth, async (req, res) => {
    const parsed = scheduleRequestSchema.safeParse(req.body);
    if (!parsed.success)
      return res
        .status(400)
        .json({ error: "Check the action, time and duration before approving." });
    const userId = req.session.userId!;
    try {
      const result = await db.transaction(async (tx) => {
        // Serialize operating-cycle approvals for this user; the linked pair is atomic.
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
        const input = await readCycle(tx, userId);
        const plan = planAction(input, userId, parsed.data, Date.now());
        if (!plan.replay) {
          await tx.insert(tasks).values({ ...plan.task, id: plan.taskId });
          await tx.insert(calendarEvents).values({ ...plan.event, id: plan.eventId });
        }
        return { taskId: plan.taskId, eventId: plan.eventId, replay: plan.replay };
      });
      res.status(result.replay ? 200 : 201).json(result);
    } catch (error) {
      if (error instanceof CycleError)
        return res.status(error.status).json({ error: error.message });
      res
        .status(500)
        .json({ error: "Could not schedule the action. Retry using the same approval." });
    }
  });
}
