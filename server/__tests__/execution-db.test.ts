/** Uses only disposable loopback PostgreSQL and synthetic accounts. */
import { beforeAll,afterAll,describe,it,expect,vi } from "vitest";
import { randomUUID } from "node:crypto";
import express from "express";
import type { Server } from "node:http";
import { eq,and } from "drizzle-orm";
import { users,goals,tasks,calendarEvents,dwExecutionAssignments as jobs,dwExecutionEvents,notifications } from "@shared/schema";
import type { AssignmentSpec,ExecutionItem } from "@shared/execution";
import type { ExecutionGateway } from "../lib/execution-gateway";
const url=process.env.DWAI_CYCLE_TEST_DB_URL;
const uid=randomUUID(),other=randomUUID(),gid=randomUUID(),tid=randomUUID(),foreign=randomUUID(),away=randomUUID();
const now=Date.parse("2027-01-04T16:00:00Z"),iso=(n:number)=>new Date(n).toISOString();
let database:typeof import("../db"),store:typeof import("../lib/execution-store"),runner:typeof import("../lib/execution-runner"),server:Server,origin:string;
const local=(spec:Partial<AssignmentSpec>={}):AssignmentSpec=>({provider:"dw_local",operation:"portfolio_review",title:"Portfolio",brief:"Review saved work.",priority:"normal",dependsOn:[],...spec});
const remote=():AssignmentSpec=>({...local(),provider:"perplexity",operation:"research",title:"Research",brief:"Public topic only."});
async function http(path:string,method="GET",body?:unknown,owner=uid){
  return fetch(origin+"/api/execution"+path,{method,headers:{"content-type":"application/json",...(owner?{"x-test-user":owner}:{})},...(body?{body:JSON.stringify(body)}:{})});
}
async function approve(job:ExecutionItem,owner=uid){
  return store.commandAssignment(owner,job.id,{action:"approve",revision:job.revision,digest:job.digest,shareExternal:true},now);
}
describe.skipIf(!url)("DW execution: persisted consent, recovery and evidence",()=>{
  beforeAll(async()=>{
    const u=new URL(url!);if(!["127.0.0.1","localhost"].includes(u.hostname)||u.username!=="dwai_test")throw Error("Disposable test DB required");
    process.env.DATABASE_URL=url!;
    database=await import("../db");store=await import("../lib/execution-store");runner=await import("../lib/execution-runner");
    const {registerOperatingCycleRoutes}=await import("../routes/operating-cycle");
    const app=express();app.use(express.json());app.use((req,_,next)=>{req.session={userId:req.header("x-test-user")} as typeof req.session;next();});registerOperatingCycleRoutes(app);
    await database.db.insert(users).values([uid,other,away].map(id=>({id,email:id+"@example.test",lastActiveAt:new Date(now-4*86400000)})));
    await database.db.insert(goals).values([{id:gid,userId:uid,title:"Learn a skill"},{id:foreign,userId:other,title:"Private other goal"}]);
    await database.db.insert(tasks).values({id:tid,userId:uid,title:"Read a chapter",status:"pending"});
    await new Promise<void>(resolve=>{server=app.listen(0,"127.0.0.1",resolve);});const addr=server.address();if(!addr||typeof addr==="string")throw Error("Test listener");origin="http://127.0.0.1:"+addr.port;
  },30000);
  afterAll(async()=>{
    if(server)await new Promise<void>(resolve=>server.close(()=>resolve()));
    if(database){await database.db.delete(calendarEvents).where(eq(calendarEvents.userId,uid));await database.db.delete(tasks).where(eq(tasks.userId,uid));await database.db.delete(goals).where(eq(goals.userId,uid));await database.db.delete(goals).where(eq(goals.userId,other));for(const owner of [uid,other,away])await database.db.delete(users).where(eq(users.id,owner));await database.pool.end();}
  },30000);
  it("deduplicates exact proposals, rejects missing/stale approvals and other-owner records, returns actual verified local receipt",async()=>{
    expect((await http("","GET",undefined,"")).status).toBe(401);
    const spec=local({operation:"source_brief",source:{kind:"task",id:tid}}),requestId=randomUUID();
    const job:ExecutionItem=await (await http("/jobs","POST",{requestId,spec})).json();
    expect(job.status).toBe("awaiting_approval");
    expect((await runner.runExecutionForUser(uid,now,{id:job.id})).claimed).toBe(0);
    expect((await (await http("/jobs","POST",{requestId,spec})).json()).id).toBe(job.id);
    expect((await http("/jobs","POST",{requestId,spec:{...spec,title:"Different"}})).status).toBe(409);
    expect((await http("/jobs/"+job.id,"GET",undefined,other)).status).toBe(404);
    expect((await http("/jobs","POST",{requestId:randomUUID(),spec:local({operation:"source_brief",source:{kind:"goal",id:foreign}})})).status).toBe(404);
    expect((await http("/jobs","POST",{requestId:randomUUID(),spec:local({dependsOn:[job.id]})},other)).status).toBe(404);
    expect((await http("/jobs/"+job.id+"/command","POST",{action:"approve",revision:job.revision+1,digest:job.digest,shareExternal:false})).status).toBe(409);
    await approve(job);
    const attempts=await Promise.all([runner.runExecutionForUser(uid,now,{id:job.id}),runner.runExecutionForUser(uid,now,{id:job.id})]);expect(attempts.reduce((n,a)=>n+a.claimed,0)).toBe(1);
    const detail=await store.executionDetail(uid,job.id);expect(detail.item.status).toBe("verified");expect(detail.item.receipt?.text).toContain("Read a chapter");expect(detail.history.filter(x=>x.type==="artifact_verified")).toHaveLength(1);
    const {sha256}=await import("../lib/execution-gateway");expect(detail.item.receipt?.sha256).toBe(sha256(detail.item.receipt!.text));
    expect((await database.db.select().from(tasks).where(eq(tasks.id,tid)))[0].status).toBe("pending");
    const reviewed=await store.commandAssignment(uid,job.id,{action:"feedback",revision:detail.item.revision,decision:"needs_revision",note:"More specific next step"},now);
    expect(reviewed.feedback?.decision).toBe("needs_revision");expect((await store.executionSummary(uid,now,"UTC")).needsRevision).toBe(1);
    expect((await (await http("/export","GET",undefined,other)).json()).assignments).toEqual([]);
  });
  it("executes exact approved local schedule once and verifies both records without marking personal completion",async()=>{
    const schedule={kind:"goal" as const,id:gid,requestId:randomUUID(),title:"Practice reading",instructions:"Read for fifteen minutes.",start:iso(now+3600000),end:iso(now+4500000),timezone:"UTC"};
    const job=await store.createAssignment(uid,randomUUID(),local({operation:"schedule_action",title:schedule.title,brief:schedule.instructions,schedule}),now);
    await approve(job);await runner.runExecutionForUser(uid,now,{id:job.id});
    const item=(await store.executionDetail(uid,job.id)).item;expect(item.status,item.problem??"").toBe("verified");expect(item.receipt?.evidence).toBe("local_write_readback");
    await runner.runExecutionForUser(uid,now,{id:job.id});
    const refs=item.receipt!.references;expect(refs).toHaveLength(2);
    const [task]=await database.db.select().from(tasks).where(eq(tasks.id,refs[0].id));const [event]=await database.db.select().from(calendarEvents).where(eq(calendarEvents.id,refs[1].id));
    expect(event.linkedId).toBe(task.id);expect(task.status).not.toBe("completed");
    const agendaUrl=origin+"/api/operating-cycle/agenda?timezone=UTC&date=2027-01-04";
    const agenda=await fetch(agendaUrl,{headers:{"x-test-user":uid}}).then(r=>r.json());
    expect(agenda.items).toEqual(expect.arrayContaining([expect.objectContaining({title:schedule.title,description:schedule.instructions,taskId:task.id})]));
    expect((await fetch(agendaUrl,{headers:{"x-test-user":other}}).then(r=>r.json())).items).toEqual([]);
    expect((await fetch(agendaUrl)).status).toBe(401);
    expect((await fetch(origin+"/api/operating-cycle/agenda?timezone=UTC&date=2027-02-30",{headers:{"x-test-user":uid}})).status).toBe(400);
    const conflict=await store.createAssignment(uid,randomUUID(),local({operation:"schedule_action",schedule:{...schedule,requestId:randomUUID(),title:"Conflict"}}),now);await approve(conflict);await runner.runExecutionForUser(uid,now,{id:conflict.id});expect((await store.executionDetail(uid,conflict.id)).item.status).toBe("blocked");
  });
  it("requires explicit sharing, fails closed without a gateway, recovers lost leases by polling and verifies actual artifact bytes",async()=>{
    const {sha256}=await import("../lib/execution-gateway");
    const job=await store.createAssignment(uid,randomUUID(),remote(),now);
    await expect(store.commandAssignment(uid,job.id,{action:"approve",revision:job.revision,digest:job.digest,shareExternal:false},now)).rejects.toThrow("Explicit consent");
    await approve(job);
    const text="Verified synthetic research draft",hash=sha256(text);
    const gateway:ExecutionGateway={available:()=>true,connection:vi.fn(async()=>({state:"ready",operations:["research"]})),dispatch:vi.fn(async()=>({state:"pending"})),poll:vi.fn(async()=>({state:"complete",receiptId:"receipt1",artifactSha256:hash})),cancel:vi.fn(async()=>({state:"cancelled"})),artifact:vi.fn(async()=>({text,sha256:hash,receiptId:"receipt1"}))};
    await runner.runExecutionForUser(uid,now,{id:job.id,gateway:{...gateway,available:()=>false}});
    let item=(await store.executionDetail(uid,job.id)).item;expect(item.status).toBe("blocked");expect(item.remoteStarted).toBe(false);
    await store.commandAssignment(uid,job.id,{action:"retry",revision:item.revision},now);
    await runner.runExecutionForUser(uid,now,{id:job.id,gateway});expect(gateway.dispatch).toHaveBeenCalledTimes(1);
    item=(await store.executionDetail(uid,job.id)).item;expect(item.status).toBe("waiting_external");
    await database.db.update(jobs).set({status:"running",leaseToken:"abandoned",leaseUntil:new Date(now-1),nextAttemptAt:new Date(now-1)}).where(eq(jobs.id,job.id));
    await runner.runExecutionForUser(uid,now+600000,{id:job.id,gateway});item=(await store.executionDetail(uid,job.id)).item;
    expect(item.status).toBe("verified");expect(item.receipt?.text).toBe(text);expect(gateway.dispatch).toHaveBeenCalledTimes(1);expect(gateway.poll).toHaveBeenCalledTimes(1);expect(gateway.artifact).toHaveBeenCalledTimes(1);
  });
  it("does not claim cancellation from not-found; blocks corrupted artifacts and reconciles dependencies",async()=>{
    const {sha256}=await import("../lib/execution-gateway");
    const job=await store.createAssignment(uid,randomUUID(),remote(),now);await approve(job);
    const dependent=await store.createAssignment(uid,randomUUID(),local({dependsOn:[job.id]}),now);await approve(dependent);
    const gw:ExecutionGateway={available:()=>true,connection:async()=>({state:"ready",operations:["research"]}),dispatch:async()=>({state:"pending"}),poll:async()=>({state:"complete",receiptId:"x",artifactSha256:sha256("real")}),artifact:async()=>({text:"fake",sha256:sha256("real"),receiptId:"x"}),cancel:async()=>({state:"not_found"})};
    await runner.runExecutionForUser(uid,now,{id:dependent.id,gateway:gw});expect((await store.executionDetail(uid,dependent.id)).item.status).toBe("queued");
    await runner.runExecutionForUser(uid,now,{id:job.id,gateway:gw});
    for(let i=1;i<=3;i++)await runner.runExecutionForUser(uid,now+i*20*60000,{id:job.id,gateway:gw});
    let item=(await store.executionDetail(uid,job.id)).item;expect(item.status).toBe("blocked");expect(item.receipt).toBeNull();
    await store.commandAssignment(uid,job.id,{action:"cancel",revision:item.revision},now+3600000);
    await runner.runExecutionForUser(uid,now+3600000,{id:job.id,gateway:gw});
    item=(await store.executionDetail(uid,job.id)).item;expect(item.status).toBe("blocked");expect(item.cancelRequested).toBe(true);
    await runner.runExecutionForUser(uid,now+3600000,{id:dependent.id,gateway:gw});expect((await store.executionDetail(uid,dependent.id)).item.status).toBe("blocked");
    await store.commandAssignment(uid,job.id,{action:"retry",revision:item.revision},now+3600000);
    await runner.runExecutionForUser(uid,now+3600000,{id:job.id,gateway:{...gw,cancel:async()=>({state:"cancelled"})}});expect((await store.executionDetail(uid,job.id)).item.status).toBe("cancelled");
  });
  it("runs one explicitly opted-in daily review via existing scheduler even after days away, pauses/revokes, and chat never auto-approves",async()=>{
    const {setOperatingCyclePreferences,runOperatingCycleForUser,getOperatingCycleStatus}=await import("../operating-cycle-scheduler");
    const {handleExecutionMessage}=await import("../lib/execution-chat");
    await setOperatingCyclePreferences(away,{enabled:true,attentionEnabled:true,timezone:"America/Los_Angeles"});
    const notify=vi.fn<typeof import("../push").sendPushToUser>(async()=>({sent:0,removed:0}));
    await runOperatingCycleForUser(away,now,notify);expect((await store.executionList(away)).total).toBe(0);
    let p=await store.saveExecutionPreferences(away,{paused:false,backgroundEnabled:true,dailyReview:true,revision:0});
    for(let i=0;i<7;i++){
      await runOperatingCycleForUser(away,now+i*86400000+30*60000,notify);
      await runOperatingCycleForUser(away,now+i*86400000+60*60000,notify);
    }
    const list=await store.executionList(away);expect(list.total).toBe(7);expect(list.items.every(i=>i.status==="verified"&&i.approvalType==="standing_local")).toBe(true);
    expect((await getOperatingCycleStatus(away)).lastReview?.execution?.verifiedToday).toBe(1);
    expect((await getOperatingCycleStatus(away)).lastReview?.away).toBe(true);
    expect(notify.mock.calls.every(([,p])=>p.body==="You have a new headquarters check-in."||p.body==="Save your place. Your next practice is coming up.")).toBe(true);
    p=await store.saveExecutionPreferences(away,{...p,paused:true});await runOperatingCycleForUser(away,now+7*86400000+30*60000,notify);expect((await store.executionList(away)).total).toBe(7);
    const proposal=await handleExecutionMessage("prepare my lesson pack",away);expect(proposal?.response).toContain("awaiting approval");await handleExecutionMessage("prepare my lesson pack",away);expect((await store.executionList(away)).total).toBe(8);
    expect((await handleExecutionMessage("execution status",away))?.response).toContain("1 awaiting approval");
    expect((await handleExecutionMessage("execution status"))?.response).toContain("Sign in");
    expect((await database.db.select().from(tasks).where(eq(tasks.userId,away)))).toHaveLength(0);
  },30000);
});
