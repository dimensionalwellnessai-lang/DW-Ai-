/** Exact source selection and recovery on disposable local PostgreSQL.
 * Live provider endpoints are mocked; no real credentials or paid calls. */
import { afterAll,afterEach,beforeAll,describe,expect,it,vi } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { randomUUID } from "node:crypto";
import { eq,and } from "drizzle-orm";
import { users,goals,tasks,dwKnowledgeSources,dwKnowledgeCredentials,dwKnowledgeVersions,dwKnowledgeLinks,dwWorkerChecks,operatingCyclePreferences } from "@shared/schema";
import type { KnowledgeSource } from "@shared/knowledge";
import type { ExecutionGateway } from "../lib/execution-gateway";
const url=process.env.DWAI_CYCLE_TEST_DB_URL;
const uid=randomUUID(),other=randomUUID(),away=randomUUID(),gid=randomUUID(),foreign=randomUUID(),tid=randomUUID();
const now=Date.parse("2027-01-04T16:00:00Z");
let database:typeof import("../db"),store:typeof import("../lib/knowledge-store"),search:typeof import("../lib/knowledge-search"),health:typeof import("../lib/knowledge-health"),server:Server,origin:string;
const realFetch=fetch;
const manual=(title:string,content:string)=>({selector:{provider:"manual" as const,key:randomUUID()},title,content,background:false,consent:true as const});
const selected=(number:number,background=true)=>({selector:{provider:"github" as const,owner:"org",repo:"repo",kind:"issue" as const,number},title:"Engineering plan "+number,background,consent:true as const});
const issue=(number:number,body:string)=>Response.json({number,title:"Engineering plan "+number,body,state:"open",updated_at:"2027-01-04T16:00:00Z"});
function enable(){vi.stubEnv("DW_KNOWLEDGE_ENABLED","true");vi.stubEnv("DW_KNOWLEDGE_ZERO_COST","true");vi.stubEnv("DW_KNOWLEDGE_KEY","cd".repeat(32));}
function http(path:string,method="GET",body?:unknown,user=uid){return realFetch(origin+"/api/knowledge"+path,{method,headers:{"content-type":"application/json",...(user?{"x-test-user":user}:{})},...(body?{body:JSON.stringify(body)}:{})});}
describe.skipIf(!url)("DW central knowledge, synchronization and health: real DB/HTTP",()=>{
 beforeAll(async()=>{
  const u=new URL(url!);if(!["127.0.0.1","localhost"].includes(u.hostname)||u.username!=="dwai_test")throw Error("Disposable test DB required.");process.env.DATABASE_URL=url!;
  database=await import("../db");store=await import("../lib/knowledge-store");search=await import("../lib/knowledge-search");health=await import("../lib/knowledge-health");
  const {registerOperatingCycleRoutes}=await import("../routes/operating-cycle");
  const app=express();app.use(express.json());app.use((req,_,next)=>{req.session={userId:req.header("x-test-user")} as typeof req.session;next();});registerOperatingCycleRoutes(app);
  await database.db.insert(users).values([uid,other,away].map(id=>({id,email:id+"@example.test",lastActiveAt:new Date(now-4*86400000)})));
  await database.db.insert(goals).values([{id:gid,userId:uid,title:"Research portfolio"},{id:foreign,userId:other,title:"Private foreign goal"}]);
  await database.db.insert(tasks).values({id:tid,userId:uid,title:"Research chapter",description:"Existing plan not duplicated",status:"pending"});
  await new Promise<void>(resolve=>{server=app.listen(0,"127.0.0.1",resolve);});const addr=server.address();if(!addr||typeof addr==="string")throw Error("Test listener");origin="http://127.0.0.1:"+addr.port;
 },30000);
 afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
 afterAll(async()=>{
   if(server)await new Promise<void>(resolve=>server.close(()=>resolve()));
   if(database){await database.db.delete(tasks).where(eq(tasks.userId,uid));for(const id of [uid,other])await database.db.delete(goals).where(eq(goals.userId,id));for(const id of [uid,other,away])await database.db.delete(users).where(eq(users.id,id));await database.pool.end();}
 },30000);
 it("searches authoritative existing records and owner-selected snapshots; deduplicates, preserves history and explicit links, isolates owners",async()=>{
   expect((await http("","GET",undefined,"")).status).toBe(401);
   const d=manual("Research portfolio","Private research context first version");
   const r:KnowledgeSource=await (await http("/sources","POST",d)).json();expect(r.status).toBe("verified");
   expect((await (await http("/sources","POST",d)).json()).id).toBe(r.id);
   expect((await http("/sources","POST",{...d,content:"Changed"})).status).toBe(409);
   expect((await http("/sources/"+r.id,"GET",undefined,other)).status).toBe(404);
   expect((await http("/sources/"+r.id+"/links","POST",{target:{kind:"goal",id:foreign},label:"Supports"})).status).toBe(404);
   expect((await http("/sources/"+r.id+"/links","POST",{target:{kind:"goal",id:gid},label:"Supports"})).status).toBe(200);
   expect((await http("/sources/"+r.id,"PUT",{revision:r.revision+1,title:r.title,background:false,content:"bad"})).status).toBe(409);
   const edited=await store.updateKnowledgeSource(uid,r.id,{revision:r.revision,title:r.title,background:false,content:"Private research context second version"},now);
   const detail=await store.knowledgeDetail(uid,r.id);expect(detail.versions).toHaveLength(2);expect(detail.links).toHaveLength(1);expect(detail.text).toContain("second version");
   const found=await search.searchKnowledge(uid,"Research");expect(found.hits.some(h=>h.kind==="task")).toBe(true);expect(found.hits.some(h=>h.sourceId===r.id)).toBe(true);expect((await search.searchKnowledge(other,"Research")).hits).toHaveLength(0);
   expect((await database.db.select().from(tasks).where(eq(tasks.id,tid)))[0].status).toBe("pending");
   const exportData=await store.knowledgeExport(uid);expect(JSON.stringify(exportData)).toContain("first version");
   const same=await store.saveKnowledgeSource(uid,manual(r.title,"Different research context"),now);expect((await search.searchKnowledge(uid,"Research")).hits.some(h=>h.sourceId===same.id&&h.conflict)).toBe(true);
   expect(await store.removeKnowledgeSource(uid,r.id,edited.revision)).toEqual({deleted:true});
   expect(await database.db.select().from(dwKnowledgeVersions).where(eq(dwKnowledgeVersions.sourceId,r.id))).toHaveLength(0);
   expect(await database.db.select().from(dwKnowledgeLinks).where(eq(dwKnowledgeLinks.sourceId,r.id))).toHaveLength(0);
 });
 it("fails closed unconfigured, then syncs exact selected external source with digest change detection, stale exclusion and revoke race",async()=>{
   vi.stubEnv("DW_KNOWLEDGE_ENABLED","false");
   const source=await store.saveKnowledgeSource(uid,selected(11),now),fn=vi.fn<typeof fetch>();
   expect((await store.syncKnowledgeSource(uid,source.id,now,false,fn)).state).toBe("not_eligible");expect(fn).not.toHaveBeenCalled();
   enable();await store.installKnowledgeCredential(uid,"github","synthetic-token",null,now);
   const send=vi.fn<typeof fetch>().mockImplementation(async(u,init)=>{expect(String(u)).toBe("https://api.github.com/repos/org/repo/issues/11");expect(init?.method).toBe("GET");return issue(11,"Current delivery evidence");});
   expect((await store.syncKnowledgeSource(uid,source.id,now+60000,false,send)).state).toBe("changed");
   expect((await store.syncKnowledgeSource(uid,source.id,now+120000,false,send)).state).toBe("unchanged");
   let d=await store.knowledgeDetail(uid,source.id);expect(d.versions).toHaveLength(1);expect(d.text).toContain("Current delivery evidence");
   const newer=vi.fn<typeof fetch>().mockResolvedValue(issue(11,"Updated delivery evidence"));
   expect((await store.syncKnowledgeSource(uid,source.id,now+180000,false,newer)).state).toBe("changed");
   d=await store.knowledgeDetail(uid,source.id);expect(d.versions).toHaveLength(2);
   const old=await search.searchKnowledge(uid,"Updated delivery evidence",now+180000);expect(old.hits.some(h=>h.sourceId===source.id&&h.freshness==="verified")).toBe(true);
   const failed=vi.fn<typeof fetch>().mockResolvedValue(new Response("",{status:403}));
   expect((await store.syncKnowledgeSource(uid,source.id,now+240000,false,failed)).state).toBe("failed");expect((await search.searchKnowledge(uid,"Updated delivery evidence",now+240000)).hits.some(h=>h.sourceId===source.id)).toBe(false);
   expect((await search.searchKnowledge(uid,"Updated delivery evidence",now+240000,true)).hits.some(h=>h.sourceId===source.id&&h.freshness==="stale")).toBe(true);
   expect(JSON.stringify(await store.knowledgeExport(uid))).not.toContain("synthetic-token");expect(JSON.stringify(await store.knowledgeList(uid))).not.toContain("synthetic-token");
   let resolve!: (r:Response)=>void;let started!:()=>void;const entered=new Promise<void>(r=>{started=r;});
   const pending=store.syncKnowledgeSource(uid,source.id,now+300000,false,vi.fn<typeof fetch>(async()=>{started();return new Promise<Response>(r=>{resolve=r;});}));await entered;
   const generation=await store.connectionGeneration(uid,"github");
   await store.disconnectKnowledgeCredential(uid,"github",now+310000);
   resolve(issue(11,"Revoked data must not be saved"));expect((await pending).state).toBe("superseded");
   const disconnected=await store.knowledgeDetail(uid,source.id);expect(disconnected.source.status).toBe("disconnected");expect(disconnected.text).not.toContain("Revoked data");
   await expect(store.installKnowledgeCredential(uid,"github","synthetic-token",generation,now+320000)).rejects.toThrow("changed");
   expect((await database.db.select().from(dwKnowledgeCredentials).where(and(eq(dwKnowledgeCredentials.userId,uid),eq(dwKnowledgeCredentials.provider,"github"))))[0].sealed).toBeNull();
 });
 it("uses same HQ scheduler for selected-source updates for seven days away; keeps assignments and personal records intact",async()=>{
   enable();const {setOperatingCyclePreferences,runOperatingCycleForUser,getOperatingCycleStatus}=await import("../operating-cycle-scheduler");
   const execution=await import("../lib/execution-store"),runner=await import("../lib/execution-runner");
   await store.installKnowledgeCredential(away,"github","test-credential",null,now);
   const s=await store.saveKnowledgeSource(away,selected(12),now);await store.saveKnowledgeSource(away,selected(13,false),now);
   await setOperatingCyclePreferences(away,{enabled:true,attentionEnabled:true,timezone:"UTC"});
   await execution.saveExecutionPreferences(away,{paused:false,backgroundEnabled:true,dailyReview:true,revision:0});
   let changes=0;const fn=vi.fn<typeof fetch>(async(u,init)=>{expect(String(u)).toBe("https://api.github.com/repos/org/repo/issues/12");expect(init?.method).toBe("GET");return issue(12,"Source update "+(++changes));});
   vi.stubGlobal("fetch",fn);
   const notify=vi.fn<typeof import("../push").sendPushToUser>(async()=>({sent:0,removed:0}));
   for(let i=0;i<7;i++){
     await runOperatingCycleForUser(away,now+i*86400000,notify);
     await runOperatingCycleForUser(away,now+i*86400000+30*60000,notify);
   }
   expect(fn).toHaveBeenCalledTimes(7);expect((await store.knowledgeDetail(away,s.id,now+6*86400000)).versions).toHaveLength(7);
   expect((await getOperatingCycleStatus(away)).lastReview?.knowledge?.verified).toBe(1);
   expect((await execution.executionList(away)).total).toBe(7);
   expect((await execution.executionList(away)).items.every(x=>x.status==="verified")).toBe(true);
   expect((await database.db.select().from(tasks).where(eq(tasks.userId,away)))).toHaveLength(0);
   const t=now+6*86400000+30*60000,job=await execution.createAssignment(away,randomUUID(),{provider:"dw_local",operation:"knowledge_brief",title:"Knowledge brief",brief:"Private query",knowledgeQuery:"Source update",priority:"normal",dependsOn:[]},t);
   await execution.commandAssignment(away,job.id,{action:"approve",revision:job.revision,digest:job.digest,shareExternal:false},t);
   await runner.runExecutionForUser(away,t,{id:job.id});
   const result=(await execution.executionDetail(away,job.id)).item;expect(result.status,result.problem??"").toBe("verified");expect(result.receipt?.text).toContain("Source update 7");
   const h=await health.readKnowledgeHealth(away,t);expect(h.knowledge.verified).toBe(1);expect(h.headquarters.enabled).toBe(true);
   const {handleExecutionMessage}=await import("../lib/execution-chat");
   const clock=vi.spyOn(Date,"now").mockReturnValue(t);
   try{expect((await handleExecutionMessage("find in my life: Source update",away))?.response).toContain("Source update 7");
   expect((await handleExecutionMessage("find in my life: Source update",other))?.response).not.toContain("Source update 7");}finally{clock.mockRestore();}
 });
 it("verifies external worker handshake only with no payload dispatch; exposes blocked/unconfigured health receipts privately",async()=>{
   const fake:ExecutionGateway={available:()=>true,connection:vi.fn(async()=>({state:"ready",operations:["research"]})),dispatch:vi.fn(),poll:vi.fn(),cancel:vi.fn(),artifact:vi.fn()};
   const checked=await health.verifyWorker(uid,"perplexity","research",now,fake);expect(checked.state).toBe("verified");expect(fake.connection).toHaveBeenCalledTimes(1);expect(fake.dispatch).not.toHaveBeenCalled();
   const no=await health.verifyWorker(uid,"gemini","analysis",now,{...fake,available:()=>false});expect(no.state).toBe("unconfigured");
   await expect(health.verifyWorker(uid,"perplexity","research",now+1,fake)).rejects.toThrow("minute");
   const owner=await health.readKnowledgeHealth(uid,now);expect(owner.workerChecks).toHaveLength(2);expect((await health.readKnowledgeHealth(other,now)).workerChecks).toHaveLength(0);
   expect(JSON.stringify(owner)).not.toContain("synthetic-token");
 });
});
