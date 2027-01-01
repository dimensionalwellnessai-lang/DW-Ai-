import { serverCalendarInfo } from "./life-calendar-sync";
import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { readLifeOs } from "./life-os-store";
import { externalEvents } from "@shared/life-os";
import { db } from "../db";
import { agendaFor, applyAgendaGuidedReports, type CycleInput } from "@shared/operating-cycle";
import { guidedCalendarKey } from "@shared/guided-calendar-outcome";
import { occurrenceKey, transitionStatuses, type TransitionStatus } from "@shared/transitions";
import {
  adaptiveTransitionRecords,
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

async function readAgendaSources(tx: Tx, userId: string, now: number) {
  const [userTasks, events, blocks, personal] = await Promise.all([
    tx.select().from(tasks).where(eq(tasks.userId, userId)),
    tx.select().from(calendarEvents).where(eq(calendarEvents.userId, userId)),
    tx.select().from(scheduleBlocks).where(eq(scheduleBlocks.userId, userId)),
    readLifeOs(userId, tx),
  ]);
  return {
    tasks: userTasks,
    events: [...events, ...externalEvents(personal, events, userTasks)],
    externalCalendar: serverCalendarInfo(personal, now),
    blocks,
  };
}

/** Reported time can differ from the activity date. Read outcomes for these
 * exact owned occurrences even when the selected week is historical. */
export async function readCalendarAgenda(tx: Tx, userId: string, start: number, end: number, zone: string) {
  const input = await readAgendaSources(tx, userId, Date.now());
  const agenda = agendaFor(input, start, end, zone);
  const keys = agenda.items.flatMap(item => item.calendarSource ? [guidedCalendarKey(item.calendarSource)] : []);
  const routineKeys = new Map(agenda.items.flatMap(item =>
    item.kind === "routine" && item.scheduleBlockId && !item.external && !item.calendarSource
      ? [[item.id, occurrenceKey("routine", item.scheduleBlockId, item.start, item.end)] as const]
      : []));
  const [reports, routineRecords] = await Promise.all([
    keys.length ? tx.select({
      occurrenceKey: guidedCalendarReports.occurrenceKey, status: guidedCalendarReports.status,
    }).from(guidedCalendarReports).where(and(
      eq(guidedCalendarReports.userId, userId), inArray(guidedCalendarReports.occurrenceKey, keys),
    )) : [],
    routineKeys.size ? tx.select({
      key: adaptiveTransitionRecords.occurrenceKey, status: adaptiveTransitionRecords.status, revision: adaptiveTransitionRecords.revision,
    }).from(adaptiveTransitionRecords).where(and(
      eq(adaptiveTransitionRecords.userId, userId), inArray(adaptiveTransitionRecords.occurrenceKey, [...routineKeys.values()]),
    )) : [],
  ]);
  const records = new Map(routineRecords.map(record => [record.key, record]));
  const items = applyAgendaGuidedReports(agenda.items, reports).map(item => {
    const key = routineKeys.get(item.id);
    if (!key) return item;
    const saved = records.get(key);
    const status = saved?.status as TransitionStatus | undefined;
    const routineTransition = status && transitionStatuses.includes(status) && saved
      ? { status, revision: saved.revision }
      : { status: "pending" as const, revision: 0 };
    return { ...item, routineTransition, completed: routineTransition.status === "completed" };
  });
  return { ...agenda, items, calendar: input.externalCalendar ?? null };
}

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
    agendaSources,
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
    readAgendaSources(tx, userId, now),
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
  return {
    ...agendaSources,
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
    habits: userHabits,
    habitLogs: logs,
  };
}
