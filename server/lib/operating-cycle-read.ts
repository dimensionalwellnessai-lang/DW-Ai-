import { serverCalendarInfo } from "./life-calendar-sync";
import { and, desc, eq, gte } from "drizzle-orm";
import { readLifeOs } from "./life-os-store";
import { externalEvents } from "@shared/life-os";
import { db } from "../db";
import type { CycleInput } from "@shared/operating-cycle";
import {
  calendarEvents,
  dwFollowups,
  dwInsights,
  goals,
  guidedCalendarReports,
  habits,
  habitLogs,
  lifeSystemPillars,
  lifeSystemProjects,
  onboardingProfiles,
  projects,
  projectMilestones,
  routines,
  scheduleBlocks,
  tasks,
} from "@shared/schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function readCycle(tx: Tx, userId: string, now = Date.now()): Promise<CycleInput> {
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
    milestones,
    savedRoutines,
    calendarReports,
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
          gte(habitLogs.completedAt, new Date(now - 8 * 86400000))
        )
      ),
    tx.select({
      id: projectMilestones.id, projectId: projectMilestones.projectId,
      title: projectMilestones.title, dueDate: projectMilestones.dueDate, doneAt: projectMilestones.doneAt,
    }).from(projectMilestones).innerJoin(projects, eq(projectMilestones.projectId, projects.id))
      .where(eq(projects.userId, userId)),
    tx.select({id: routines.id, name: routines.name, steps: routines.steps, isActive: routines.isActive})
      .from(routines).where(eq(routines.userId, userId)),
    tx.select({
      occurrenceKey: guidedCalendarReports.occurrenceKey,
      eventId: guidedCalendarReports.eventId,
      title: guidedCalendarReports.title,
      status: guidedCalendarReports.status,
      reportedAt: guidedCalendarReports.reportedAt,
    }).from(guidedCalendarReports).where(and(
      eq(guidedCalendarReports.userId, userId),
      gte(guidedCalendarReports.reportedAt, new Date(now - 8 * 86400000)),
    )),
  ]);
  const personal=await readLifeOs(userId,tx);
  return {
    profile,
    pillars,
    goals: userGoals,
    projects: userProjects,
    milestones,
    guidedCalendarReports: calendarReports,
    routines: savedRoutines,
    lifeProjects,
    insights,
    followups,
    tasks: userTasks,
    events:[...events,...externalEvents(personal,events,userTasks)],
    externalCalendar:serverCalendarInfo(personal,now),
    blocks,
    habits: userHabits,
    habitLogs: logs,
  };
}
