import type { Express } from "express";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import { requireAuth } from "./_shared";
import { buildOperatingCycle, isTimezone, type CycleInput } from "@shared/operating-cycle";
import {
  calendarEvents,
  dwFollowups,
  dwInsights,
  goals,
  habits,
  habitLogs,
  lifeSystemPillars,
  lifeSystemProjects,
  onboardingProfiles,
  projects,
  scheduleBlocks,
  tasks,
} from "@shared/schema";
import { CycleError, planAction, scheduleRequestSchema } from "../lib/operating-cycle-action";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
async function readCycle(tx: Tx, userId: string): Promise<CycleInput> {
  // Every source is scoped to the authenticated user, including logs via habit ownership.
  const [profile] = await tx
    .select()
    .from(onboardingProfiles)
    .where(eq(onboardingProfiles.userId, userId))
    .limit(1);
  const [
    pillars,
    userGoals,
    userProjects,
    lifeProjects,
    insights,
    followups,
    userTasks,
    events,
    blocks,
    userHabits,
    logs,
  ] = await Promise.all([
    tx.select().from(lifeSystemPillars).where(eq(lifeSystemPillars.userId, userId)),
    tx.select().from(goals).where(eq(goals.userId, userId)).orderBy(desc(goals.createdAt)),
    tx.select().from(projects).where(eq(projects.userId, userId)).orderBy(desc(projects.createdAt)),
    tx.select().from(lifeSystemProjects).where(eq(lifeSystemProjects.userId, userId)),
    tx
      .select()
      .from(dwInsights)
      .where(eq(dwInsights.userId, userId))
      .orderBy(desc(dwInsights.createdAt))
      .limit(5),
    tx
      .select()
      .from(dwFollowups)
      .where(eq(dwFollowups.userId, userId))
      .orderBy(desc(dwFollowups.createdAt)),
    tx.select().from(tasks).where(eq(tasks.userId, userId)),
    tx.select().from(calendarEvents).where(eq(calendarEvents.userId, userId)),
    tx.select().from(scheduleBlocks).where(eq(scheduleBlocks.userId, userId)),
    tx.select().from(habits).where(eq(habits.userId, userId)),
    tx
      .select({ habitId: habitLogs.habitId, completedAt: habitLogs.completedAt })
      .from(habitLogs)
      .innerJoin(habits, eq(habitLogs.habitId, habits.id))
      .where(
        and(
          eq(habits.userId, userId),
          gte(habitLogs.completedAt, new Date(Date.now() - 2 * 86400000))
        )
      ),
  ]);
  return {
    profile,
    pillars,
    goals: userGoals,
    projects: userProjects,
    lifeProjects,
    insights,
    followups,
    tasks: userTasks,
    events,
    blocks,
    habits: userHabits,
    habitLogs: logs,
  };
}

export function registerOperatingCycleRoutes(app: Express) {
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
