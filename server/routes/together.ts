import {z} from "zod";
import {answerGuided} from "../lib/together-conversation";
import type { Express } from "express";
import { and, desc, eq, sql } from "drizzle-orm";
import { calendarEvents, guidedCalendarReports, scheduleBlocks, tasks, togetherSessions } from "@shared/schema";
import { recordSchema, reportGuidedCalendar, type ScheduledSource } from "@shared/together";
import {
  guidedCalendarKey,
  guidedCalendarStatuses,
  type GuidedCalendarSource,
} from "@shared/guided-calendar-outcome";
import { agendaFor, isGuidedCalendarOccurrence, isTimezone, resolveCalendarOccurrence, scheduledTaskRange } from "@shared/operating-cycle";
import { db } from "../db";
import { requireAuth } from "./_shared";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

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
        .select({ revision: togetherSessions.revision, session: togetherSessions.session })
        .from(togetherSessions)
        .where(eq(togetherSessions.userId, req.session.userId!));
      res.json(row ?? { revision: 0, session: null });
    } catch {
      res.status(503).json({ error: "Session unavailable." });
    }
  });
  app.get(path + "/export", requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const owner = req.session.userId!;
    try {
      const [saved, calendarReports] = await Promise.all([
        db.select({ revision: togetherSessions.revision, session: togetherSessions.session })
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
      return res.json({...next,reply});
    }catch{return res.status(503).json({error:"Conversation could not be verified. Your step is not marked complete."});}
  });
  app.post(path + "/calendar-outcome", requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const request = z.object({
      revision: z.number().int().nonnegative(),
      status: z.enum(guidedCalendarStatuses),
    }).strict().safeParse(req.body);
    if (!request.success) return res.status(400).json({ error: "Choose an outcome and the current session." });

    const userId = req.session.userId!;
    const { revision, status } = request.data;
    try {
      const result = await db.transaction(async tx => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
        const [saved] = await tx.select().from(togetherSessions).where(eq(togetherSessions.userId, userId));
        const source = saved?.session?.plan.calendarSource;
        if (!source) return { error: "No saved session with a calendar activity.", code: 409 as const };

        const current = { revision: saved.revision, session: saved.session };
        const next = reportGuidedCalendar(current, revision, status, Date.now());
        if (!next) return { error: "Your session changed. Reload before reporting an outcome.", code: 409 as const };
        if (next === current) return { next };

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
        await tx.insert(guidedCalendarReports).values(values).onConflictDoUpdate({
          target: [guidedCalendarReports.userId, guidedCalendarReports.occurrenceKey],
          set: { title: values.title, status: values.status, reportedAt: values.reportedAt },
        });
        await tx.update(togetherSessions).set({...next, updatedAt: values.reportedAt})
          .where(eq(togetherSessions.userId, userId));
        return { next };
      });
      if (result.error) return res.status(result.code).json({ error: result.error });
      return res.json(result.next);
    } catch {
      return res.status(503).json({ error: "Calendar outcome save unconfirmed. Reload before reporting again." });
    }
  });
  app.put(path, requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const parsed = recordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid session." });
    const userId = req.session.userId!,
      { revision, session } = parsed.data;
    try {
      const result = await db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
        const [prior] = await tx
          .select()
          .from(togetherSessions)
          .where(eq(togetherSessions.userId, userId));
        if ((prior?.revision ?? 0) !== revision) return { error: "Session changed. Reload before continuing." };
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
        const next = { revision: revision + 1, session: session && { ...session, calendarReceipt } };
        const updated = { ...next, updatedAt: new Date() };
        await tx
          .insert(togetherSessions)
          .values({ userId, ...updated })
          .onConflictDoUpdate({ target: togetherSessions.userId, set: updated });
        return { next };
      });
      if (result.error) return res.status(409).json({ error: result.error });
      res.json(result.next);
    } catch {
      res.status(503).json({ error: "Session save unconfirmed." });
    }
  });
}
