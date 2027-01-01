import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { calendarEvents, guidedCalendarReports, users, workoutSessions } from "@shared/schema";
import { begin, change, starter, type RecordState, type TogetherWorkspaceState } from "@shared/together";
import { guidedCalendarSource } from "@shared/guided-calendar-outcome";
import type { CalendarOccurrenceView } from "@shared/calendar-occurrence";

const url = process.env.DWAI_CYCLE_TEST_DB_URL;
const owner = randomUUID();
const other = randomUUID();
const path = "/api/life-os/together";
let dbModule: typeof import("../db");
let server: Server;
let origin: string;

async function request(user: string, route: string, method = "GET", body?: unknown) {
  return fetch(origin + route, {
    method,
    headers: { "Content-Type": "application/json", "x-test-user": user },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe.skipIf(!url)("guided calendar outcome persistence", () => {
  beforeAll(async () => {
    const connection = new URL(url!);
    if (!["127.0.0.1", "localhost"].includes(connection.hostname) || connection.username !== "dwai_test") {
      throw Error("Disposable loopback database required");
    }
    process.env.DATABASE_URL = url!;
    dbModule = await import("../db");
    const { registerOperatingCycleRoutes } = await import("../routes/operating-cycle");
    const { registerCalendarOccurrenceRoutes } = await import("../routes/calendar-occurrences");
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      req.session = { userId: req.header("x-test-user") } as typeof req.session;
      next();
    });
    registerOperatingCycleRoutes(app);
    registerCalendarOccurrenceRoutes(app);
    await dbModule.db.insert(users).values([owner, other].map(id => ({ id, email: id + "@example.test" })));
    await new Promise<void>(resolve => { server = app.listen(0, "127.0.0.1", resolve); });
    origin = "http://127.0.0.1:" + (server.address() as { port: number }).port;
  }, 30000);

  afterAll(async () => {
    if (server) await new Promise<void>(resolve => server.close(() => resolve()));
    if (!dbModule) return;
    await dbModule.db.delete(workoutSessions).where(inArray(workoutSessions.userId, [owner, other]));
    await dbModule.db.delete(calendarEvents).where(inArray(calendarEvents.userId, [owner, other]));
    await dbModule.db.delete(users).where(inArray(users.id, [owner, other]));
    await dbModule.pool.end();
  });

  it("persists a single report across retries, reschedule and session replacement; another owner cannot read or link it", async () => {
    const { db } = dbModule;
    const start = Date.now() + 60_000;
    const [event] = await db.insert(calendarEvents).values({
      userId: owner,
      title: "Private guided practice",
      startTime: new Date(start).toISOString(),
      endTime: new Date(start + 30 * 60_000).toISOString(),
    }).returning();
    const session = begin({ ...starter("pray"), calendarSource: guidedCalendarSource(event) });
    expect((await request(other, path, "PUT", { revision: 0, session })).status).toBe(409);
    const saved = await request(owner, path, "PUT", { revision: 0, session: {
      ...session, calendarReceipt: { revision: 1, status: "completed", reportedAt: new Date().toISOString() },
    } });
    expect(saved.status).toBe(200);
    const stored = await saved.json() as RecordState;
    expect(stored.session?.calendarReceipt).toBeUndefined();
    expect((await readWeek(owner)).guidedCalendarReports).toHaveLength(0);

    await db.update(calendarEvents).set({
      startTime: new Date(start + 60 * 60_000).toISOString(),
      endTime: new Date(start + 90 * 60_000).toISOString(),
    }).where(eq(calendarEvents.id, event.id));
    const outcome = { revision: stored.revision, status: "continue_later" };
    const reports = await Promise.all([
      request(owner, path + "/calendar-outcome", "POST", outcome),
      request(owner, path + "/calendar-outcome", "POST", outcome),
    ]);
    expect(reports.map(response => response.status)).toEqual([200, 200]);
    const [first, retry] = await Promise.all(reports.map(response => response.json()));
    expect(first).toEqual(retry);
    expect(first.session.calendarReceipt.status).toBe("continue_later");
    expect(first.session.marks).toEqual([]);
    expect((await readWeek(owner)).guidedCalendarReports).toMatchObject([{ eventId: event.id, status: "continue_later" }]);
    expect((await request(other, path + "/calendar-outcome", "POST", outcome)).status).toBe(409);

    const partial = await request(owner, path + "/calendar-outcome", "POST", { revision: first.revision, status: "partial" });
    expect(partial.status).toBe(200);
    const completed = await request(owner, path + "/calendar-outcome", "POST", {
      revision: (await partial.json()).revision, status: "completed",
    });
    expect(completed.status).toBe(200);
    expect((await request(owner, path, "PUT", {
      revision: (await completed.json()).revision, session: begin(starter("ready")),
    })).status).toBe(200);
    expect((await readWeek(owner)).guidedCalendarReports).toMatchObject([{ eventId: event.id, status: "completed" }]);
    expect((await readWeek(other)).guidedCalendarReports).toEqual([]);
    const exportResponse = await request(owner, path + "/export");
    expect(exportResponse.headers.get("cache-control")).toContain("no-store");
    expect((await exportResponse.json()).calendarReports).toMatchObject([{ eventId: event.id, status: "completed" }]);
    expect((await (await request(other, path + "/export")).json()).calendarReports).toEqual([]);

    const rows = await db.select().from(guidedCalendarReports).where(eq(guidedCalendarReports.userId, owner));
    expect(rows).toHaveLength(1);
  });

  it("moves and removes only the selected series slot, preserving occurrence identity and saved progress", async () => {
    const { db } = dbModule;
    const { storage } = await import("../storage");
    const [series] = await db.insert(calendarEvents).values({
      userId: owner, title: "Weekly practice", isRecurring: true, recurrenceRule: "weekly",
      startTime: "2027-01-04T18:00:00.000Z", endTime: "2027-01-04T18:30:00.000Z", linkedMeta: { recurrenceTimezone: "UTC" },
    }).returning();
    const original = "2027-01-11T18:00:00.000Z";
    const sibling = "2027-01-18T18:00:00.000Z";
    const moved = "2027-02-16T19:00:00.000Z";
    const exact = (slot: string) => `/api/calendar/${series.id}/occurrences/${encodeURIComponent(slot)}?timezone=UTC`;
    const details = { title: "Rescheduled practice", description: "Keep the saved step", startTime: moved,
      endTime: "2027-02-16T19:45:00.000Z", eventType: "event", isAllDay: false, location: null, meetingLink: null };
    const draft = { expectedOwner: owner, revision: 0, details };
    expect((await request("", exact(original))).status).toBe(401);
    expect((await request(other, exact(original))).status).toBe(404);
    expect((await request(other, exact(original), "DELETE", { expectedOwner: other, revision: 0 })).status).toBe(404);
    expect((await request(owner, exact(original), "PATCH", { ...draft, expectedOwner: other })).status).toBe(409);
    expect((await request(owner, exact("2027-01-12T18:00:00.000Z"), "PATCH", draft)).status).toBe(404);

    const before = await (await request(owner, exact(original))).json() as CalendarOccurrenceView;
    const current = await (await request(owner, path)).json() as RecordState;
    const session = begin({ ...starter("clean"), calendarSource: before.source });
    const started = await (await request(owner, path, "PUT", { revision: current.revision, session })).json() as RecordState;
    expect(started.session?.plan.calendarSource).toEqual(before.source);

    const edit = await request(owner, exact(original), "PATCH", draft);
    expect(edit.status).toBe(200);
    const updated = await edit.json() as CalendarOccurrenceView;
    expect(updated).toMatchObject({ source: before.source, revision: 1, event: { title: details.title, startTime: moved } });
    expect(await (await request(owner, exact(original), "PATCH", draft)).json()).toEqual(updated);
    expect((await request(owner, exact(original), "PATCH", { ...draft, details: { ...details, title: "Stale change" } })).status).toBe(409);
    // A separate series edit cannot erase an already committed occurrence change.
    await storage.updateCalendarEventForUser(series.id, owner, { linkedMeta: { location: "Series location" } });
    expect(await (await request(owner, exact(original))).json()).toMatchObject({ event: { title: details.title, startTime: moved }, source: before.source });

    const agenda = async (date: string) => (await (await request(owner, `/api/operating-cycle/agenda?date=${date}&timezone=UTC`)).json()).items;
    expect(await agenda("2027-01-11")).toEqual([]);
    expect(await agenda("2027-02-16")).toMatchObject([{ calendarSource: before.source, title: details.title, start: moved }]);
    expect(await (await request(owner, exact(sibling))).json()).toMatchObject({ event: { startTime: sibling, title: series.title } });
    const complete = await request(owner, path + "/calendar-outcome", "POST", { revision: started.revision, status: "completed" });
    expect(complete.status).toBe(200);
    expect(await (await request(owner, exact(original))).json()).toMatchObject({ guidedStatus: "completed" });
    expect((await request(owner, exact(original), "DELETE", { expectedOwner: owner, revision: 0 })).status).toBe(409);
    const removed = { expectedOwner: owner, revision: 1 };
    expect((await request(owner, exact(original), "DELETE", removed)).status).toBe(200);
    expect((await request(owner, exact(original), "DELETE", removed)).status).toBe(200);
    expect((await request(owner, exact(original))).status).toBe(404);
    expect(await agenda("2027-02-16")).toEqual([]);
    expect((await request(owner, exact(sibling))).status).toBe(200);
    expect((await request(owner, exact(series.startTime), "DELETE", { expectedOwner: owner, revision: 0 })).status).toBe(200);
    expect((await request(owner, exact(series.startTime))).status).toBe(404);
    expect((await request(owner, exact(sibling))).status).toBe(200);
    expect((await readWeek(owner)).guidedCalendarReports).toEqual(expect.arrayContaining([
      expect.objectContaining({ eventId: series.id, occurrenceStart: original, calendarAvailable: false, status: "completed", title: details.title }),
    ]));
  });

  it("switches between independently saved activities without resetting steps, notes or an outcome", async () => {
    const { db } = dbModule;
    const studyPlan = { ...starter("study"), title: "Review the workshop outline" };
    const amendedPlan = { ...studyPlan, steps: studyPlan.steps.map((step, index) =>
      index === 1 ? { ...step, text: "Review the second example in the outline." } : step) };
    const study = { ...change(begin(amendedPlan, studyPlan), "done", Date.now()), note: "Keep the second example." };
    const [event] = await db.insert(calendarEvents).values({
      userId: owner, title: "A second activity",
      startTime: "2027-02-16T19:00:00.000Z", endTime: "2027-02-16T19:30:00.000Z",
    }).returning();
    const workout = begin({ ...starter("workout"), calendarSource: guidedCalendarSource(event) });
    const read = async () => (await (await request(owner, path)).json()) as TogetherWorkspaceState;
    const write = async (revision: number, session: RecordState["session"]) => {
      const response = await request(owner, path, "PUT", { revision, session, expectedOwner: owner });
      expect(response.status).toBe(200);
      return await response.json() as TogetherWorkspaceState;
    };
    const opened = await write((await read()).revision, study);
    const switched = await write(opened.revision, workout);
    expect(switched.session?.plan.calendarSource?.eventId).toBe(event.id);
    const parked = switched.savedActivities!.find(item => item.plan.title === studyPlan.title)!;
    expect(parked).toMatchObject({ index: 1, finished: false });
    expect(parked).not.toHaveProperty("note");
    const resume = { id: parked.id, revision: switched.revision };
    expect((await request(other, path + "/resume", "POST", resume)).status).toBe(404);
    expect((await request("", path + "/resume", "POST", resume)).status).toBe(401);
    expect((await request(other, path + "/resume", "POST", { ...resume, expectedOwner: owner })).status).toBe(409);
    const receipt = await request(owner, path + "/calendar-outcome", "POST", { revision: switched.revision, status: "completed" });
    expect(receipt.status).toBe(200);
    const history = () => db.select().from(workoutSessions).where(eq(workoutSessions.userId,owner));
    const firstSave = await history();
    expect(firstSave).toMatchObject([{title:event.title,status:"completed"}]);
    expect((await request(owner,path+"/calendar-outcome","POST",{
      revision:switched.revision,status:"completed"
    })).status).toBe(200);
    expect(await history()).toEqual(firstSave);
    expect(await db.select().from(workoutSessions).where(eq(workoutSessions.userId,other))).toHaveLength(0);
    expect((await request(owner, path + "/resume", "POST", resume)).status).toBe(409);
    const recovered = await request(owner, path + "/resume", "POST", { ...resume, revision: (await read()).revision });
    expect(recovered.status).toBe(200);
    expect((await read()).session).toEqual(study);
    expect((await read()).savedActivities).toContainEqual(expect.objectContaining({
      plan: workout.plan, finished: true,
    }));
    // A caller with the original exact plan also resumes its canonical saved record.
    await write((await read()).revision, begin(workout.plan));
    expect((await read()).session?.calendarReceipt?.status).toBe("completed");
    const correct = async (status: "partial"|"completed") => {
      const response = await request(owner,path+"/calendar-outcome","POST",{revision:(await read()).revision,status});
      expect(response.status).toBe(200);
    };
    await correct("partial");
    expect(await history()).toHaveLength(0);
    await correct("completed");
    expect(await history()).toMatchObject([{id:firstSave[0].id,title:event.title,status:"completed"}]);
    const resumedByPlan = await write((await read()).revision, begin(studyPlan));
    expect(resumedByPlan.session).toEqual(study);
    const cleared = await write(resumedByPlan.revision, null);
    expect(cleared.session).toBeNull();
    expect(cleared.savedActivities?.some(item => item.plan.title === studyPlan.title)).toBe(false);
    expect(cleared.savedActivities?.some(item => item.plan.calendarSource?.eventId === event.id)).toBe(true);
    const reports = await db.select().from(guidedCalendarReports).where(eq(guidedCalendarReports.eventId, event.id));
    expect(reports).toHaveLength(1);
    expect(reports[0].status).toBe("completed");
  });
});

async function readWeek(user: string) {
  const response = await request(user, "/api/operating-cycle?timezone=UTC");
  expect(response.status).toBe(200);
  return (await response.json()).week;
}
