import type { Express } from "express";
import { eq, and } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import { dwJourneys as journeys, tasks, calendarEvents, users } from "@shared/schema";
import {
  agendaFor,
  activeSources,
  dayBounds,
  isTaskDone,
  isTaskClosed,
  isTimezone,
  type CycleInput,
} from "@shared/operating-cycle";
import {
  chooseSlot,
  elapsed,
  localDay,
  lesson,
  type Journey,
  type JourneyView,
  type Busy,
} from "@shared/journey";
import { lockLifeSettings, synchronizeLifeTimezone } from "./life-timezone";
import { refreshLifeCalendar } from "./life-calendar-sync";
import { readLifeOs } from "./life-os-store";
import { readCycle } from "./operating-cycle-read";
import { available, calendarBusy, registerCalendar } from "./journey-calendar";
import { requireAuth } from "../routes/_shared";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
function note(p: Journey, time: number, message: string) {
  p.log = [{ time, message }, ...p.log].slice(0, 30);
}
async function advance(tx: Tx, userId: string, p: Journey, input: CycleInput, now: number) {
  if (p.taskId) {
    const task = input.tasks.find((t) => t.id === p.taskId);
    if (!task) {
      p.problem = "Linked task removed. Confirm the outcome or pause.";
      p.slot = undefined;
      return;
    }
    if (!isTaskDone(task)) return;
    note(p, now, "Completion recorded: " + p.steps[p.position].title);
    p.position++;
    p.taskId = undefined;
    p.slot = undefined;
    p.revision++;
  }
  const step = p.steps[p.position];
  if (step && !p.taskId && !p.paused) {
    const [task] = await tx
      .insert(tasks)
      .values({ userId, title: step.title, description: lesson(step) })
      .returning();
    input.tasks.push(task);
    p.taskId = task.id;
    note(p, now, "Prepared task: " + step.title);
  }
}
export async function loadBusy(userId: string, now: number, send = fetch) {
  const [row] = await db.select().from(journeys).where(eq(journeys.userId, userId));
  if (!row?.credential || row.state.paused || !row.state.taskId) return;
  const [start, end] = dayBounds(now, row.state.timezone);
  try {
    const personal=await readLifeOs(userId);
    return {
      revision: row.state.revision,profileRevision:personal?.revision,
      busy: await calendarBusy(userId,row.credential,start,end,send,personal?.bundle.calendar?.blockingCalendarIds??["primary"]),
    };
  } catch {
    return;
  }
}
export async function reviewJourney(
  tx: Tx,
  userId: string,
  input: CycleInput,
  now: number,
  external?: { revision: number; profileRevision?:number; busy: Busy[] },
  lastActive?: number
) {
  const [row] = await tx.select().from(journeys).where(eq(journeys.userId, userId)).for("update");
  if (!row || row.state.paused) return;
  const p = row.state,
    was = p.slot,
    previous = p.problem,
    revision = p.revision;
  p.problem = undefined;
  await advance(tx, userId, p, input, now);
  const date = localDay(now, p.timezone);
  if (row.credential && p.taskId) {
    if (external?.revision !== revision || external?.profileRevision!==(await readLifeOs(userId,tx))?.revision)
      p.problem = "Could not verify Google Calendar availability.";
    else p.synced = now;
  }
  const bookedTask = input.tasks.find((t) => t.id === p.taskId);
  const booked = bookedTask?.scheduledStart;
  if (booked && !p.problem)
    p.problem = bookedTask?.scheduledEnd && Date.parse(bookedTask.scheduledEnd) <= now
      ? "The saved practice time has passed. Record your actual outcome, or release the elapsed booking and choose a new time."
      : "Already scheduled in DWAI. Review the saved time in Calendar.";
  if (p.problem || !p.taskId) p.slot = undefined;
  else if (p.date !== date || !p.slot || Date.parse(p.slot) > now) {
    // Keep a past suggestion until tomorrow. Never chase an unanswered reminder.
    const reference = p.slot && p.date === date ? Math.min(now, Date.parse(p.slot) - 900000) : now;
    const candidate = chooseSlot(input, external?.busy ?? [], p, reference);
    p.slot =
      candidate && Date.parse(candidate) > now
        ? candidate
        : chooseSlot(input, external?.busy ?? [], p, now);
    if (!p.slot) p.problem = "No verified opening in today's window.";
  }
  p.date = date;
  p.reviewed = now;
  if (p.slot && p.slot !== was) note(p, now, "Suggested 15 minutes at " + p.slot);
  if (p.problem && p.problem !== previous) note(p, now, p.problem);
  await tx.update(journeys).set({ state: p }).where(eq(journeys.userId, userId));
  return {
    position: p.position,
    total: p.steps.length,
    away: now - Math.max(p.lastVisit,lastActive ?? 0) >= 2 * 86400000,
    slot: booked && Date.parse(booked) > now ? booked : p.slot,
    booked: !!booked,
    problem: p.problem,
  };
}
const revision = z.number().int().positive();
const steps = z
  .array(
    z
      .object({
        title: z.string().trim().min(1).max(180),
        instructions: z.string().trim().max(1200),
      })
      .strict()
  )
  .min(1)
  .max(90)
  .refine((list) => new Set(list.map((s) => s.title.toLowerCase())).size === list.length);
const command = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("start"),
      hour: z.number().int().min(0).max(22),
      timezone: z.string().max(80).refine(isTimezone),
      steps,
    })
    .strict(),
  z.object({ action: z.literal("append"), revision, steps }).strict(),
  z.object({ action: z.literal("book"), revision, slot: z.string().datetime() }).strict(),
  z.object({ action: z.literal("release_booking"), revision, start: z.string().datetime(), end: z.string().datetime() }).strict(),
  ...(["pause", "resume", "disconnect", "visit"] as const).map((action) =>
    z.object({ action: z.literal(action), revision }).strict()
  ),
  z
    .object({ action: z.literal("complete"), revision, outcome: z.string().trim().min(1).max(500) })
    .strict(),
]);
/** Only a single, unchanged, system-created elapsed mirror may be released.
 * Other user commitments and manually edited calendar events stay untouched. */
function releasableBooking(input: CycleInput, p: Journey, now: number) {
  const task = input.tasks.find(t=>t.id===p.taskId);
  if (!task || p.paused || isTaskClosed(task) || !task.scheduledStart || !task.scheduledEnd ||
      !Number.isFinite(Date.parse(task.scheduledEnd)) || Date.parse(task.scheduledEnd) > now) return;
  const links = input.events.filter(e=>e.linkedType==="task" && e.linkedId===task.id);
  const mirror = links[0];
  if (links.length !== 1 || mirror.linkedRoute !== "/my-plan" || mirror.isRecurring ||
      mirror.startTime !== task.scheduledStart || mirror.endTime !== task.scheduledEnd) return;
  return { task, mirror, start:task.scheduledStart, end:task.scheduledEnd };
}
const path = "/api/operating-cycle/journey";
export async function readJourneyView(userId: string, now = Date.now()): Promise<JourneyView> {
      const [row] = await db.select().from(journeys).where(eq(journeys.userId, userId));
      const plan = row?.state;
      const [account] = await db.select({lastActiveAt:users.lastActiveAt}).from(users).where(eq(users.id,userId));
      const released = plan ? await db.transaction(async tx => releasableBooking(await readCycle(tx,userId,now),plan,now)) : undefined;
      if (plan?.slot && Date.parse(plan.slot) <= now) plan.slot = undefined;
      const suggestions = plan
        ? []
        : await db.transaction(async (tx) => {
            const input = await readCycle(tx, userId);
            return activeSources(input)
              .filter((s) => s.state === "ready")
              .slice(0, 6)
              .map((s) => ({
                title: s.proposal.slice(0, 180),
                instructions: s.instructions.slice(0, 1200),
              }));
          });
      return {
        plan,
        connected: !!row?.credential,
        available: available(),
        day: plan ? elapsed(plan, now) + 1 : 0,
        away: !!plan && now - Math.max(plan.lastVisit,account?.lastActiveAt?.getTime() ?? 0) >= 2 * 86400000,
        ...(released ? {releasableBooking:{start:released.start,end:released.end}} : {}),
        suggestions,
      } satisfies JourneyView;
}
export function registerJourney(app: Express) {
  registerCalendar(app);
  app.get(path, requireAuth, async (req, res) => {
    try {
      res.set("Cache-Control", "private, no-store").json(await readJourneyView(req.session.userId!));
    } catch {
      res.sendStatus(500);
    }
  });
  app.post(path, requireAuth, async (req, res) => {
    const parsed = command.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ error: "Check your plan fields and step lengths." });
    const userId = req.session.userId!,
      cmd = parsed.data,
      now = Date.now();
    try {
      // A live mapping must be freshly checked when explicitly booking, even
      // when the passive agenda refresh runs only every six hours.
      if(cmd.action==="book")await refreshLifeCalendar(userId,now,true);
      const checked = cmd.action === "book" ? await loadBusy(userId, now) : undefined;
      const ok = await db.transaction(async (tx) => {
        if (cmd.action === "start" || cmd.action === "book" || cmd.action === "release_booking")
          await lockLifeSettings(tx,userId);
        if (cmd.action === "start") {
          const [existing] = await tx.select({id:journeys.userId}).from(journeys).where(eq(journeys.userId,userId));
          if (existing) return false;
          await synchronizeLifeTimezone(tx,userId,cmd.timezone);
        }
        const [row] = await tx
          .select()
          .from(journeys)
          .where(eq(journeys.userId, userId))
          .for("update");
        if (cmd.action === "start") {
          if (row) return false;
          const p: Journey = {
            revision: 1,
            steps: cmd.steps,
            position: 0,
            timezone: cmd.timezone,
            hour: cmd.hour,
            start: localDay(now, cmd.timezone),
            paused: false,
            lastVisit: now,
            log: [],
          };
          const inserted = await tx
            .insert(journeys)
            .values({ userId, state: p })
            .onConflictDoNothing()
            .returning();
          if (!inserted.length) return false;
          await advance(tx, userId, p, await readCycle(tx, userId), now);
          await tx.update(journeys).set({ state: p }).where(eq(journeys.userId, userId));
          return true;
        }
        if (!row || row.state.revision !== cmd.revision) return false;
        const p = row.state;
        p.lastVisit = now;
        if (cmd.action === "append") {
          const combined = steps.safeParse([...p.steps, ...cmd.steps]);
          if (!combined.success) return false;
          p.steps = combined.data;
          await advance(tx, userId, p, await readCycle(tx, userId), now);
          note(p, now, "Approved additional steps: " + cmd.steps.length);
        }
        if (cmd.action === "book") {
          if (
            !p.taskId ||
            p.paused ||
            p.slot !== cmd.slot ||
            Date.parse(cmd.slot) <= Date.now() ||
            (row.credential && (checked?.revision !== p.revision||checked?.profileRevision!==(await readLifeOs(userId,tx))?.revision))
          )
            return false;
          if (
            localDay(Date.now(), p.timezone) !== localDay(Date.parse(cmd.slot), p.timezone) &&
            row.credential
          )
            return false;
          const personal=await readLifeOs(userId,tx);
          if(personal?.calendarSync?.mapping.length&&(!personal.calendarSync.lastSuccessAt||personal.calendarSync.error||
            Date.now()-Date.parse(personal.calendarSync.lastSuccessAt)>120000))return false;
          const input = await readCycle(tx, userId);
          const task = input.tasks.find((t) => t.id === p.taskId);
          const start = Date.parse(cmd.slot),
            end = start + 900000;
          const [a, b] = dayBounds(start, p.timezone);
          const agenda = agendaFor(input, a, b, p.timezone);
          if (
            !task ||
            isTaskClosed(task) ||
            task.scheduledStart ||
            input.events.some((e) => e.linkedType === "task" && e.linkedId === task.id) ||
            agenda.uncertain.length ||
            [...agenda.items, ...(checked?.busy ?? [])].some(item => {
              const itemStart = Date.parse(item.start), itemEnd = Date.parse(item.end);
              return itemStart < itemEnd && itemStart < end && itemEnd > start;
            })
          )
            return false;
          const stop = new Date(end).toISOString();
          await tx
            .update(tasks)
            .set({ scheduledStart: cmd.slot, scheduledEnd: stop })
            .where(and(eq(tasks.id, task.id), eq(tasks.userId, userId)));
          await tx.insert(calendarEvents).values({
            userId,
            title: task.title,
            description: task.description,
            startTime: cmd.slot,
            endTime: stop,
            linkedType: "task",
            linkedId: task.id,
            linkedRoute: "/my-plan",
          });
          note(p, now, "Booked on DWAI calendar: " + cmd.slot);
        }
        if (cmd.action === "release_booking") {
          // Lock the exact linked records before reading the current booking.
          if (!p.taskId) return false;
          await tx.select().from(tasks).where(and(eq(tasks.userId,userId),eq(tasks.id,p.taskId))).for("update");
          await tx.select().from(calendarEvents).where(and(eq(calendarEvents.userId,userId),eq(calendarEvents.linkedId,p.taskId))).for("update");
          const booking = releasableBooking(await readCycle(tx,userId,now),p,now);
          if (!booking || booking.start!==cmd.start || booking.end!==cmd.end) return false;
          // Retain the old appointment as history; do not delete or claim it occurred.
          await tx.update(calendarEvents).set({linkedType:"none",linkedId:null,linkedRoute:null,
            linkedMeta:{...(typeof booking.mirror.linkedMeta==="object" && booking.mirror.linkedMeta ? booking.mirror.linkedMeta : {}),journeyBookingReleased:true}})
            .where(and(eq(calendarEvents.id,booking.mirror.id),eq(calendarEvents.userId,userId)));
          await tx.update(tasks).set({scheduledStart:null,scheduledEnd:null})
            .where(and(eq(tasks.id,booking.task.id),eq(tasks.userId,userId)));
          note(p,now,"Released elapsed practice booking; outcome remains unrecorded.");
        }
        if (cmd.action === "complete") {
          if (!p.taskId || p.paused) return false;
          const updated = await tx
            .update(tasks)
            .set({ isCompleted: true, status: "done" })
            .where(and(eq(tasks.userId, userId), eq(tasks.id, p.taskId)))
            .returning();
          if (!updated.length) {
            p.position++;
            p.taskId = undefined;
          }
          await advance(tx, userId, p, await readCycle(tx, userId), now);
          note(p, now, "Your outcome: " + cmd.outcome);
        }
        if (cmd.action !== "visit") {
          p.revision++;
          p.slot = undefined;
          p.problem = undefined;
          if (cmd.action === "pause" || cmd.action === "resume") p.paused = cmd.action === "pause";
          if (cmd.action === "resume")
            await advance(tx, userId, p, await readCycle(tx, userId), now);
          if (cmd.action === "disconnect") p.synced = undefined;
        }
        await tx
          .update(journeys)
          .set({ state: p, ...(cmd.action === "disconnect" ? { credential: null } : {}) })
          .where(eq(journeys.userId, userId));
        return true;
      });
      res.sendStatus(ok ? 204 : 409);
    } catch {
      res.sendStatus(500);
    }
  });
}
