/** Seven simulated calendar days, real disposable PostgreSQL + authenticated HTTP
 * routes, deterministic clock and fake push transport. No provider calls. */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { users, goals, tasks, calendarEvents, scheduleBlocks, notifications, notificationPreferences, operatingCycleNoticeLedger } from "@shared/schema";
import { collectOccurrences, reminderIdentity, reminderOccurrences, transitionWindow } from "@shared/transitions";
const url = process.env.DWAI_CYCLE_TEST_DB_URL;
const uid = randomUUID(), guidedOnly = randomUUID();
const zone = "America/Los_Angeles";
const day = (d:number, time="16:00:00") => Date.parse(`2027-01-${String(d+3).padStart(2,"0")}T${time}Z`);
const iso = (t:number) => new Date(t).toISOString();
let dbModule: typeof import("../db"), server: Server, origin:string;
const path = "/api/operating-cycle/journey";
const req = (route:string,user=uid,body?:unknown,method=body?"POST":"GET") => fetch(origin+route,{method,headers:{"Content-Type":"application/json","x-test-user":user},body:body===undefined?undefined:JSON.stringify(body)});
const get = async (route:string,user=uid) => { const res=await req(route,user); expect(res.status).toBe(200); return res.json(); };
describe.skipIf(!url)("seven-day DWAI life-system acceptance simulation",()=>{
  beforeAll(async()=>{
    const parsed=new URL(url!);
    if(!["127.0.0.1","localhost"].includes(parsed.hostname)||parsed.username!=="dwai_test")throw new Error("Disposable loopback database required");
    process.env.DATABASE_URL=url!;
    dbModule=await import("../db");
    const {registerOperatingCycleRoutes}=await import("../routes/operating-cycle");
    const {registerTransitionRoutes}=await import("../routes/transitions");
    const app=express();app.use(express.json());
    app.use((req,_res,next)=>{req.session={userId:req.header("x-test-user")} as typeof req.session;next();});
    registerOperatingCycleRoutes(app);registerTransitionRoutes(app);
    await dbModule.db.insert(users).values([uid,guidedOnly].map(id=>({id,email:id+"@example.test",lastActiveAt:new Date(day(1))})));
    await new Promise<void>(resolve=>{server=app.listen(0,"127.0.0.1",resolve);});
    origin="http://127.0.0.1:"+(server.address() as {port:number}).port;
  },30000);
  afterAll(async()=>{
    vi.restoreAllMocks();vi.useRealTimers();
    if(server)await new Promise<void>(resolve=>server.close(()=>resolve()));
    if(!dbModule)return;
    for(const id of [uid,guidedOnly]){
      const {db}=dbModule;
      await db.delete(notifications).where(eq(notifications.userId,id));
      await db.delete(notificationPreferences).where(eq(notificationPreferences.userId,id));
      await db.delete(calendarEvents).where(eq(calendarEvents.userId,id));
      await db.delete(scheduleBlocks).where(eq(scheduleBlocks.userId,id));
      await db.delete(tasks).where(eq(tasks.userId,id));
      await db.delete(goals).where(eq(goals.userId,id));
      await db.delete(users).where(eq(users.id,id));
    }
    await dbModule.pool.end();
  });
  it("runs day 1 to day 7 with no inferred activity, no duplicate notices, and a safe return",async()=>{
    const {db}=dbModule;
    const {handleJourneyMessage,fetchJourneyView}=await import("../lib/transformation-chat");
    const {fetchTransitionView}=await import("../lib/transition-store");
    const {buildRemindersForUser}=await import("../push");
    const {runOperatingCycleForUser,setOperatingCyclePreferences,getOperatingCycleStatus}=await import("../operating-cycle-scheduler");
    const send=vi.fn<typeof import("../push").sendPushToUser>(async()=>({sent:1,removed:0}));
    const setClock=(time:number)=>vi.setSystemTime(time);
    const visit=async(time:number)=>{setClock(time);await db.update(users).set({lastActiveAt:new Date(time)}).where(eq(users.id,uid));};
    const run=(time:number,user=uid)=>runOperatingCycleForUser(user,time,send);
    const [shift]=await db.insert(calendarEvents).values({userId:uid,title:"Recurring work",startTime:iso(day(1,"18:00:00")),endTime:iso(day(1,"18:30:00")),isRecurring:true,recurrenceRule:"FREQ=DAILY;COUNT=7"}).returning();
    const [routine]=await db.insert(scheduleBlocks).values({userId:uid,title:"Household reset",dayOfWeek:2,startTime:"11:00",endTime:"11:20"}).returning();
    await db.insert(goals).values({userId:uid,title:"Finish a creative project"});
    for(const id of [uid,guidedOnly]){
      await db.insert(notificationPreferences).values({userId:id,accountabilityEnabled:true,quietHoursEnabled:true,quietHoursStart:"22:00",quietHoursEnd:"08:00",morningBriefingEnabled:true,morningBriefingTime:"08:00",eveningSummaryEnabled:true,eveningSummaryTime:"21:00"});
      await setOperatingCyclePreferences(id,{enabled:true,attentionEnabled:true,timezone:zone});
      expect((await handleJourneyMessage("Start my 90-day transformation",id))?.journey?.completedDays).toBe(0);
    }
    await visit(day(1));
    expect((await req("/api/transitions/preferences",uid,{enabled:true,timeZone:zone},"PUT")).status).toBe(200);
    const start={action:"start",hour:10,timezone:zone,steps:[{title:"Practice a handoff",instructions:"Leave a private note and reset the room."},{title:"Review",instructions:"Choose one change."}]};
    expect((await req(path,uid,start)).status).toBe(204);
    expect((await req(path,uid,start)).status).toBe(409);
    await Promise.all([run(day(1)),run(day(1))]);
    const plan=(await get(path)).plan;
    expect(plan.position).toBe(0);
    expect(plan.slot).toBe(iso(day(1,"18:30:00"))); // avoids recurring work
    expect((await req(path,uid,{action:"book",revision:plan.revision,slot:plan.slot})).status).toBe(204);
    expect((await handleJourneyMessage("I completed day 1",uid))?.journey?.completedDays).toBe(1);
    expect((await handleJourneyMessage("I completed day 1",uid))?.journey?.completedDays).toBe(1);

    // Day 2: uninterrupted focus; recurring work has its own dated occurrence.
    await visit(day(2,"18:05:00"));
    const [timing]=await db.select().from(notificationPreferences).where(eq(notificationPreferences.userId,uid));
    const reminderAt=day(2,"17:45:00");
    const pre=await buildRemindersForUser(uid,{...timing,preTaskEnabled:true,preTaskMinutes:15,postTaskEnabled:true},reminderAt,reminderAt+60000);
    expect(pre).toHaveLength(1);
    expect(pre[0].payload).toMatchObject({notificationType:"transition",url:"/"});
    expect(JSON.stringify(pre)).not.toContain("Recurring work");
    const current=await fetchTransitionView(uid,new Date(day(2,"18:05:00")));
    expect(current.now?.sourceId).toBe(shift.id);
    expect(current.next?.sourceId).toBe(routine.id);
    expect(current.next?.kind).toBe("routine");
    const key=current.now!.key, privateNote="Continue the private draft at paragraph three";
    expect((await req("/api/transitions/action",uid,{key,revision:0,action:"save_note",note:privateNote})).status).toBe(200);
    expect((await req("/api/transitions/action",guidedOnly,{key,revision:0,action:"save_note",note:"No access"})).status).toBe(404);
    expect((await req("/api/transitions/action",uid,{key,revision:1,action:"partial"})).status).toBe(200);
    expect((await req("/api/transitions/action",uid,{key,revision:1,action:"complete"})).status).toBe(409);
    const routineKey=current.next!.key;
    expect((await req("/api/transitions/action",uid,{key:routineKey,revision:0,action:"rest"})).status).toBe(200);
    expect((await fetchJourneyView(uid))?.completedDays).toBe(1);
    const state=await get("/api/transitions/reminder-state");
    expect(JSON.stringify(state)).not.toContain(privateNote);
    expect(state.states[key]).toBe("partial");
    const postAt=day(2,"18:30:00");
    expect(await buildRemindersForUser(uid,{...timing,preTaskEnabled:true,preTaskMinutes:15,postTaskEnabled:true},postAt,postAt+60000)).toHaveLength(0);
    const nextPre=day(3,"17:45:00");
    const day3Reminder=await buildRemindersForUser(uid,{...timing,preTaskEnabled:true,preTaskMinutes:15,postTaskEnabled:true},nextPre,nextPre+60000);
    expect(day3Reminder).toHaveLength(1);
    expect(day3Reminder[0].payload.tag).not.toBe(pre[0].payload.tag);
    const inputs=await db.select().from(calendarEvents).where(eq(calendarEvents.userId,uid));
    const all=collectOccurrences([],inputs,transitionWindow(day(2),zone)).items.filter(x=>x.sourceId===shift.id);
    expect(all).toHaveLength(7);
    expect(new Set(all.map(x=>reminderIdentity(x).id)).size).toBe(7);
    const pending=reminderOccurrences([],inputs,new Map([[key,"partial"]]),transitionWindow(day(2),zone));
    expect(pending.find(x=>x.key===key)).toBeUndefined();
    expect(pending.some(x=>x.sourceId===shift.id&&x.start===iso(day(3,"18:00:00")))).toBe(true);
    await run(day(2,"18:05:00"));

    // Day 3: elapsed booking plus time-only and genuine deadline tasks.
    await visit(day(3,"18:05:00"));
    const [restTask,deadline]=await db.insert(tasks).values([
      {userId:uid,title:"Optional reset",scheduledStart:iso(day(3,"17:00:00")),scheduledEnd:iso(day(3,"17:30:00"))},
      {userId:uid,title:"Real deadline",dueDate:"2027-01-05",scheduledStart:iso(day(3,"17:00:00")),scheduledEnd:iso(day(3,"17:30:00"))},
    ]).returning();
    for(const task of [restTask,deadline]){
      const occurrence=collectOccurrences([task],[]).items[0];
      expect((await req("/api/transitions/action",uid,{key:occurrence.key,revision:0,action:"rest"})).status).toBe(200);
    }
    await run(day(3,"18:05:00"));
    const review=(await getOperatingCycleStatus(uid)).lastReview!;
    expect(review.overdueTasks.map(t=>t.id)).not.toContain(restTask.id);
    expect(review.overdueTasks.map(t=>t.id)).toContain(deadline.id);
    expect((await get(path)).releasableBooking.start).toBe(plan.slot);
    expect((await get(path)).plan.position).toBe(0);
    expect((await get(path)).plan.problem).toContain("time has passed");
    expect((await fetchJourneyView(uid))?.completedDays).toBe(1);

    // Days 4–6: no app visits, no fabricated learning, duplicate-safe worker.
    for(const d of [4,5,6]){
      for(const time of ["15:00:00","16:00:00","23:00:00","05:00:00"]){
        const at=day(d,time)+(time==="05:00:00"?86400000:0);
        await Promise.all([run(at),run(at),run(at,guidedOnly),run(at,guidedOnly)]);
      }
    }
    expect((await fetchJourneyView(uid))?.completedDays).toBe(1);
    expect((await fetchJourneyView(guidedOnly))?.completedDays).toBe(0);
    expect((await getOperatingCycleStatus(uid)).lastReview?.away).toBe(true);
    expect((await getOperatingCycleStatus(guidedOnly)).lastReview?.away).toBe(true);
    const ledger=await db.select().from(operatingCycleNoticeLedger).where(eq(operatingCycleNoticeLedger.userId,uid));
    expect(new Set(ledger.map(n=>n.dateKey+":"+n.kind)).size).toBe(ledger.length);
    expect(ledger.filter(n=>n.dateKey>="2027-01-08"&&n.dateKey<="2027-01-09").every(n=>n.kind==="morning")).toBe(true);
    expect(send.mock.calls.some(([,payload])=>JSON.stringify(payload).includes(privateNote))).toBe(false);
    expect((await db.select().from(tasks).where(eq(tasks.userId,uid))).filter(t=>t.title==="Practice a handoff")).toHaveLength(1);
    expect((await db.select().from(tasks).where(eq(tasks.userId,uid))).filter(t=>t.title==="Review")).toHaveLength(0);

    // Day 7: return and explicitly release the booking, preserving history.
    await visit(day(7));
    const returning=await get(path);
    expect(returning.away).toBe(false);
    expect(returning.plan.taskId).toBe(plan.taskId);
    const release={action:"release_booking",revision:returning.plan.revision,...returning.releasableBooking};
    const results=await Promise.all([req(path,uid,release),req(path,uid,release)]);
    expect(results.map(r=>r.status).sort()).toEqual([204,409]);
    const [savedTask]=await db.select().from(tasks).where(eq(tasks.id,plan.taskId));
    expect(savedTask.scheduledStart).toBeNull();
    expect(savedTask.isCompleted).toBe(false);
    const events=await db.select().from(calendarEvents).where(eq(calendarEvents.userId,uid));
    expect(events.find(e=>e.startTime===plan.slot&&e.title==="Practice a handoff")?.linkedMeta).toMatchObject({journeyBookingReleased:true});
    expect(events.find(e=>e.id===shift.id)?.recurrenceRule).toBe("FREQ=DAILY;COUNT=7");
    await run(day(7,"16:15:00"));
    const recovered=await get(path);
    expect(recovered.plan.slot).toBe(iso(day(7,"18:30:00")));
    expect((await req(path,uid,{action:"book",revision:recovered.plan.revision,slot:recovered.plan.slot})).status).toBe(204);
    const booked=await get(path);
    expect((await req(path,uid,{action:"complete",revision:booked.plan.revision,outcome:"Actually tried the handoff."})).status).toBe(204);
    expect((await get(path)).plan.position).toBe(1);
    expect((await fetchJourneyView(uid))?.completedDays).toBe(1);
    expect((await handleJourneyMessage("I completed day 2",uid))?.journey?.completedDays).toBe(2);
    expect((await get(path)).plan.position).toBe(1);
    const exported=await get("/api/transitions/export");
    expect(exported.records).toEqual(expect.arrayContaining([expect.objectContaining({key,note:privateNote,status:"partial"})]));
    expect((await get("/api/transitions/export",guidedOnly)).records).toEqual([]);
    // Changing the review timezone leaves saved absolute calendar commitments untouched.
    await setOperatingCyclePreferences(uid,{enabled:true,attentionEnabled:true,timezone:"America/New_York"});
    await run(day(7,"17:00:00"));
    expect((await getOperatingCycleStatus(uid)).lastReview?.timezone).toBe("America/New_York");
    expect((await get("/api/transitions")).preferences.timeZone).toBe("America/New_York");
    expect((await get(path)).plan.timezone).toBe("America/New_York");
    expect((await db.select().from(calendarEvents).where(eq(calendarEvents.id,shift.id)))[0].startTime).toBe(shift.startTime);
  },60000);
});
