/** Opt-in integration test; only a disposable local PostgreSQL database may be used.
 * Provision schema first: DATABASE_URL=<local-test-url> npm run db:push -- --force
 * Then DWAI_CYCLE_TEST_DB_URL=<same-url> npm run test:run -- --project server operating-cycle-db
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import {
  workoutSessions, users,
  goals, projects, projectMilestones,
  tasks,
  calendarEvents,
  guidedCalendarReports,
  scheduleBlocks,
  habits,
  habitLogs,
  onboardingProfiles, notifications, notificationPreferences, operatingCyclePreferences, operatingCycleNoticeLedger,
} from "@shared/schema";

const url = process.env.DWAI_CYCLE_TEST_DB_URL;
const testUser = randomUUID(),
  otherUser = randomUUID(),
  goalId = randomUUID(),
  otherGoal = randomUUID(),
  habitId = randomUUID();
let server: Server, origin: string;
let database: typeof import("../db");
const headers = (uid?: string) => ({
  "Content-Type": "application/json",
  ...(uid ? { "x-test-user": uid } : {}),
});
function request(path: string, uid?: string, body?: unknown) {
  return fetch(origin + path, {
    method: body ? "POST" : "GET",
    headers: headers(uid),
    body: body ? JSON.stringify(body) : undefined,
  });
}
describe.skipIf(!url)("operating cycle — real local PostgreSQL and HTTP", () => {
  beforeAll(async () => {
    const parsed = new URL(url!);
    if (!["127.0.0.1", "localhost"].includes(parsed.hostname) || parsed.username !== "dwai_test")
      throw new Error("Use a disposable loopback database with user dwai_test.");
    process.env.DATABASE_URL = url!;
    database = await import("../db");
    const { registerOperatingCycleRoutes } = await import("../routes/operating-cycle");
    const app = express();
    app.use(express.json());
    // Simulated authenticated session boundary, only in this isolated test app.
    app.use((req, _res, next) => {
      req.session = { userId: req.header("x-test-user") } as typeof req.session;
      next();
    });
    registerOperatingCycleRoutes(app);
    const { registerTransitionRoutes } = await import("../routes/transitions");
    registerTransitionRoutes(app);
    await database.db.insert(users).values([
      { id: testUser, email: testUser + "@example.test" },
      { id: otherUser, email: otherUser + "@example.test" },
    ]);
    await database.db.insert(goals).values([
      { id: goalId, userId: testUser, title: "Learn a skill" },
      { id: otherGoal, userId: otherUser, title: "Other person's goal" },
    ]);
    await database.db
      .insert(onboardingProfiles)
      .values({ userId: testUser, generatedDirection: "Build a steady practice" });
    await database.db.insert(habits).values({ id: habitId, userId: testUser, title: "Read daily" });
    await database.db.insert(habitLogs).values({ habitId, completedAt: new Date() });
    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", resolve);
    });
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("No test listener");
    origin = `http://127.0.0.1:${addr.port}`;
  }, 30000);
  afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    if (!database) return;
    const { db, pool } = database;
    for (const id of [testUser, otherUser]) {
      await db.delete(workoutSessions).where(eq(workoutSessions.userId,id));
      await db.delete(notificationPreferences).where(eq(notificationPreferences.userId,id));
      await db.delete(calendarEvents).where(eq(calendarEvents.userId, id));
      await db.delete(scheduleBlocks).where(eq(scheduleBlocks.userId, id));
      await db.delete(tasks).where(eq(tasks.userId, id));
      await db.delete(goals).where(eq(goals.userId, id));
      await db.delete(projects).where(eq(projects.userId, id));
      await db.delete(onboardingProfiles).where(eq(onboardingProfiles.userId, id));
      await db.delete(habitLogs).where(eq(habitLogs.habitId, habitId));
      await db.delete(habits).where(eq(habits.userId, id));
      await db.delete(users).where(eq(users.id, id));
    }
    await pool.end();
  }, 30000);
  it("projects actual dated milestones and isolates the parent's owner in plan and search", async () => {
    const a=randomUUID(), b=randomUUID(), stamp=new Date();
    await database.db.insert(projects).values([{id:a,userId:testUser,name:"Owner plan"},{id:b,userId:otherUser,name:"Other plan"}]);
    await database.db.insert(projectMilestones).values([
      {projectId:a,title:"Owner milestone search token",doneAt:stamp},
      {projectId:b,title:"Other milestone search token",doneAt:stamp},
    ]);
    const own=await (await request("/api/operating-cycle?timezone=UTC",testUser)).json();
    expect(own.week.milestones.map((m:{title:string})=>m.title)).toContain("Owner milestone search token");
    expect(own.week.milestones.map((m:{title:string})=>m.title)).not.toContain("Other milestone search token");
    const results=await (await request("/api/knowledge/search",testUser,{query:"milestone search token"})).json();
    expect(results.hits.map((m:{title:string})=>m.title)).toContain("Owner milestone search token");
    expect(results.hits.map((m:{title:string})=>m.title)).not.toContain("Other milestone search token");
    await database.db.delete(projects).where(eq(projects.id,a));
    await database.db.delete(projects).where(eq(projects.id,b));
  });
  it("reviews opted-in users while no client is open, deduplicates even after dismissal, respects timing and ownership", async () => {
    const {db}=database;
    const {runOperatingCycleTick,runOperatingCycleForUser}=await import("../operating-cycle-scheduler");
    const path="/api/operating-cycle/proactive";
    const set=(uid:string,body:unknown)=>fetch(origin+path,{method:"PUT",headers:headers(uid),body:JSON.stringify(body)});
    expect((await request(path)).status).toBe(401);
    expect((await (await request(path,testUser)).json()).enabled).toBe(false);
    expect((await set(testUser,{enabled:true,attentionEnabled:true,timezone:"UTC",userId:otherUser})).status).toBe(400);
    expect((await set(testUser,{enabled:true,attentionEnabled:true,timezone:"bad"})).status).toBe(400);
    expect((await set(testUser,{enabled:true,attentionEnabled:true,timezone:"UTC"})).status).toBe(200);
    const notify=vi.fn<typeof import("../push").sendPushToUser>(async()=>({sent:1,removed:0}));
    const now=Date.parse("2026-12-27T08:00:00Z");
    const id=randomUUID();
    await db.insert(tasks).values({id,userId:testUser,title:"Finish a saved task",dueDate:"2026-12-26",scheduledStart:"2026-12-27T06:00:00Z",scheduledEnd:"2026-12-27T06:30:00Z"});
    // No HTTP request or browser involved in generating the review.
    await Promise.all([runOperatingCycleTick(now,notify),runOperatingCycleForUser(testUser,now,notify)]);
    const latest=await (await request(path,testUser)).json();
    expect(latest.lastReview.overdueTasks).toEqual([{id,title:"Finish a saved task"}]);
    expect(latest.lastReview.activeGoals).toBe(1);
    expect((await (await request(path,otherUser)).json()).lastReview).toBeNull();
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify.mock.calls[0]).toEqual([testUser,expect.objectContaining({body:"You have a new headquarters check-in.",url:"/command-center"})]);
    const notices=await db.select().from(notifications).where(eq(notifications.userId,testUser));
    expect(notices).toHaveLength(1);
    expect(notices[0].metadata).toMatchObject({kind:"morning",pushState:"sent"});
    expect(await db.select().from(notifications).where(eq(notifications.userId,otherUser))).toHaveLength(0);
    await db.delete(notifications).where(eq(notifications.id,notices[0].id));
    await runOperatingCycleTick(now+15*60_000,notify);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(await db.select().from(notifications).where(eq(notifications.userId,testUser))).toHaveLength(0);
    await db.insert(notificationPreferences).values({userId:testUser,quietHoursEnabled:true,quietHoursStart:"12:00",quietHoursEnd:"19:00"});
    await runOperatingCycleTick(Date.parse("2026-12-27T14:00:00Z"),notify);
    expect(notify).toHaveBeenCalledTimes(1);
    await runOperatingCycleTick(Date.parse("2026-12-27T19:00:00Z"),notify);
    expect(notify).toHaveBeenCalledTimes(2);
    await db.update(tasks).set({isCompleted:true,status:"done"}).where(eq(tasks.id,id));
    await runOperatingCycleTick(Date.parse("2026-12-27T21:00:00Z"),notify);
    expect(notify).toHaveBeenCalledTimes(3);
    const evening=await (await request(path,testUser)).json();
    expect(evening.lastReview.overdueCount).toBe(0);
    expect(evening.lastReview.scheduledTasksCompleted).toBe(1);
    expect(await db.select().from(operatingCycleNoticeLedger).where(eq(operatingCycleNoticeLedger.userId,testUser))).toHaveLength(3);
    expect((await set(testUser,{enabled:false,attentionEnabled:true,timezone:"UTC"})).status).toBe(200);
    await runOperatingCycleTick(Date.parse("2026-12-28T08:00:00Z"),notify);
    expect(notify).toHaveBeenCalledTimes(3);
    await db.delete(tasks).where(eq(tasks.id,id));
    await db.delete(notifications).where(eq(notifications.userId,testUser));
    await db.delete(operatingCycleNoticeLedger).where(eq(operatingCycleNoticeLedger.userId,testUser));
    await db.delete(notificationPreferences).where(eq(notificationPreferences.userId,testUser));
    await db.delete(operatingCyclePreferences).where(eq(operatingCyclePreferences.userId,testUser));
  });
  it("enforces auth and ownership, schedules atomically, retries safely, and reflects completion", async () => {
    const path = "/api/operating-cycle?timezone=UTC";
    expect((await request(path)).status).toBe(401);
    expect((await request("/api/operating-cycle?timezone=bad", testUser)).status).toBe(400);
    const before = await (await request(path, testUser)).json();
    expect(before.direction).toBe("Build a steady practice");
    expect(before.sources.map((x: { id: string }) => x.id)).toEqual([goalId]);
    expect(before.maintenance[0].loggedToday).toBe(true);
    const start = Date.now() + 3600000;
    const body = {
      kind: "goal",
      id: goalId,
      requestId: randomUUID(),
      title: "Practice exercise",
      instructions: "Record the result",
      start: new Date(start).toISOString(),
      end: new Date(start + 1500000).toISOString(),
      timezone: "UTC",
    };
    const action = "/api/operating-cycle/actions";
    expect((await request(action, otherUser, body)).status).toBe(404);
    const replies = await Promise.all([
      request(action, testUser, body),
      request(action, testUser, body),
    ]);
    expect(replies.map((r) => r.status).sort()).toEqual([200, 201]);
    const result = await replies[0].json();
    const [task] = await database.db.select().from(tasks).where(eq(tasks.id, result.taskId));
    const [event] = await database.db
      .select()
      .from(calendarEvents)
      .where(eq(calendarEvents.id, result.eventId));
    expect(task.goalId).toBe(goalId);
    expect(event.linkedId).toBe(task.id);
    expect(await database.db.select().from(tasks).where(eq(tasks.userId, testUser))).toHaveLength(
      1
    );
    expect((await request(action, testUser, { ...body, requestId: randomUUID() })).status).toBe(
      409
    );
    const active = await (await request(path, testUser)).json();
    expect(active.sources[0].state).toBe("in_progress");
    // Persist the same fields as the existing task completion endpoint.
    await database.db
      .update(tasks)
      .set({ isCompleted: true, status: "done" })
      .where(eq(tasks.id, task.id));
    const done = await (await request(path, testUser)).json();
    expect(done.next.state).toBe("review");
    expect(done.completedTaskCount).toBe(1);
    const other = await (await request(path, otherUser)).json();
    expect(other.sources.map((x: { id: string }) => x.id)).toEqual([otherGoal]);
    expect(other.maintenance).toEqual([]);
    expect(other.completedTaskCount).toBe(0);
  }, 30000);
  it("prepares one task across four days away and advances once after confirmation",async()=>{
    const {runOperatingCycleForUser,setOperatingCyclePreferences}=await import("../operating-cycle-scheduler")
    const path="/api/operating-cycle/journey"
    const read=async()=> (await request(path,otherUser)).json()
    const action=(body:unknown)=>request(path,otherUser,body)
    expect((await request(path)).status).toBe(401)
    const body={action:"start",timezone:"UTC",hour:12,steps:["Draft","Review"].map(title=>({title,instructions:"Practice"}))}
    expect((await action(body)).status).toBe(204)
    expect((await action(body)).status).toBe(409)
    expect((await (await request(path,testUser)).json()).plan).toBeUndefined()
    await setOperatingCyclePreferences(otherUser,{enabled:true,timezone:"UTC",attentionEnabled:true})
    const notify=vi.fn<typeof import("../push").sendPushToUser>(async()=>({sent:1,removed:0}))
    const now=Date.parse(new Date(Date.now()+86400000).toISOString().slice(0,10)+"T11:40:00Z")
    const run=(at:number)=>runOperatingCycleForUser(otherUser,at,notify)
    await Promise.all([run(now),run(now)])
    const first=(await read()).plan
    expect(first.slot).toBe(new Date(now+1200000).toISOString())
    expect(notify).toHaveBeenCalledTimes(1)
    const later=now+3*86400000
    await database.db.insert(calendarEvents).values({userId:otherUser,title:"Shift",startTime:new Date(later+1200000).toISOString(),endTime:new Date(later+4800000).toISOString()})
    await run(later)
    const next=(await read()).plan
    expect(next.slot).toBe(new Date(later+4800000).toISOString())
    expect(next.taskId).toBe(first.taskId)
    expect(next.position).toBe(0)
    expect((await action({action:"book",slot:first.slot,revision:first.revision})).status).toBe(409)
    const book={action:"book",slot:next.slot,revision:next.revision}
    expect((await action(book)).status).toBe(204)
    expect((await action(book)).status).toBe(409)
    const events=await database.db.select().from(calendarEvents).where(eq(calendarEvents.linkedId,first.taskId))
    expect(events.map(e=>e.startTime)).toEqual([next.slot])
    const complete={action:"complete",revision:(await read()).plan.revision,outcome:"Finished the first exercise"}
    const results=await Promise.all([action(complete),action(complete)])
    expect(results.map(r=>r.status).sort()).toEqual([204,409])
    const advanced=(await read()).plan
    expect(advanced.position).toBe(1)
    expect(advanced.taskId).not.toBe(first.taskId)
    await action({action:"pause",revision:advanced.revision})
    await run(later+86400000)
    expect((await read()).plan.slot).toBeUndefined()
  },30000)
  it("keeps guided progress, private transitions and custom task completion distinct in PostgreSQL", async()=>{
    const { transformationStore } = await import("../lib/transformation-store");
    const { runOperatingCycleForUser,setOperatingCyclePreferences } = await import("../operating-cycle-scheduler");
    const { db } = database;
    await transformationStore.start(testUser);
    await transformationStore.complete(testUser,1);
    await transformationStore.complete(testUser,1); // idempotent retry
    expect(await transformationStore.read(testUser)).toEqual({status:"active",completedDays:1});
    expect(await transformationStore.read(otherUser)).toBeNull();
    await setOperatingCyclePreferences(testUser,{enabled:true,timezone:"UTC",attentionEnabled:true});
    const notify=vi.fn<typeof import("../push").sendPushToUser>(async()=>({sent:1,removed:0}));
    const now=Date.parse("2026-12-29T08:00:00Z");
    await runOperatingCycleForUser(testUser,now,notify);
    const review=(await (await request("/api/operating-cycle/proactive",testUser)).json()).lastReview;
    expect(review.transformation).toMatchObject({status:"active",completedDays:1,nextDay:2});
    expect(await transformationStore.read(testUser)).toEqual({status:"active",completedDays:1});
    const start=new Date(Date.now()+3600000).toISOString(), end=new Date(Date.now()+4500000).toISOString();
    const [task]=await db.insert(tasks).values({userId:testUser,title:"Private practice",scheduledStart:start,scheduledEnd:end}).returning();
    await db.insert(calendarEvents).values({userId:testUser,title:task.title,startTime:start,endTime:end,linkedType:"task",linkedId:task.id,linkedRoute:"/my-plan"});
    const view=await (await request("/api/transitions",testUser)).json();
    const candidate=[view.next,view.now].find(item=>item?.title===task.title);
    // Other test data may have earlier events; locate the canonical key through the same persisted view projection.
    const { collectOccurrences } = await import("@shared/transitions");
    const taskRows=await db.select().from(tasks).where(eq(tasks.userId,testUser));
    const eventRows=await db.select().from(calendarEvents).where(eq(calendarEvents.userId,testUser));
    const occurrence=collectOccurrences(taskRows,eventRows).items.find(item=>item.reminderTaskId===task.id)!;
    expect(occurrence).toBeDefined();
    const key=candidate?.key??occurrence.key;
    expect((await request("/api/transitions/action",otherUser,{key,revision:0,action:"save_note",note:"private"})).status).toBe(404);
    const note=await request("/api/transitions/action",testUser,{key,revision:0,action:"save_note",note:"resume here"});
    expect(note.status).toBe(200);
    expect((await note.json()).record.note).toBe("resume here");
    expect((await request("/api/transitions/action",testUser,{key,revision:1,action:"partial"})).status).toBe(200);
    expect((await db.select().from(tasks).where(eq(tasks.id,task.id)))[0].isCompleted).toBe(false);
    expect(await transformationStore.read(testUser)).toEqual({status:"active",completedDays:1});
    const exported=await (await request("/api/transitions/export",testUser)).json();
    expect(exported.records).toEqual(expect.arrayContaining([expect.objectContaining({key,note:"resume here",status:"partial"})]));
    expect((await (await request("/api/transitions/export",otherUser)).json()).records).toEqual([]);
    const reminders=await (await request("/api/transitions/reminder-state",testUser)).json();
    expect(reminders.states[key]).toBe("partial");
    expect(JSON.stringify(reminders)).not.toContain("resume here");
    expect((await request("/api/transitions/reminder-state")).status).toBe(401);
    expect((await (await request("/api/transitions/reminder-state",otherUser)).json()).states).toEqual({});

  },30000);

  it("books with videos, blocks duplicates, and saves only the owner's reported work",async()=>{
    const path="/api/operating-cycle/workouts";
    const start=new Date(Date.now()+86400000*10).toISOString();
    const session={start,timezone:"UTC",minutes:20,sets:2,reps:8,list:["march","chair","wall"]};
    await database.db.insert(tasks).values({ userId: otherUser, title: "Workout reminder point", scheduledStart: new Date(Date.parse(start) + 60000).toISOString() });
    expect((await request(path)).status).toBe(401);
    expect((await request(path+"/schedule",otherUser,session)).status).toBe(201);
    expect((await request(path+"/schedule",otherUser,session)).status).toBe(409);
    const events=await database.db.select().from(calendarEvents).where(eq(calendarEvents.userId,otherUser));
    expect(events.find(e=>e.startTime===start)?.description?.match(/youtube/g)).toHaveLength(3);
    const log={requestId:randomUUID(),effort:"easy",entries:[{move:"chair",values:[6,7]}]};
    for(let n=0;n<2;n++)expect((await request(path,otherUser,log)).status).toBe(200);
    expect((await request(path,otherUser,{...log,effort:"hard"})).status).toBe(409);
    expect(await (await request(path,otherUser)).json()).toHaveLength(1);
    expect(await (await request(path,testUser)).json()).toHaveLength(0);
  });
  it("keeps guided sessions private, rejects stale clients and preserves erase revisions", async()=>{
    const path="/api/life-os/together";
    const {begin,starter}=await import("@shared/together");
    const write=(revision:number,session:unknown,uid?:string)=>fetch(origin+path,{method:"PUT",headers:headers(uid),body:JSON.stringify({revision,session})});
    const session=begin(starter("cook"));
    expect((await request(path)).status).toBe(401);
    expect((await write(0,session)).status).toBe(401);
    expect((await write(0,{...session,index:17},testUser)).status).toBe(400);
    const writes=await Promise.all([write(0,session,testUser),write(0,session,testUser)]);
    expect(writes.map(r=>r.status).sort()).toEqual([200,409]);
    expect(await (await request(path,otherUser)).json()).toEqual({revision:0,session:null});
    expect(await (await request(path,testUser)).json()).toEqual({revision:1,session});
    expect((await write(1,null,testUser)).status).toBe(200);
    expect((await write(0,session,testUser)).status).toBe(409);
    expect(await (await request(path,testUser)).json()).toEqual({revision:2,session:null});
  });

  it("reads a bounded owned timeline and records a generated recurring occurrence exactly once", async () => {
    const { begin, starter } = await import("@shared/together");
    const { db } = database;
    const eventId = randomUUID();
    const taskId = randomUUID();
    const blockId = randomUUID();
    const foreignEventId = randomUUID();
    const timezone = "America/Los_Angeles";
    const anchor = "2024-03-03T17:00:00.000Z";
    const occurrenceStart = "2024-03-10T16:00:00.000Z";
    await db.insert(calendarEvents).values([
      { id: eventId, userId: testUser, title: "Weekly movement", eventType: "workout", startTime: anchor,
        endTime: "2024-03-03T17:30:00.000Z", isRecurring: true, recurrenceRule: "weekly", linkedMeta: { recurrenceTimezone: timezone } },
      { id: foreignEventId, userId: otherUser, title: "Another person's activity", startTime: occurrenceStart, endTime: "2024-03-10T16:30:00.000Z" },
    ]);
    await db.insert(tasks).values({ id: taskId, userId: testUser, title: "Timed task", scheduledStart: "2024-03-10T18:00:00.000Z", scheduledEnd: "2024-03-10T18:30:00.000Z" });
    await db.insert(scheduleBlocks).values({ id: blockId, userId: testUser, title: "Weekly reflection", startTime: "12:00", endTime: "12:30", dayOfWeek: 0 });

    const agendaPath = `/api/operating-cycle/agenda?date=2024-03-09&days=3&timezone=${encodeURIComponent(timezone)}`;
    const bookedResponse = await request(agendaPath, testUser);
    expect(bookedResponse.headers.get("cache-control")).toBe("private, no-store");
    const booked = await bookedResponse.json();
    const row = booked.items.find((item: { start: string }) => item.start === occurrenceStart);
    const calendarSource = { eventId, occurrenceStart, timezone };
    expect(row).toMatchObject({ kind: "event", eventType: "workout", calendarSource });
    const otherZone = await (await request(agendaPath.replace(encodeURIComponent(timezone), "UTC"), testUser)).json();
    expect(otherZone.items).toContainEqual(expect.objectContaining({ id: row.id, calendarSource }));
    expect(booked.days).toBe(3);
    expect(booked.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: "task", taskId }),
      expect.objectContaining({ kind: "routine", scheduleBlockId: blockId }),
    ]));
    expect((await request(agendaPath)).status).toBe(401);
    expect((await request(agendaPath.replace("days=3", "days=43"), testUser)).status).toBe(400);
    const other = await (await request(agendaPath, otherUser)).json();
    expect(other.items.map((item: { calendarSource?: { eventId: string } }) => item.calendarSource?.eventId)).toEqual([foreignEventId]);

    const together = "/api/life-os/together";
    const readSession = async (uid: string) => (await request(together, uid)).json();
    const revision = (await readSession(testUser)).revision;
    const session = begin({ ...starter("workout"), calendarSource });
    const write = async (uid: string, version: number, draft: typeof session) => fetch(origin + together, {
      method: "PUT", headers: headers(uid), body: JSON.stringify({ revision: version, session: draft }),
    });
    const wrong = { ...session, plan: { ...session.plan, calendarSource: { ...calendarSource, occurrenceStart: "2024-03-10T17:00:00.000Z" } } };
    expect((await write(testUser, revision, wrong)).status).toBe(409);
    expect((await write(otherUser, (await readSession(otherUser)).revision, session)).status).toBe(409);
    expect((await write(testUser, revision, session)).status).toBe(200);
    const report = { revision: revision + 1, status: "completed" };
    for (let attempt = 0; attempt < 2; attempt++) {
      expect((await request(together + "/calendar-outcome", testUser, report)).status).toBe(200);
    }
    const occurrenceKey = JSON.stringify([eventId, occurrenceStart]);
    // The timeline must still report historical receipts outside the usual weekly cache.
    await db.update(guidedCalendarReports).set({ reportedAt: new Date("2024-03-28T09:00:00Z") })
      .where(eq(guidedCalendarReports.occurrenceKey, occurrenceKey));
    expect(await (await request(together + "/calendar-outcomes", testUser)).json()).toEqual([{ occurrenceKey, status: "completed" }]);
    expect(await (await request(together + "/calendar-outcomes", otherUser)).json()).toEqual([]);
    const after = await (await request(agendaPath, testUser)).json();
    expect(after.items.filter((item: { id: string }) => item.id === row.id)).toEqual([
      expect.objectContaining({ calendarSource, completed: true, guidedStatus: "completed" }),
    ]);
  });

  it("checks timed task and exact routine guide sources without reporting a Calendar outcome", async () => {
    const { begin, starter } = await import("@shared/together");
    type ScheduledSource = import("@shared/together").ScheduledSource;
    const { db } = database;
    const task = randomUUID(), foreignTask = randomUUID(), untimed = randomUUID(), point = randomUUID(), malformed = randomUUID();
    const routine = randomUUID(), foreignRoutine = randomUUID();
    const start = "2024-03-10T18:00:00.000Z", end = "2024-03-10T18:30:00.000Z";
    await db.insert(tasks).values([
      { id: task, userId: testUser, title: "Timed task", scheduledStart: start, scheduledEnd: end },
      { id: foreignTask, userId: otherUser, title: "Private task", scheduledStart: start, scheduledEnd: end },
      { id: untimed, userId: testUser, title: "Untimed task" },
      { id: point, userId: testUser, title: "Start-only task", scheduledStart: start },
      { id: malformed, userId: testUser, title: "Invalid end", scheduledStart: start, scheduledEnd: "not a date" },
    ]);
    await db.insert(scheduleBlocks).values([
      { id: routine, userId: testUser, title: "Sunday routine", dayOfWeek: 0, startTime: "11:00", endTime: "11:30" },
      { id: foreignRoutine, userId: otherUser, title: "Private routine", dayOfWeek: 0, startTime: "11:00", endTime: "11:30" },
    ]);
    const path = "/api/life-os/together";
    const current = await (await request(path, testUser)).json();
    const before = await (await request(path + "/calendar-outcomes", testUser)).json();
    const write = (scheduledSource: ScheduledSource, revision = current.revision) => fetch(origin + path, {
      method: "PUT", headers: headers(testUser), body: JSON.stringify({ revision, session: begin({ ...starter("custom"), scheduledSource }) }),
    });
    const source = { kind: "routine" as const, id: routine, occurrenceStart: start, timezone: "America/Los_Angeles" };
    expect((await write({ kind: "task", id: foreignTask })).status).toBe(409);
    expect((await write({ kind: "task", id: untimed })).status).toBe(409);
    expect((await write({ kind: "task", id: malformed })).status).toBe(409);
    expect((await write({ ...source, id: foreignRoutine })).status).toBe(409);
    expect((await write({ ...source, occurrenceStart: "2024-03-10T19:00:00.000Z" })).status).toBe(409);

    const pointWrite = await write({ kind: "task", id: point });
    expect(pointWrite.status).toBe(200);
    const taskWrite = await write({ kind: "task", id: task }, (await pointWrite.json()).revision);
    expect(taskWrite.status).toBe(200);
    const next = await taskWrite.json();
    expect((await request(path + "/calendar-outcome", testUser, { revision: next.revision, status: "completed" })).status).toBe(409);
    const routineWrite = await write(source, next.revision);
    expect(routineWrite.status).toBe(200);
    const saved = await routineWrite.json();
    expect(saved.session.plan.scheduledSource).toEqual(source);
    expect((await request(path + "/calendar-outcome", testUser, { revision: saved.revision, status: "completed" })).status).toBe(409);
    expect(await (await request(path + "/calendar-outcomes", testUser)).json()).toEqual(before);
    expect((await db.select().from(tasks).where(eq(tasks.id, task)))[0].isCompleted).toBe(false);

    await db.insert(calendarEvents).values({ userId: testUser, title: "Moved routine", startTime: end,
      endTime: "2024-03-10T19:00:00.000Z", linkedType: "schedule", linkedId: routine });
    expect((await write(source, saved.revision)).status).toBe(409);
  });

  it("completes only the exact owned routine without enabling reminders or reporting a Calendar outcome", async () => {
    const { occurrenceKey } = await import("@shared/transitions");
    const { db } = database;
    const userId = randomUUID();
    const blockId = randomUUID();
    await db.insert(users).values({ id: userId, email: userId + "@example.test" });
    try {
      await db.insert(scheduleBlocks).values({
        id: blockId, userId, dayOfWeek: 0, startTime: "09:00", endTime: "09:15", title: "Fictional Sunday reset",
      });
      const agenda = "/api/operating-cycle/agenda?date=2027-01-03&days=8&timezone=UTC";
      const read = async () => {
        const response = await request(agenda, userId);
        expect(response.status).toBe(200);
        const body = await response.json() as { items: import("@shared/operating-cycle").CycleAgendaItem[] };
        return body.items.filter(item => item.scheduleBlockId === blockId);
      };
      const before = await read();
      expect(before).toHaveLength(2);
      expect(before.map(item => item.routineTransition)).toEqual([{ status: "pending", revision: 0 }, { status: "pending", revision: 0 }]);
      const key = occurrenceKey("routine", blockId, before[0].start, before[0].end);
      const payload = { key, revision: 0, action: "complete", routineTimezone: "UTC" };
      const endpoint = "/api/transitions/action";
      expect((await request(endpoint, otherUser, payload)).status).toBe(404);
      expect((await request(endpoint, undefined, payload)).status).toBe(401);
      for (let attempt = 0; attempt < 2; attempt++) {
        const result = await request(endpoint, userId, payload);
        expect(result.status).toBe(200);
        expect((await result.json()).record).toMatchObject({ key, status: "completed", revision: 1 });
      }
      const after = await read();
      expect(after.map(item => item.completed)).toEqual([true, false]);
      expect(after.map(item => item.routineTransition)).toEqual([{ status: "completed", revision: 1 }, { status: "pending", revision: 0 }]);
      expect(await db.select().from(guidedCalendarReports).where(eq(guidedCalendarReports.userId, userId))).toEqual([]);
    } finally {
      await db.delete(scheduleBlocks).where(eq(scheduleBlocks.userId, userId));
      await db.delete(users).where(eq(users.id, userId));
    }
  });

})
