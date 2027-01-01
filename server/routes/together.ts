import { recordGuidedWorkout } from "./guided-record";
import {z} from "zod";
import {answerGuided} from "../lib/together-conversation";
import type { Express } from "express";
import { randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { calendarEvents, guidedCalendarReports, scheduleBlocks, tasks, togetherSessions } from "@shared/schema";
import {
  change, guidedActivityFinished, matchesGuidedActivity, recordSchema, reportGuidedCalendar,
  type RecordState, type SavedActivity, type ScheduledSource, type Session, type TogetherWorkspaceState,
} from "@shared/together";
import {
  guidedCalendarKey,
  guidedCalendarStatuses,
  type GuidedCalendarSource,
} from "@shared/guided-calendar-outcome";
import { agendaFor, isGuidedCalendarOccurrence, isTimezone, resolveCalendarOccurrence, scheduledTaskRange } from "@shared/operating-cycle";
import { db } from "../db";
import { requireAuth } from "./_shared";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function workspaceView(record: RecordState, saved: SavedActivity[] = []): TogetherWorkspaceState {
  return {
    revision: record.revision, session: record.session,
    ...(saved.length ? { savedActivities: saved.map(({ id, session }) => ({
      id, plan: session.plan, entryPlan: session.entryPlan, index: session.index, finished: guidedActivityFinished(session),
    })) } : {}),
  };
}

function parkActivity(active: Session | null | undefined, saved: SavedActivity[]): SavedActivity[] {
  if (!active) return saved;
  return [{ id: randomUUID(), session: change(active, "pause", Date.now()) }, ...saved];
}

async function writeWorkspace(tx: Tx, userId: string, record: RecordState, savedActivities: SavedActivity[]) {
  const updated = { ...record, savedActivities, updatedAt: new Date() };
  await tx.insert(togetherSessions).values({ userId, ...updated })
    .onConflictDoUpdate({ target: togetherSessions.userId, set: updated });
  return workspaceView(record, savedActivities);
}

async function readOwnedCalendarSource(tx: Tx, userId: string, source: GuidedCalendarSource) {
  const [event] = await tx.select().from(calendarEvents).where(and(
    eq(calendarEvents.id, source.eventId),
    eq(calendarEvents.userId, userId),
  )).for("share");
  if (!event || !isGuidedCalendarOccurrence(event, source)) return undefined;
  const changed = source.occurrenceStart && source.timezone && resolveCalendarOccurrence(event, source.occurrenceStart, source.timezone)?.details;
  return changed ? { ...event, title: changed.title } : event;
}

async function ownsScheduledSource(tx: Tx, userId: string, source: ScheduledSource): Promise<boolean> {
  if (source.kind === "task") {
    const [task] = await tx.select({ start: tasks.scheduledStart, end: tasks.scheduledEnd }).from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.id, source.id))).for("share");
    return scheduledTaskRange(task?.start, task?.end) !== null;
  }

  if (!isTimezone(source.timezone)) return false;
  const start = Date.parse(source.occurrenceStart);
  if (!Number.isFinite(start)) return false;
  const [block] = await tx.select().from(scheduleBlocks)
    .where(and(eq(scheduleBlocks.userId, userId), eq(scheduleBlocks.id, source.id))).for("share");
  if (!block) return false;
  const mirrors = await tx.select().from(calendarEvents).where(and(
    eq(calendarEvents.userId, userId), eq(calendarEvents.linkedType, "schedule"), eq(calendarEvents.linkedId, source.id),
  )).for("share");
  return agendaFor({ tasks: [], events: mirrors, blocks: [block] }, start, start + 1, source.timezone).items
    .some(item => item.scheduleBlockId === source.id && Date.parse(item.start) === start);
}

export function registerTogether(app: Express) {
  const path = "/api/life-os/together";
  app.get(path, requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    try {
      const [row] = await db
        .select({ revision: togetherSessions.revision, session: togetherSessions.session, savedActivities: togetherSessions.savedActivities })
        .from(togetherSessions)
        .where(eq(togetherSessions.userId, req.session.userId!));
      res.json(row ? workspaceView(row, row.savedActivities) : { revision: 0, session: null });
    } catch {
      res.status(503).json({ error: "Session unavailable." });
    }
  });
  app.get(path + "/export", requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const owner = req.session.userId!;
    try {
      const [saved, calendarReports] = await Promise.all([
        db.select({ revision: togetherSessions.revision, session: togetherSessions.session, savedActivities: togetherSessions.savedActivities })
          .from(togetherSessions).where(eq(togetherSessions.userId, owner)),
        db.select({
          eventId: guidedCalendarReports.eventId,
          occurrenceKey: guidedCalendarReports.occurrenceKey,
          title: guidedCalendarReports.title,
          status: guidedCalendarReports.status,
          reportedAt: guidedCalendarReports.reportedAt,
        }).from(guidedCalendarReports).where(eq(guidedCalendarReports.userId, owner))
          .orderBy(desc(guidedCalendarReports.reportedAt)),
      ]);
      res.json({ ...(saved[0] ?? { revision: 0, session: null }), calendarReports });
    } catch {
      res.status(503).json({ error: "Guided activities export unavailable." });
    }
  });
  app.get(path + "/calendar-outcomes", requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const owner = req.session.userId!;
    try {
      const outcomes = await db.select({
        occurrenceKey: guidedCalendarReports.occurrenceKey,
        status: guidedCalendarReports.status,
      }).from(guidedCalendarReports).innerJoin(calendarEvents, and(
        eq(calendarEvents.id, guidedCalendarReports.eventId),
        eq(calendarEvents.userId, owner),
      )).where(eq(guidedCalendarReports.userId, owner));
      res.json(outcomes);
    } catch {
      res.status(503).json({ error: "Calendar outcomes unavailable." });
    }
  });
  app.get(path+"/conversation-readiness",requireAuth,(_req,res)=>res.json({providerEnabled:process.env.DWAI_GUIDED_CONVERSATION_AI==="1"&&process.env.DWAI_CHAT_LOCAL_ONLY!=="1",local:true,cameraUnderstanding:false}));
  app.post(path+"/conversation",requireAuth,async(req,res)=>{
    res.set("Cache-Control","private,no-store");
    const parsed=z.object({revision:z.number().int().nonnegative(),message:z.string().trim().min(1).max(1000),allowModel:z.boolean().optional()}).strict().safeParse(req.body);
    if(!parsed.success)return res.status(400).json({error:"Provide a question and the current saved revision."});
    const userId=req.session.userId!;
    try{
      const [before]=await db.select().from(togetherSessions).where(eq(togetherSessions.userId,userId));
      if(!before?.session||before.revision!==parsed.data.revision)return res.status(409).json({error:"Your activity changed. Reload before asking."});
      const saved=recordSchema.parse({revision:before.revision,session:before.session}).session!;
      const reply=await answerGuided(userId,saved,parsed.data.message,parsed.data.allowModel);
      if(reply.supportChanged)res.set("X-DW-Support-Changed","1");
      const session={...saved,conversation:[...(saved.conversation??[]),{question:parsed.data.message,answer:reply.text.slice(0,3000),source:reply.source}].slice(-12)};
      const next=recordSchema.parse({revision:before.revision+1,session});
      const ok=await db.transaction(async tx=>{
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
        const [current]=await tx.select().from(togetherSessions).where(eq(togetherSessions.userId,userId));
        if(current?.revision!==before.revision)return false;
        await tx.update(togetherSessions).set({...next,updatedAt:new Date()}).where(eq(togetherSessions.userId,userId));
        return true;
      });
      if(!ok)return res.status(409).json({error:"Your activity changed while answering. Reload; no session message was saved."});
      return res.json({...workspaceView(next,before.savedActivities),reply});
    }catch{return res.status(503).json({error:"Conversation could not be verified. Your step is not marked complete."});}
  });
  app.post([path + "/calendar-outcome", path + "/workout-outcome"], requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const request = z.object({
      revision: z.number().int().nonnegative(),
      status: z.enum(guidedCalendarStatuses),
      expectedOwner: z.string().min(1).optional(),
    }).strict().safeParse(req.body);
    if (!request.success) return res.status(400).json({ error: "Choose an outcome and the current session." });

    const userId = req.session.userId!;
    const { revision, status, expectedOwner } = request.data;
    const workoutOnly = req.path === path + "/workout-outcome";
    if ((expectedOwner || workoutOnly) && expectedOwner !== userId)
      return res.status(409).json({ error: "Account changed. Reopen the activity." });
    try {
      const result = await db.transaction(async tx => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
        const [saved] = await tx.select().from(togetherSessions).where(eq(togetherSessions.userId, userId));
        const source = saved?.session?.plan.calendarSource;
        if (workoutOnly) {
          const session = saved?.session;
          if (!session || source || session.plan.kind !== "workout" || status !== "completed" ||
            !session.logKey || session.index !== session.plan.steps.length ||
            (!session.marks.includes("done") && !session.workoutSets?.length)) {
            return {error:"Review your workout before saving it.",code:409 as const};
          }
          if (session.workoutReceipt && (saved.revision === revision || saved.revision === revision + 1))
            return {next:workspaceView(saved,saved.savedActivities)};
          if(saved.revision !== revision) return {error:"Reload the workout before saving.",code:409 as const};
          const now = new Date();
          await recordGuidedWorkout(tx,userId,session,session.plan.title,now);
          const next = {revision:revision+1, session:{...session,workoutReceipt:now.toISOString()}};
          return {next:await writeWorkspace(tx,userId,next,saved.savedActivities)};
        }
        if (!source) return { error: "No saved session with a calendar activity.", code: 409 as const };

        const current = { revision: saved.revision, session: saved.session };
        const next = reportGuidedCalendar(current, revision, status, Date.now());
        if (!next) return { error: "Your session changed. Reload before reporting an outcome.", code: 409 as const };
        if (next === current) return { next: workspaceView(next, saved.savedActivities) };

        const event = await readOwnedCalendarSource(tx, userId, source);
        if (!event) return { error: "This calendar activity changed or is unavailable. Your session is still saved.", code: 409 as const };

        const receipt = next.session!.calendarReceipt!;
        const values = {
          userId,
          occurrenceKey: guidedCalendarKey(source),
          eventId: event.id,
          title: event.title,
          status: receipt.status,
          reportedAt: new Date(receipt.reportedAt),
        };
        await recordGuidedWorkout(tx, userId, next.session!, event.title, values.reportedAt, values.occurrenceKey, status === "completed");
        await tx.insert(guidedCalendarReports).values(values).onConflictDoUpdate({
          target: [guidedCalendarReports.userId, guidedCalendarReports.occurrenceKey],
          set: { title: values.title, status: values.status, reportedAt: values.reportedAt },
        });
        await tx.update(togetherSessions).set({...next, updatedAt: values.reportedAt})
          .where(eq(togetherSessions.userId, userId));
        return { next: workspaceView(next, saved.savedActivities) };
      });
      if (result.error) return res.status(result.code).json({ error: result.error });
      return res.json(result.next);
    } catch {
      return res.status(503).json({ error: "Calendar outcome save unconfirmed. Reload before reporting again." });
    }
  });
  app.post(path + "/resume", requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const parsed = z.object({
      revision: z.number().int().nonnegative(), id: z.string().uuid(), expectedOwner: z.string().min(1).optional(),
    }).strict().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Choose a saved activity." });
    const userId = req.session.userId!;
    if (parsed.data.expectedOwner && parsed.data.expectedOwner !== userId) {
      return res.status(409).json({ error: "Your account changed. Reopen this activity." });
    }
    try {
      const result = await db.transaction(async tx => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
        const [prior] = await tx.select().from(togetherSessions).where(eq(togetherSessions.userId, userId));
        const selected = prior?.savedActivities.find(saved => saved.id === parsed.data.id);
        if (!selected) return { error: "This saved activity is unavailable.", code: 404 as const };
        if (prior.revision !== parsed.data.revision) {
          return { error: "Your activity changed. Reload before continuing.", code: 409 as const };
        }
        const others = parkActivity(prior.session, prior.savedActivities.filter(saved => saved.id !== selected.id));
        return { next: await writeWorkspace(tx, userId, { revision: prior.revision + 1, session: selected.session }, others) };
      });
      if (result.error) return res.status(result.code).json({ error: result.error });
      return res.json(result.next);
    } catch {
      return res.status(503).json({ error: "Could not confirm the switch. Reload your saved activities." });
    }
  });
  app.put(path, requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const parsed = recordSchema.extend({ expectedOwner: z.string().min(1).optional() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid session." });
    const userId = req.session.userId!,
      { revision, session } = parsed.data;
    if (parsed.data.expectedOwner && parsed.data.expectedOwner !== userId) {
      return res.status(409).json({ error: "Your account changed. Reopen this activity." });
    }
    try {
      const result = await db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
        const [prior] = await tx
          .select()
          .from(togetherSessions)
          .where(eq(togetherSessions.userId, userId));
        if ((prior?.revision ?? 0) !== revision) return { error: "Session changed. Reload before continuing." };
        const saved = prior?.savedActivities ?? [];
        const matchesEntry = (previous: Session, requested: Session) => matchesGuidedActivity(previous, requested.plan) ||
          Boolean(requested.entryPlan && matchesGuidedActivity(previous, requested.entryPlan));
        const matchesActive = Boolean(session && prior?.session && matchesEntry(prior.session, session));
        const parked = session && !matchesActive && saved.find(entry => matchesEntry(entry.session, session));
        if (parked) {
          const others = parkActivity(prior?.session, saved.filter(entry => entry.id !== parked.id));
          return { next: await writeWorkspace(tx, userId, { revision: revision + 1, session: parked.session }, others) };
        }
        const source = session?.plan.calendarSource;
        const previousSource = prior?.session?.plan.calendarSource;
        const sameSource = source && previousSource && guidedCalendarKey(source) === guidedCalendarKey(previousSource);
        if (source && !sameSource && !await readOwnedCalendarSource(tx, userId, source)) {
          return { error: "This calendar activity changed or is unavailable. Reload your calendar." };
        }
        const scheduledSource = session?.plan.scheduledSource;
        if (scheduledSource && !await ownsScheduledSource(tx, userId, scheduledSource)) {
          return { error: "This scheduled activity changed or is unavailable. Reload your calendar." };
        }
        // Only the dedicated report endpoint can set a receipt.
        const calendarReceipt = sameSource ? prior?.session?.calendarReceipt : undefined;
        const workoutReceipt = matchesActive && prior?.session?.logKey === session?.logKey
          ? prior?.session?.workoutReceipt : undefined;
        const next = { revision: revision + 1, session: session && { ...session, calendarReceipt, workoutReceipt } };
        const others = session && !matchesActive ? parkActivity(prior?.session, saved) : saved;
        return { next: await writeWorkspace(tx, userId, next, others) };
      });
      if (result.error) return res.status(409).json({ error: result.error });
      res.json(result.next);
    } catch {
      res.status(503).json({ error: "Session save unconfirmed." });
    }
  });
}
