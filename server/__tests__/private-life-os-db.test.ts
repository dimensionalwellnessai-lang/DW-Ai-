/** Disposable loopback PostgreSQL only. Real owner fixture may be supplied
 * through a private path outside the repository; never print its contents. */
import { afterAll,beforeAll,describe,expect,it,vi } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { users,calendarEvents,tasks,notifications,notificationPreferences,lifeOsProfiles } from "@shared/schema";
import { lifeOsBundleSchema,externalEvents,personalizedJourney,snapshotInfo } from "@shared/life-os";
import { agendaFor } from "@shared/operating-cycle";
import { reminderOccurrences } from "@shared/transitions";
import { readFileSync } from "node:fs";
const url=process.env.DWAI_CYCLE_TEST_DB_URL;
const uid=randomUUID(),other=randomUUID(),realUser=randomUUID();
const t=Date.parse("2026-12-27T20:00:00Z"),iso=(n:number)=>new Date(n).toISOString();
let server:Server,origin:string,database:typeof import("../db");
const bundle=lifeOsBundleSchema.parse({schemaVersion:1,source:{title:"Private test curriculum",revision:"fixture-1",workbookUrl:"https://example.test/workbook",masterUrl:"https://example.test/master"},timezone:"America/Los_Angeles",
  lessons:Array.from({length:90},(_,i)=>({day:i+1,date:new Date(Date.UTC(2026,11,26)+i*86400000).toISOString().slice(0,10),title:"Personal lesson "+(i+1),concept:"Explore this concept.",practice:"Run a practical experiment.",reflection:"What changed?",resources:["https://example.test/lesson"]})),
  initialReported:[{day:1,status:"partial"},{day:2,status:"partial"}],content:{opening:"Welcome",introduction:"My journey",closing:"Follow along",standard:"Practical challenge and meaningful question."},
  calendar:{capturedAt:iso(t),coverageStart:"2026-12-26T08:00:00Z",coverageEnd:"2027-03-26T07:00:00Z",sources:["Personal","Assistant"],blockingCalendarIds:["primary","second"],events:[{id:"personal-event",calendar:"Personal",title:"Personal commitment",start:iso(t+3600000),end:iso(t+5400000),ownerAction:true},{id:"assistant-block",calendar:"Assistant",title:"Assistant-only operations",start:iso(t+3600000),end:iso(t+5400000),ownerAction:false}]}});
function request(path:string,owner?:string,body?:unknown,method=body?"POST":"GET"){return fetch(origin+path,{method,headers:{"Content-Type":"application/json",...(owner?{"x-test-user":owner}:{})},body:body===undefined?undefined:JSON.stringify(body)});}
async function get(path:string,user=uid){const res=await request(path,user);expect(res.status).toBe(200);return res.json();}
async function importBundle(user:string,b:unknown){const p=await request("/api/life-os/preview",user,b);expect(p.status).toBe(200);const preview=await p.json();const command={bundle:b,digest:preview.digest,expectedRevision:preview.expectedRevision,carryExisting:false};expect((await request("/api/life-os/import",user,command)).status).toBe(200);return command;}
describe.skipIf(!url)("private Master Life OS integration",()=>{
  beforeAll(async()=>{
    const p=new URL(url!);if(!["localhost","127.0.0.1"].includes(p.hostname)||p.username!=="dwai_test")throw Error("Disposable test database required");
    process.env.DATABASE_URL=url!;database=await import("../db");
    const app=express();app.use(express.json({limit:"2mb"}));app.use((req,_res,next)=>{req.session={userId:req.header("x-test-user")} as typeof req.session;next()});
    const {registerLifeOsRoutes}=await import("../routes/life-os");registerLifeOsRoutes(app);
    const {registerOperatingCycleRoutes}=await import("../routes/operating-cycle");registerOperatingCycleRoutes(app);
    const {registerTransitionRoutes}=await import("../routes/transitions");registerTransitionRoutes(app);
    const {registerExperienceStateRoutes}=await import("../routes/experience-state");registerExperienceStateRoutes(app);
    await database.db.insert(users).values([uid,other,realUser].map(id=>({id,email:id+"@example.test"})));
    await new Promise<void>(resolve=>{server=app.listen(0,"127.0.0.1",resolve)});origin="http://127.0.0.1:"+(server.address() as {port:number}).port;
  },30000);
  afterAll(async()=>{
    vi.useRealTimers();if(server)await new Promise<void>(resolve=>server.close(()=>resolve()));
    if(database){for(const id of [uid,other,realUser]){await database.db.delete(notifications).where(eq(notifications.userId,id));await database.db.delete(notificationPreferences).where(eq(notificationPreferences.userId,id));await database.db.delete(calendarEvents).where(eq(calendarEvents.userId,id));await database.db.delete(tasks).where(eq(tasks.userId,id));await database.db.delete(users).where(eq(users.id,id));}expect(await database.db.select().from(lifeOsProfiles).where(eq(lifeOsProfiles.userId,uid))).toEqual([]);await database.pool.end();}
  });
  it("imports 90 dated lessons, preserves partials, isolates owner data, and integrates actual agenda and content approval",async()=>{
    vi.setSystemTime(t);const {db}=database;
    expect((await request("/api/life-os")).status).toBe(401);
    expect((await request("/api/life-os/preview",uid,{...bundle,lessons:bundle.lessons.slice(1)})).status).toBe(400);
    const command=await importBundle(uid,bundle);
    expect((await request("/api/life-os/import",uid,command)).status).toBe(200);
    const state=await get("/api/life-os");expect(state.profile.revision).toBe(1);
    expect(state.journey.lesson.day).toBe(2);expect(state.journey.lesson.title).toBe("Personal lesson 2");
    expect(state.journey.completedDays).toBe(0);expect(state.journey.personalized.reported).toEqual({"1":"partial","2":"partial"});
    const view=await get("/api/transformation");expect(view.lesson.title).toBe("Personal lesson 2");
    const {handleJourneyMessage}=await import("../lib/transformation-chat");expect((await handleJourneyMessage("What's my lesson today?",uid))?.response).toContain("Personal lesson 2");
    expect((await get("/api/life-os",other)).profile).toBeNull();expect(await get("/api/life-os/export",other)).toBeNull();
    expect((await request("/api/life-os/content/2",uid)).status).toBe(409);
    const {fetchTransitionView,setTransitionPreferences}=await import("../lib/transition-store");await setTransitionPreferences(uid,true,bundle.timezone);
    const cycle=await get("/api/operating-cycle?timezone=America%2FLos_Angeles");expect(cycle.agenda.map((x:{title:string})=>x.title)).toEqual(["Personal commitment"]);
    const day=await get("/api/operating-cycle/agenda?timezone=America%2FLos_Angeles&date=2026-12-27");expect(day.items.map((x:{title:string})=>x.title)).toEqual(["Personal commitment"]);
    expect(cycle.externalCalendar.eventCount).toBe(2);expect(cycle.externalCalendar.assistantOnly).toBe(1);
    const transit=await fetchTransitionView(uid,new Date(t));expect(transit.next?.external).toBe(true);
    expect((await request("/api/transitions/action",other,{key:transit.next!.key,revision:0,action:"save_note",note:"no"})).status).toBe(404);
    expect((await request("/api/transitions/action",uid,{key:transit.next!.key,revision:0,action:"save_note",note:"Private transition"})).status).toBe(200);
    const ext=externalEvents(state.profile,[]);expect(reminderOccurrences([],ext,new Map())).toEqual([]);
    expect(await db.select().from(calendarEvents).where(eq(calendarEvents.userId,uid))).toEqual([]);
    const {readCycle}=await import("../lib/operating-cycle-read");
    const input=await db.transaction(tx=>readCycle(tx,uid,t));expect(agendaFor(input,t+3600000,t+4200000,bundle.timezone).items).toHaveLength(1);
    const stale=await db.transaction(tx=>readCycle(tx,uid,t+49*3600000));expect(agendaFor(stale,t+49*3600000,t+50*3600000,bundle.timezone).uncertain.length).toBeGreaterThan(0);
    const denied={day:2,revision:1,status:"partial",privateNote:"SECRET REFLECTION",approvedPublicText:"Public observation"};
    expect((await request("/api/life-os/outcome",uid,denied,"PUT")).status).toBe(400);
    expect((await request("/api/life-os/outcome",uid,{...denied,approvePublicText:true},"PUT")).status).toBe(200);
    expect((await request("/api/life-os/outcome",uid,{...denied,approvePublicText:true},"PUT")).status).toBe(409);
    const draft=await get("/api/life-os/content/2");expect(draft.prompt).toContain("Public observation");expect(draft.prompt).not.toContain("SECRET REFLECTION");
    expect((await request("/api/life-os/content/2",other)).status).toBe(409);
    const execution=await import("../lib/execution-store"),runner=await import("../lib/execution-runner");
    for(const operation of ["lesson_pack","content_brief"] as const){
      const proposed=await execution.createAssignment(uid,randomUUID(),{provider:"dw_local",operation,title:"Prepare day two",brief:"Use saved approved material only.",lessonDay:2,priority:"normal",dependsOn:[]},t);
      await execution.commandAssignment(uid,proposed.id,{action:"approve",revision:proposed.revision,digest:proposed.digest,shareExternal:false},t);
      await runner.runExecutionForUser(uid,t,{id:proposed.id});
      const result=(await execution.executionDetail(uid,proposed.id)).item;
      expect(result.status,result.problem??"").toBe("verified");
      expect(result.receipt?.text).toContain(operation==="lesson_pack"?"Personal lesson 2":"Public observation");
      expect(result.receipt?.text).not.toContain("SECRET REFLECTION");
    }
    expect((await handleJourneyMessage("I completed day 2",uid))?.response).toContain("Day 2 is recorded");
    const after=await get("/api/life-os");expect(after.journey.completedDays).toBe(1);expect(after.journey.personalized.reported["1"]).toBe("partial");
    expect((await request("/api/life-os/outcome",uid,{day:2,revision:after.profile.revision,status:"completed",approvedPublicText:""},"PUT")).status).toBe(200);
    expect((await request("/api/life-os/content/2",uid)).status).toBe(409);
    // Existing worker is the only briefing mechanism; imported title and day agree.
    const {runOperatingCycleForUser,setOperatingCyclePreferences,getOperatingCycleStatus}=await import("../operating-cycle-scheduler");
    await setOperatingCyclePreferences(uid,{enabled:true,attentionEnabled:true,timezone:bundle.timezone});
    const send=vi.fn<typeof import("../push").sendPushToUser>(async()=>({sent:1,removed:0}));
    const [interrupted]=await db.insert(notifications).values({userId:uid,type:"operating_cycle",title:"Previous inbox notice",body:"Saved but unacknowledged",createdAt:new Date(t-31*60000),metadata:{kind:"morning",pushState:"pending"}}).returning();
    await runOperatingCycleForUser(uid,t,send);
    const [recovered]=await db.select().from(notifications).where(eq(notifications.id,interrupted.id));
    expect(recovered.metadata).toMatchObject({pushState:"unknown"});expect(send.mock.calls.every(([,p])=>p.tag!==interrupted.id)).toBe(true);
    expect((await getOperatingCycleStatus(uid)).lastReview?.transformation).toMatchObject({nextDay:2,title:"Personal lesson 2",completedDays:1});
    expect(send.mock.calls.every(([,p])=>!JSON.stringify(p).includes("SECRET REFLECTION"))).toBe(true);
    vi.useRealTimers();
  },40000);
  it("fails closed on missing multi-calendar availability and never queries unselected calendars",async()=>{
    const {seal,calendarBusy}=await import("../lib/journey-calendar");
    vi.stubEnv("DW_CALENDAR_ENABLED","true");vi.stubEnv("DW_GOOGLE_CLIENT_ID","dummy");vi.stubEnv("DW_GOOGLE_CLIENT_SECRET","dummy");vi.stubEnv("DW_PUBLIC_ORIGIN","https://example.test");vi.stubEnv("DW_CALENDAR_KEY","a".repeat(64));
    try{const token=seal(uid,"test-refresh"),send=vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({access_token:"fake"})).mockResolvedValueOnce(Response.json({calendars:{primary:{busy:[]},second:{busy:[{start:iso(t),end:iso(t+3600000)}]}}}));
      expect(await calendarBusy(uid,token,t,t+86400000,send,["primary","second"])).toHaveLength(1);
      expect(JSON.parse(String(send.mock.calls[1][1]?.body)).items).toEqual([{id:"primary"},{id:"second"}]);
      const fail=vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({access_token:"fake"})).mockResolvedValueOnce(Response.json({calendars:{primary:{busy:[]}}}));
      await expect(calendarBusy(uid,token,t,t+86400000,fail,["primary","second"])).rejects.toThrow();
    }finally{vi.unstubAllEnvs();}
  });
  it("refreshes an approved mapping atomically, retains progress, rejects partial reads and disconnect races",async()=>{
    vi.stubEnv("DW_CALENDAR_ENABLED","true");vi.stubEnv("DW_GOOGLE_CLIENT_ID","dummy");vi.stubEnv("DW_GOOGLE_CLIENT_SECRET","dummy");vi.stubEnv("DW_PUBLIC_ORIGIN","https://example.test");vi.stubEnv("DW_CALENDAR_KEY","a".repeat(64));
    try{
      await importBundle(other,bundle);
      const {seal}=await import("../lib/journey-calendar");
      const {connectLifeCalendar,configureLifeCalendar,calendarConnectionStatus,refreshLifeCalendar,disconnectLifeCalendar}=await import("../lib/life-calendar-sync");
      const {readLifeOs,recordPersonalOutcome}=await import("../lib/life-os-store");
      const token=seal(other+":life-os-events","secret-refresh-token");
      expect(await connectLifeCalendar(other,1,token)).toBe(true);
      expect(await connectLifeCalendar(other,1,token)).toBe(false);
      const connection=await calendarConnectionStatus(other);
      expect(JSON.stringify(await get("/api/life-os/export",other))).not.toContain(token);
      expect(JSON.stringify(await get("/api/life-os/calendar",other))).not.toContain(token);
      const mapping=[{source:"Personal",calendarId:"personal@example.test",ownerAction:true},{source:"Assistant",calendarId:"assistant@example.test",ownerAction:false}];
      const provider=(bad=false,hold?:()=>Promise<void>)=>vi.fn<typeof fetch>(async(input)=>{
        const path=new URL(String(input)).pathname;
        if(path.endsWith("/token"))return Response.json({access_token:"fake"});
        if(path.endsWith("/calendarList"))return Response.json({items:mapping.map(m=>({id:m.calendarId,summary:m.source,accessRole:"owner",timeZone:bundle.timezone}))});
        if(path.includes("personal%40example.test")){
          await hold?.();return Response.json({items:[{id:"google-event",summary:"Updated commitment",start:{dateTime:iso(t+7200000)},end:{dateTime:iso(t+9000000)}}]});
        }
        return bad?new Response("",{status:403}):Response.json({items:[{id:"assistant-job",summary:"Assistant-only operations",start:{dateTime:iso(t+7200000)},end:{dateTime:iso(t+9000000)}}]});
      });
      expect(await configureLifeCalendar(other,mapping.slice(0,1),connection.sync!.generation,provider())).toBe(false);
      expect(await configureLifeCalendar(other,mapping,connection.sync!.generation,provider())).toBe(true);
      expect(snapshotInfo(await readLifeOs(other),t)?.stale).toBe(true);
      expect(await refreshLifeCalendar(other,t,true,provider())).toBe("refreshed");
      const first=(await readLifeOs(other))!;expect(snapshotInfo(first,t)).toMatchObject({stale:false,live:true,eventCount:2,assistantOnly:1});
      expect(first.bundle.calendar?.events.map(e=>e.title)).toContain("Updated commitment");
      expect(await refreshLifeCalendar(other,t+1000,true,provider())).toBe("not_due");
      expect(await refreshLifeCalendar(other,t+3*60000,true,provider(true))).toBe("failed");
      const failed=(await readLifeOs(other))!;expect(failed.bundle.calendar).toEqual(first.bundle.calendar);expect(snapshotInfo(failed,t+3*60000)?.stale).toBe(true);
      // A user's outcome entered during provider I/O survives the transaction.
      expect(await refreshLifeCalendar(other,t+6*60000,true,provider(false,async()=>{await recordPersonalOutcome(other,2,{status:"completed",privateNote:"private record"});}))).toBe("refreshed");
      const completed=(await readLifeOs(other))!;expect(completed.outcomes[2].status).toBe("completed");
      expect(await refreshLifeCalendar(other,t+9*60000,true,provider(false,async()=>{await disconnectLifeCalendar(other);}))).toBe("superseded");
      const final=(await readLifeOs(other))!;expect(final.bundle.calendar).toEqual(completed.bundle.calendar);expect(final.outcomes[2].privateNote).toBe("private record");expect((await calendarConnectionStatus(other)).connected).toBe(false);expect(snapshotInfo(final,t+9*60000)?.stale).toBe(true);
      expect(await database.db.select().from(calendarEvents).where(eq(calendarEvents.userId,other))).toEqual([]);
    }finally{vi.unstubAllEnvs();}
  },40000);
  it.skipIf(!process.env.DWAI_PRIVATE_FIXTURE)("validates an explicitly supplied fixture without copying its contents into the repository",async()=>{
    const b=lifeOsBundleSchema.parse(JSON.parse(readFileSync(process.env.DWAI_PRIVATE_FIXTURE!,"utf8")));
    await importBundle(realUser,b);
    const state=await get("/api/life-os",realUser);expect(state.profile.bundle.lessons).toHaveLength(90);
    expect(state.journey.completedDays).toBe(0);
    const t=Date.parse(b.lessons[1].date+"T12:00:00Z");
    const local=new Intl.DateTimeFormat("en-CA",{timeZone:b.timezone,year:"numeric",month:"2-digit",day:"2-digit"}).format(t);
    const expected=b.lessons.find(l=>l.date===local);
    const p=personalizedJourney(state.profile,"active",t);
    expect(p.lesson?.day).toBe(expected?.day??1);expect(p.personalized?.currentOutcome).toBe(b.initialReported.find(r=>r.day===(expected?.day??1))?.status??null);
    expect(state.profile.bundle.calendar.events.length).toBe(b.calendar!.events.length);expect(snapshotInfo(state.profile)?.assistantOnly).toBe(b.calendar!.events.filter(e=>!e.ownerAction).length);
  },30000);
});
