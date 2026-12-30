import { randomUUID,createHash } from "node:crypto";
import { and,asc,desc,eq,inArray,sql,or,isNull,lte } from "drizzle-orm";
import { db } from "../db";
import { dwExecutionAssignments as jobs,dwExecutionPreferences as prefs,dwExecutionEvents as events,operatingCyclePreferences,users } from "@shared/schema";
import { assignmentSpecSchema,terminalExecution,type AssignmentSpec,type ExecutionItem,type ExecutionPreferences,type ExecutionStatus,type ExecutionSummary,type ExecutionReceipt,type ExecutionFeedback } from "@shared/execution";
import { localDate } from "@shared/life-os";
import { activeSources,isTimezone } from "@shared/operating-cycle";
import { lockLifeSettings } from "./life-timezone";
import { recoveryActive } from "./recovery-cycle";
import { readLifeOs } from "./life-os-store";
import { readCycle } from "./operating-cycle-read";
import { scheduleRequestSchema } from "./operating-cycle-action";
export type ExecutionRow=typeof jobs.$inferSelect;
export type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
export const executionDefaults:ExecutionPreferences={paused:false,backgroundEnabled:false,dailyReview:false,revision:0};
export class ExecutionError extends Error {constructor(public status:number,message:string){super(message);}}
const canonical=(v:unknown):string=>Array.isArray(v)?"["+v.map(canonical).join(",")+"]":v!==null&&typeof v==="object"?"{"+Object.entries(v as Record<string,unknown>).filter(([,x])=>x!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>JSON.stringify(k)+":"+canonical(x)).join(",")+"}":JSON.stringify(v)??"null";
export const specDigest=(spec:AssignmentSpec)=>createHash("sha256").update(canonical(spec)).digest("hex");
const whereJob=(userId:string,id:string)=>and(eq(jobs.userId,userId),eq(jobs.id,id));
export async function lockedJob(tx:Tx,userId:string,id:string){return (await tx.select().from(jobs).where(whereJob(userId,id)).for("update"))[0];}
export async function readExecutionPreferences(userId:string,conn:Tx|typeof db=db):Promise<ExecutionPreferences>{
  const [r]=await conn.select().from(prefs).where(eq(prefs.userId,userId));
  return r?{paused:r.paused,backgroundEnabled:r.backgroundEnabled,dailyReview:r.dailyReview,revision:r.revision}:executionDefaults;
}
export async function saveExecutionPreferences(userId:string,input:ExecutionPreferences){
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);const p=await readExecutionPreferences(userId,tx);
    if(input.revision!==p.revision)throw new ExecutionError(409,"Execution preferences changed. Refresh.");
    const next={paused:input.paused,backgroundEnabled:input.backgroundEnabled,dailyReview:input.backgroundEnabled&&input.dailyReview,revision:p.revision+1};
    await tx.insert(prefs).values({userId,...next}).onConflictDoUpdate({target:prefs.userId,set:{...next,updatedAt:new Date()}});
    if(!next.dailyReview||!next.backgroundEnabled){
      const revoked=await tx.update(jobs).set({status:"cancelled",problem:"Standing daily review authorization was removed.",nextAttemptAt:null,leaseUntil:null,leaseToken:null,revision:sql`${jobs.revision}+1`,updatedAt:new Date()}).where(and(eq(jobs.userId,userId),eq(jobs.approvalType,"standing_local"),inArray(jobs.status,["queued","running","blocked","failed"]))).returning();
      for(const job of revoked)await audit(tx,job,"standing_revoked",Date.now());
    }
    return next;
  });
}
export async function audit(tx:Tx,row:Pick<ExecutionRow,"id"|"userId">,type:string,now:number,detail?:string){
  await tx.insert(events).values({id:randomUUID(),userId:row.userId,assignmentId:row.id,type,at:new Date(now),detail});
}
export function publicJob(r:ExecutionRow):ExecutionItem{
  return {id:r.id,requestId:r.requestId,spec:r.spec,digest:r.digest,status:r.status,revision:r.revision,approvalType:r.approvalType,approvedAt:r.approvedAt?.toISOString()??null,createdAt:r.createdAt.toISOString(),updatedAt:r.updatedAt.toISOString(),nextAttemptAt:r.nextAttemptAt?.toISOString()??null,attempts:r.attempts,problem:r.problem,receipt:r.receipt,feedback:r.feedback,remoteStarted:r.remoteStarted,cancelRequested:r.cancelRequested};
}
export async function executionSources(userId:string){
  const input=await db.transaction(tx=>readCycle(tx,userId),{isolationLevel:"repeatable read",accessMode:"read only"});
  return [...activeSources(input).map(s=>({kind:s.kind,id:s.id,title:s.title})),...input.tasks.map(t=>({kind:"task" as const,id:t.id,title:t.title}))].slice(0,300);
}
async function createInside(tx:Tx,userId:string,requestId:string,raw:AssignmentSpec,now:number,standing=false){
  const parsed=assignmentSpecSchema.safeParse(raw);if(!parsed.success)throw new ExecutionError(400,"Invalid assignment specification.");
  const spec=parsed.data,digest=specDigest(spec);
  const [prior]=await tx.select().from(jobs).where(and(eq(jobs.userId,userId),eq(jobs.requestId,requestId)));
  if(prior){if(prior.digest!==digest)throw new ExecutionError(409,"This request was already used for a different assignment.");return prior;}
  const all=await tx.select({id:jobs.id,status:jobs.status}).from(jobs).where(eq(jobs.userId,userId));
  if(all.filter(r=>!terminalExecution(r.status)).length>=40)throw new ExecutionError(409,"Review the current assignments before adding more.");
  if(spec.dependsOn.some(id=>!all.some(a=>a.id===id)))throw new ExecutionError(404,"A dependency does not belong to this account.");
  if(spec.source||spec.schedule){
    const input=await readCycle(tx,userId,now),s=spec.source??spec.schedule!;
    const owned=s.kind==="task"?input.tasks.some(t=>t.id===s.id):activeSources(input).some(x=>x.kind===s.kind&&x.id===s.id);
    if(!owned)throw new ExecutionError(404,"Saved source not found.");
    if(spec.schedule&&!scheduleRequestSchema.safeParse(spec.schedule).success)throw new ExecutionError(400,"Invalid exact schedule.");
  }
  // Standing consent is strictly limited to one local read-only portfolio
  // review per local day, enabled through owner preferences, never external.
  if(standing&&(spec.provider!=="dw_local"||spec.operation!=="portfolio_review"||spec.dependsOn.length))throw new ExecutionError(400,"Standing approval does not authorize this operation.");
  const [job]=await tx.insert(jobs).values({id:randomUUID(),userId,requestId,spec,digest,status:standing?"queued":"awaiting_approval",approvedDigest:standing?digest:null,approvalType:standing?"standing_local":null,approvedAt:standing?new Date(now):null,nextAttemptAt:standing?new Date(now):null,createdAt:new Date(now),updatedAt:new Date(now)}).returning();
  await audit(tx,job,"created",now,standing?"Daily local review authorized by standing preference.":"Awaiting exact owner approval.");
  return job;
}
export async function createAssignment(userId:string,requestId:string,spec:AssignmentSpec,now=Date.now()){
  return db.transaction(async tx=>{await lockLifeSettings(tx,userId);return publicJob(await createInside(tx,userId,requestId,spec,now));});
}
export async function prepareDailyReview(userId:string,timezone:string,now:number,recoveryToken?:string){
  if(!isTimezone(timezone))return;
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);const p=await readExecutionPreferences(userId,tx);
    const [cycle]=await tx.select({enabled:operatingCyclePreferences.enabled}).from(operatingCyclePreferences).where(eq(operatingCyclePreferences.userId,userId));
    if(p.paused||!p.backgroundEnabled||!p.dailyReview||!cycle?.enabled||recoveryToken&&!await recoveryActive(userId,recoveryToken,tx))return;
    const date=localDate(now,timezone);
    const spec:AssignmentSpec={provider:"dw_local",operation:"portfolio_review",title:"Daily portfolio review — "+date,brief:"Review the saved agenda, open responsibilities, active projects, lesson and assignment receipts. Identify what is verified, what is pending, and one realistic next step. Do not infer personal completion.",priority:"normal",dependsOn:[]};
    try{return publicJob(await createInside(tx,userId,"daily:"+date,spec,now,true));}
    catch(e){if(e instanceof ExecutionError&&e.status===409)return;throw e;}
  });
}
export type JobCommand=
 | {action:"approve";revision:number;digest:string;shareExternal:boolean}
 | {action:"decline"|"cancel"|"retry";revision:number}
 | {action:"feedback";revision:number;decision:ExecutionFeedback["decision"];note:string};
const EXTERNAL_APPROVAL_MS=7*86400000;
export function approvalValid(r:ExecutionRow,now:number){
  return r.approvedDigest===r.digest&&!!r.approvedAt&&!!r.approvalType&&(r.spec.provider==="dw_local"||r.remoteStarted||now-r.approvedAt.getTime()<=EXTERNAL_APPROVAL_MS);
}
export async function commandAssignment(userId:string,id:string,cmd:JobCommand,now=Date.now()){
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);const r=await lockedJob(tx,userId,id);
    if(!r)throw new ExecutionError(404,"Assignment not found.");
    if(r.revision!==cmd.revision)throw new ExecutionError(409,"Assignment changed. Refresh before acting.");
    let patch:Partial<typeof jobs.$inferInsert>;let detail:string|undefined;
    if(cmd.action==="approve"){
      if(r.status!=="awaiting_approval"||cmd.digest!==r.digest||specDigest(r.spec)!==r.digest)throw new ExecutionError(409,"Approve the exact current specification.");
      if(r.spec.provider!=="dw_local"&&!cmd.shareExternal)throw new ExecutionError(400,"Explicit consent to send only this brief to the selected worker is required.");
      patch={status:"queued",approvedDigest:r.digest,approvalType:"explicit",approvedAt:new Date(now),nextAttemptAt:new Date(now),attempts:0,problem:null};detail="Exact specification approved.";
    }else if(cmd.action==="decline"){
      if(r.status!=="awaiting_approval")throw new ExecutionError(409,"Only a pending proposal can be declined.");
      patch={status:"declined",nextAttemptAt:null};detail="Owner declined before execution.";
    }else if(cmd.action==="cancel"){
      if(terminalExecution(r.status)&&r.status!=="failed")throw new ExecutionError(409,"Assignment is already final.");
      patch=r.remoteStarted?{status:"cancel_requested",cancelRequested:true,nextAttemptAt:new Date(now),attempts:0,problem:"Awaiting verified worker cancellation."}:
        {status:"cancelled",cancelRequested:true,nextAttemptAt:null,leaseToken:null,leaseUntil:null,problem:null};
      detail=r.remoteStarted?"Cancellation requested; not yet confirmed.":"Cancelled before external dispatch.";
    }else if(cmd.action==="retry"){
      if(r.status!=="blocked"&&r.status!=="failed")throw new ExecutionError(409,"Only blocked or failed work can be retried.");
      if(r.cancelRequested)patch={status:"cancel_requested",nextAttemptAt:new Date(now),attempts:0,problem:"Rechecking cancellation."};
      else if(!approvalValid(r,now))patch={status:"awaiting_approval",approvedAt:null,approvedDigest:null,approvalType:null,nextAttemptAt:null,problem:"Approval expired or no longer matches."};
      else patch={status:"queued",nextAttemptAt:new Date(now),attempts:0,problem:null};
      detail="Owner requested reconciliation/retry using the same assignment identity.";
    }else if(cmd.action==="feedback"){
      if(r.status!=="verified"||!r.receipt)throw new ExecutionError(409,"Review a verified deliverable first.");
      patch={feedback:{decision:cmd.decision,note:cmd.note,recordedAt:new Date(now).toISOString()}};detail=cmd.decision==="accepted"?"Owner accepted the deliverable.":"Owner requested improvement; no new work started automatically.";
    }else throw new ExecutionError(400,"Unknown command.");
    const [out]=await tx.update(jobs).set({...patch,revision:r.revision+1,updatedAt:new Date(now)}).where(whereJob(userId,id)).returning();
    await audit(tx,out,cmd.action,now,detail);return publicJob(out);
  });
}
export async function executionSummary(userId:string,now:number,timezone:string,conn:Tx|typeof db=db):Promise<ExecutionSummary>{
  const rows=await conn.select({status:jobs.status,verifiedAt:sql<string|null>`${jobs.receipt}->>'verifiedAt'`,feedback:sql<string|null>`${jobs.feedback}->>'decision'`}).from(jobs).where(eq(jobs.userId,userId));const today=localDate(now,timezone);
  return {queued:rows.filter(r=>r.status==="queued").length,running:rows.filter(r=>["running","waiting_external"].includes(r.status)).length,
    awaitingApproval:rows.filter(r=>r.status==="awaiting_approval").length,blocked:rows.filter(r=>r.status==="blocked"||r.status==="failed").length,
    verifiedToday:rows.filter(r=>r.status==="verified"&&r.verifiedAt&&localDate(Date.parse(r.verifiedAt),timezone)===today).length,
    needsReview:rows.filter(r=>r.status==="verified"&&!r.feedback).length,needsRevision:rows.filter(r=>r.feedback==="needs_revision").length,cancelPending:rows.filter(r=>r.status==="cancel_requested").length};
}
export async function executionList(userId:string,offset=0,limit=40){
  const [items,p,total]=await Promise.all([db.select().from(jobs).where(eq(jobs.userId,userId)).orderBy(desc(jobs.createdAt),desc(jobs.id)).offset(offset).limit(limit),readExecutionPreferences(userId),db.select({count:sql<number>`count(*)::int`}).from(jobs).where(eq(jobs.userId,userId))]);
  return {items:items.map(publicJob),preferences:p,total:total[0]?.count??0};
}
export async function executionDetail(userId:string,id:string){
  const [r]=await db.select().from(jobs).where(whereJob(userId,id));if(!r)throw new ExecutionError(404,"Assignment not found.");
  const history=await db.select({type:events.type,at:events.at,detail:events.detail}).from(events).where(and(eq(events.userId,userId),eq(events.assignmentId,id))).orderBy(asc(events.at),asc(events.id));
  return {item:publicJob(r),history:history.map(e=>({...e,at:e.at.toISOString()}))};
}
export async function executionExport(userId:string){
  const [items,history,p]=await Promise.all([db.select().from(jobs).where(eq(jobs.userId,userId)).orderBy(asc(jobs.createdAt)),db.select({assignmentId:events.assignmentId,type:events.type,at:events.at,detail:events.detail}).from(events).where(eq(events.userId,userId)).orderBy(asc(events.at)),readExecutionPreferences(userId)]);
  return {preferences:p,assignments:items.map(publicJob),history};
}
export async function executionTimezone(userId:string,conn:Tx|typeof db=db,fallback="UTC"){
  const [r]=await conn.select({timezone:operatingCyclePreferences.timezone}).from(operatingCyclePreferences).where(eq(operatingCyclePreferences.userId,userId));
  if(r?.timezone&&isTimezone(r.timezone))return r.timezone;
  return (await readLifeOs(userId,conn))?.bundle.timezone??fallback;
}
export const leaseDuration=90000;
const eligible:ExecutionStatus[]=["queued","running","waiting_external","cancel_requested"];
export async function reserveExecution(userId:string,now:number,background:boolean,id?:string,recoveryToken?:string){
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);
    const p=await readExecutionPreferences(userId,tx);
    const [cycle]=await tx.select({enabled:operatingCyclePreferences.enabled}).from(operatingCyclePreferences).where(eq(operatingCyclePreferences.userId,userId));
    if(background&&(!p.backgroundEnabled||!cycle?.enabled||recoveryToken&&!await recoveryActive(userId,recoveryToken,tx)))return null;
    const candidates=await tx.select().from(jobs).where(and(eq(jobs.userId,userId),inArray(jobs.status,eligible),id?eq(jobs.id,id):undefined,
      or(isNull(jobs.nextAttemptAt),lte(jobs.nextAttemptAt,new Date(now))),or(isNull(jobs.leaseUntil),lte(jobs.leaseUntil,new Date(now)))))
      .orderBy(sql`CASE WHEN ${jobs.cancelRequested} THEN 0 WHEN ${jobs.spec}->>'priority'='high' THEN 1 WHEN ${jobs.spec}->>'priority'='normal' THEN 2 ELSE 3 END`,sql`coalesce(${jobs.spec}->>'dueAt','9999')`,asc(jobs.createdAt)).limit(40).for("update");
    for(const r of candidates){
      if(p.paused&&!r.cancelRequested)continue;
      if(r.approvalType==="standing_local"&&(!p.dailyReview||!p.backgroundEnabled)){await tx.update(jobs).set({status:"cancelled",problem:"Standing daily review authorization was removed.",leaseToken:null,leaseUntil:null,nextAttemptAt:null,revision:r.revision+1,updatedAt:new Date(now)}).where(whereJob(userId,r.id));await audit(tx,r,"standing_revoked",now);continue;}
      if(!r.cancelRequested&&!approvalValid(r,now)){await tx.update(jobs).set({status:"awaiting_approval",approvedDigest:null,approvalType:null,approvedAt:null,nextAttemptAt:null,leaseToken:null,leaseUntil:null,problem:"Approval expired or no longer matches.",revision:r.revision+1,updatedAt:new Date(now)}).where(whereJob(userId,r.id));await audit(tx,r,"approval_expired",now);continue;}
      if(!r.cancelRequested&&r.spec.dependsOn.length){
        const deps=await tx.select({id:jobs.id,status:jobs.status}).from(jobs).where(and(eq(jobs.userId,userId),inArray(jobs.id,r.spec.dependsOn)));
        if(deps.length!==r.spec.dependsOn.length||deps.some(d=>["blocked","failed","declined","cancelled","cancel_requested"].includes(d.status))){
          await tx.update(jobs).set({status:"blocked",problem:"An upstream assignment needs resolution.",nextAttemptAt:null,leaseToken:null,leaseUntil:null,revision:r.revision+1,updatedAt:new Date(now)}).where(whereJob(userId,r.id));await audit(tx,r,"dependency_blocked",now);continue;
        }
        if(deps.some(d=>d.status!=="verified")){await tx.update(jobs).set({nextAttemptAt:new Date(now+15*60000),problem:"Waiting for upstream verified deliverables.",updatedAt:new Date(now)}).where(whereJob(userId,r.id));continue;}
      }
      const [claimed]=await tx.update(jobs).set({status:r.cancelRequested?"cancel_requested":"running",leaseToken:randomUUID(),leaseUntil:new Date(now+leaseDuration),revision:r.revision+1,updatedAt:new Date(now)}).where(whereJob(userId,r.id)).returning();
      await audit(tx,claimed,r.leaseToken?"lease_recovered":"claimed",now);
      return claimed;
    }
    return null;
  });
}
export async function releaseExecution(tx:Tx,row:ExecutionRow,patch:Partial<typeof jobs.$inferInsert>,now:number,event:string,detail?:string){
  const [out]=await tx.update(jobs).set({...patch,leaseToken:null,leaseUntil:null,revision:row.revision+1,updatedAt:new Date(now)}).where(whereJob(row.userId,row.id)).returning();await audit(tx,out,event,now,detail);return out;
}
export async function canProceed(tx:Tx,row:ExecutionRow,claim:ExecutionRow,background:boolean,recoveryToken?:string){
  if(row.leaseToken!==claim.leaseToken||!row.leaseToken||recoveryToken&&!await recoveryActive(row.userId,recoveryToken,tx))return false;
  const p=await readExecutionPreferences(row.userId,tx);
  if(row.cancelRequested)return true;
  if(p.paused)return false;
  if(row.approvalType==="standing_local"&&(!p.dailyReview||!p.backgroundEnabled))return false;
  if(background){const [c]=await tx.select({enabled:operatingCyclePreferences.enabled}).from(operatingCyclePreferences).where(eq(operatingCyclePreferences.userId,row.userId));if(!p.backgroundEnabled||!c?.enabled)return false;}
  return true;
}
