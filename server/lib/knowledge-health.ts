import { serverCalendarInfo } from "./life-calendar-sync";
import { randomUUID } from "node:crypto";
import { and,eq,lte,sql,desc } from "drizzle-orm";
import { db } from "../db";
import { dwWorkerChecks as checks,dwExecutionAssignments as jobs,notifications,operatingCyclePreferences } from "@shared/schema";
import { registry,type ExecutionProvider,type ExecutionOperation,type AssignmentSpec } from "@shared/execution";
import type { WorkerCheck } from "@shared/knowledge";
import { makeExecutionGateway,type ExecutionGateway } from "./execution-gateway";
import { executionSummary,executionTimezone,specDigest,readExecutionPreferences } from "./execution-store";
import { knowledgeSummary,knowledgeConnections,type KnowledgeTx,KnowledgeError } from "./knowledge-store";
import { readLifeOs } from "./life-os-store";
import { lockLifeSettings } from "./life-timezone";
export async function verifyWorker(userId:string,provider:ExecutionProvider,operation:ExecutionOperation,now=Date.now(),gateway:ExecutionGateway=makeExecutionGateway()){
  if(provider==="dw_local"||!registry[provider]?.includes(operation))throw new KnowledgeError(400,"Choose a supported external worker operation.");
  const predicate=and(eq(checks.userId,userId),eq(checks.provider,provider),eq(checks.operation,operation));
  const checkedAt=new Date(now).toISOString(),base={provider,operation,checkedAt};
  const claim={...base,state:"unverified" as const,limitation:"Connection check in progress. No payload or execution."};
  const reserved=await db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);
    const [prior]=await tx.select().from(checks).where(predicate).for("update");
    if(prior&&now-prior.updatedAt.getTime()<60000)return null;
    await tx.insert(checks).values({userId,provider,operation,check:claim,updatedAt:new Date(now)}).onConflictDoUpdate({target:[checks.userId,checks.provider,checks.operation],set:{check:claim,updatedAt:new Date(now)}});return claim;
  });
  if(!reserved)throw new KnowledgeError(429,"A connection check was just attempted. Wait one minute.");
  let result:WorkerCheck;
  if(!gateway.available(provider))result={...base,state:"unconfigured",limitation:"No authorized zero-credit gateway configured. No network request sent."};
  else try{
    const spec:AssignmentSpec={provider,operation,title:"Connection verification only",brief:"No payload, no dispatch, no external writes or credits.",priority:"normal",dependsOn:[]};
    const answer=await gateway.connection({id:randomUUID(),ownerId:userId,digest:specDigest(spec),spec});
    result=answer.state==="ready"&&answer.operations?.includes(operation)?{...base,state:"verified",limitation:"Signed owner-scoped zero-credit connection handshake verified; no assignment dispatched and no vendor output verified."}:{...base,state:"not_connected",limitation:"Worker did not attest the requested owner-scoped operation."};
  }catch{result={...base,state:"unverified",limitation:"Worker connection evidence could not be authenticated. No assignment dispatched."};}
  await db.transaction(async tx=>{await lockLifeSettings(tx,userId);const [r]=await tx.select().from(checks).where(predicate).for("update");if(r?.check.checkedAt===checkedAt)await tx.update(checks).set({check:result}).where(predicate);});
  return result;
}
export async function readKnowledgeHealth(userId:string,now=Date.now()){
  const timezone=await executionTimezone(userId);
  const [knowledge,execution,pref,connections,personal,rows,expired,[cycle],notices]=await Promise.all([
    knowledgeSummary(userId,now,timezone),executionSummary(userId,now,timezone),readExecutionPreferences(userId),knowledgeConnections(userId),readLifeOs(userId),
    db.select({check:checks.check}).from(checks).where(eq(checks.userId,userId)),
    db.select({count:sql<number>`count(*)::int`}).from(jobs).where(and(eq(jobs.userId,userId),lte(jobs.leaseUntil,new Date(now)))),
    db.select().from(operatingCyclePreferences).where(eq(operatingCyclePreferences.userId,userId)),
    db.select({metadata:notifications.metadata,createdAt:notifications.createdAt}).from(notifications).where(and(eq(notifications.userId,userId),eq(notifications.type,"operating_cycle"))).orderBy(desc(notifications.createdAt)).limit(10)
  ]);
  const gateway=makeExecutionGateway();
  const calendar=serverCalendarInfo(personal,now),last=cycle?.lastReviewedAt?.toISOString()??null;
  return {checkedAt:new Date(now).toISOString(),knowledge,execution,connections,workerChecks:rows.map(({check})=>({...check,stale:now-Date.parse(check.checkedAt)>24*3600000||!gateway.available(check.provider as ExecutionProvider)})),gatewayProviders:Object.keys(registry).filter(p=>p!=="dw_local"&&gateway.available(p as ExecutionProvider)),expiredExecutionLeases:expired[0]?.count??0,headquarters:{enabled:!!cycle?.enabled,lastReviewAt:last,reviewStale:!!cycle?.enabled&&(!last||now-Date.parse(last)>30*60000),lastError:cycle?.lastError??null},executionBackground:pref.backgroundEnabled,executionPaused:pref.paused,calendar:calendar?{capturedAt:calendar.capturedAt,stale:calendar.stale,live:calendar.live,eventCount:calendar.eventCount}:null,notificationReceipts:notices.filter(n=>!!n.createdAt).map(n=>({at:n.createdAt!.toISOString(),pushState:(n.metadata as {pushState?:string}|null)?.pushState??"unknown"})),limitations:"Owner-scoped saved operational evidence only. A running server is required for background updates. Provider acceptance is not device delivery; worker handshake is not task execution. No deployment, spend or automatic software changes."};
}
