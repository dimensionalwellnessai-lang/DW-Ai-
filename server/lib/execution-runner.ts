import { db } from "../db";
import { lockLifeSettings } from "./life-timezone";
import { dwExecutionAssignments as jobs } from "@shared/schema";
import { and,eq } from "drizzle-orm";
import { audit,canProceed,lockedJob,reserveExecution,releaseExecution,prepareDailyReview,readExecutionPreferences,approvalValid,type ExecutionRow } from "./execution-store";
import { executeLocal,LocalExecutionBlocked,makeReceipt } from "./execution-local";
import { makeExecutionGateway,sha256,type ExecutionGateway,type GatewayState,type ExternalJob } from "./execution-gateway";
import { refreshLifeCalendar } from "./life-calendar-sync";
const MIN=60000;
type Claim=ExecutionRow&{recoveryToken?:string};
const exact=(r:ExecutionRow,c:ExecutionRow)=>r.leaseToken===c.leaseToken&&!!r.leaseToken;
async function change(claim:Claim,now:number,background:boolean,apply:(tx:Parameters<Parameters<typeof db.transaction>[0]>[0],r:ExecutionRow)=>Promise<unknown>){
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,claim.userId);const r=await lockedJob(tx,claim.userId,claim.id);if(!r||!exact(r,claim))return false;
    // Never let an in-flight result silently overwrite a later cancel.
    if(!await canProceed(tx,r,claim,background,claim.recoveryToken)){
      await releaseExecution(tx,r,{status:r.cancelRequested?"cancel_requested":"queued",nextAttemptAt:new Date(now+MIN),problem:"Execution paused or background permission disabled."},now,"paused");return false;
    }
    return apply(tx,r);
  });
}
async function block(claim:Claim,now:number,background:boolean,message:string){
  return change(claim,now,background,async(tx,r)=>releaseExecution(tx,r,{status:"blocked",problem:message,nextAttemptAt:null},now,"blocked",message));
}
async function transient(claim:Claim,now:number,background:boolean){
  return change(claim,now,background,async(tx,r)=>{
    const attempts=r.attempts+1;
    return releaseExecution(tx,r,{status:attempts>=3?"blocked":r.cancelRequested?"cancel_requested":"queued",
      attempts,problem:attempts>=3?"Could not verify execution after bounded retries. Review before retrying.":"Execution interrupted; retrying the same identity.",nextAttemptAt:attempts>=3?null:new Date(now+Math.min(60,2**attempts)*MIN)},now,"retryable_failure");
  });
}
async function preflight(claim:Claim,now:number,background:boolean,dispatch=false){
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,claim.userId);const r=await lockedJob(tx,claim.userId,claim.id);
    if(!r||!exact(r,claim))return null;
    if(!await canProceed(tx,r,claim,background,claim.recoveryToken)){await releaseExecution(tx,r,{status:r.cancelRequested?"cancel_requested":"queued",nextAttemptAt:new Date(now+MIN),problem:"Execution paused."},now,"paused");return null;}
    if(dispatch){
      if(r.cancelRequested)return r;
      if(!r.approvedAt||now-r.approvedAt.getTime()>7*86400000||!approvalValid(r,now)){
        await releaseExecution(tx,r,{status:"blocked",problem:"Approval is no longer current. Reconcile the worker before any new dispatch.",nextAttemptAt:null},now,"approval_expired");return null;
      }
      // Persist dispatch intent before network I/O. After a crash, the
      // next worker polls this stable identity before any redispatch.
      if(!r.remoteStarted){await tx.update(jobs).set({remoteStarted:true,updatedAt:new Date(now)}).where(and(eq(jobs.id,r.id),eq(jobs.userId,r.userId)));await audit(tx,r,"dispatch_intent",now);}
      return {...r,remoteStarted:true};
    }
    return r;
  });
}
async function remoteResult(claim:Claim,now:number,background:boolean,gateway:ExecutionGateway,external:ExternalJob,status:GatewayState,cancelMode:boolean){
  if(status.state==="complete"&&!cancelMode){
    // Separately fetch the actual artifact; a provider's "complete" status
    // alone is not completion. Validate both the declared and actual bytes.
    if(!status.receiptId||!status.artifactSha256)throw Error("Missing completion evidence");
    const current=await preflight(claim,now,background);if(!current)return;
    if(current.cancelRequested){await change(claim,now,background,(tx,r)=>releaseExecution(tx,r,{status:"cancel_requested",nextAttemptAt:new Date(now),problem:"Cancellation requested while verifying."},now,"cancel_pending"));return;}
    const artifact=await gateway.artifact(external);
    if(artifact.receiptId!==status.receiptId||artifact.sha256!==status.artifactSha256||sha256(artifact.text)!==artifact.sha256||!artifact.text.trim()||artifact.text.length>40000)throw Error("Artifact readback mismatch");
    const receipt=makeReceipt(artifact.text,now,"gateway_artifact_readback",[{type:"gateway_receipt",id:artifact.receiptId}],"Authenticated artifact bytes and checksum verified. Factual accuracy, quality and actual vendor account activity still require owner review; no external write, purchase or publication is asserted.",artifact.receiptId);
    await change(claim,now,background,async(tx,r)=>r.cancelRequested?releaseExecution(tx,r,{status:"cancel_requested",nextAttemptAt:new Date(now),problem:"Cancellation requested while verifying."},now,"cancel_pending"):releaseExecution(tx,r,{status:"verified",receipt,nextAttemptAt:null,attempts:0,problem:null},now,"artifact_verified"));
    return;
  }
  await change(claim,now,background,async(tx,r)=>{
    const cancel=r.cancelRequested||cancelMode;
    if(cancel){
      if(status.state==="cancelled")return releaseExecution(tx,r,{status:"cancelled",nextAttemptAt:null,problem:null},now,"cancel_confirmed");
      if(status.state==="complete"||status.state==="failed"||status.state==="not_found")return releaseExecution(tx,r,{status:"blocked",nextAttemptAt:null,problem:"Worker reports a terminal result, not confirmed cancellation. Reconcile before making another assignment."},now,"cancel_unconfirmed");
      return releaseExecution(tx,r,{status:"cancel_requested",nextAttemptAt:new Date(now+5*MIN),problem:"Waiting for worker cancellation confirmation."},now,"cancel_pending");
    }
    if(status.state==="pending"||status.state==="running"){
      if(r.approvedAt&&now-r.approvedAt.getTime()>7*86400000)return releaseExecution(tx,r,{status:"blocked",nextAttemptAt:null,problem:"The external worker is still unverified after seven days. Review its status."},now,"remote_timeout");
      return releaseExecution(tx,r,{status:"waiting_external",attempts:0,nextAttemptAt:new Date(now+5*MIN),problem:null},now,"remote_pending");
    }
    if(status.state==="failed")return releaseExecution(tx,r,{status:"failed",nextAttemptAt:null,problem:"The worker reported failure; no verified deliverable."},now,"remote_failed");
    if(status.state==="cancelled")return releaseExecution(tx,r,{status:"cancelled",nextAttemptAt:null,problem:"The worker confirmed cancellation."},now,"remote_cancelled");
    return releaseExecution(tx,r,{status:"blocked",nextAttemptAt:null,problem:"The worker did not provide a verified assignment state."},now,"remote_unverified");
  });
}
async function runRemote(claim:Claim,now:number,background:boolean,gateway:ExecutionGateway){
  const external:ExternalJob={id:claim.id,ownerId:claim.userId,digest:claim.digest,spec:claim.spec};
  if(!gateway.available(claim.spec.provider)){await block(claim,now,background,claim.remoteStarted?"No authorized zero-credit worker gateway is configured. No new payload was sent; prior worker state is unverified.":"No authorized zero-credit worker gateway is configured for this provider. Nothing was dispatched.");return;}
  let r=await preflight(claim,now,background);if(!r)return;
  if(r.cancelRequested){if(!r.remoteStarted){await change(claim,now,background,(tx,row)=>releaseExecution(tx,row,{status:"cancelled",nextAttemptAt:null,problem:null},now,"cancel_confirmed"));return;}await remoteResult(claim,now,background,gateway,external,await gateway.cancel(external),true);return;}
  // Poll first if persistence says a dispatch might have reached the worker.
  if(r.remoteStarted){
    const state=await gateway.poll(external);
    if(state.state!=="not_found"){await remoteResult(claim,now,background,gateway,external,state,false);return;}
    // Only an authenticated not_found permits a replay with the same stable
    // idempotency key; the trusted gateway must enforce exactly-once identity.
  }
  const connection=await gateway.connection(external);
  if(connection.state!=="ready"||!connection.operations?.includes(claim.spec.operation)){await block(claim,now,background,"The worker did not verify an owner-scoped, zero-credit connection for this operation. No new payload was sent.");return;}
  r=await preflight(claim,now,background,true);if(!r)return;
  if(r.cancelRequested){await change(claim,now,background,(tx,row)=>releaseExecution(tx,row,{status:row.remoteStarted?"cancel_requested":"cancelled",nextAttemptAt:row.remoteStarted?new Date(now):null},now,"cancel_pending"));return;}
  await remoteResult(claim,now,background,gateway,external,await gateway.dispatch(external),false);
}
async function runLocal(claim:Claim,now:number,background:boolean){
  if(claim.spec.operation==="schedule_action")await refreshLifeCalendar(claim.userId,now,true,fetch,{background,recoveryToken:claim.recoveryToken});
  try{
    await change(claim,now,background,async(tx,r)=>{
      if(r.cancelRequested)return releaseExecution(tx,r,{status:"cancelled",nextAttemptAt:null,problem:null},now,"cancelled");
      if(!approvalValid(r,now))return releaseExecution(tx,r,{status:"awaiting_approval",nextAttemptAt:null,problem:"Approval changed."},now,"approval_expired");
      // Local writes and receipt commit use the same database transaction.
      const receipt=await executeLocal(tx,r,now);
      return releaseExecution(tx,r,{status:"verified",receipt,nextAttemptAt:null,attempts:0,problem:null},now,"artifact_verified");
    });
  }catch(e){if(e instanceof LocalExecutionBlocked){await block(claim,now,background,e.message);return;}throw e;}
}
/** Bounded, lease-based execution. Called by the existing HQ worker, or by an
 * explicit owner "run" action. No provider/model calls for local capabilities. */
export async function runExecutionForUser(userId:string,now=Date.now(),opts:{background?:boolean;timezone?:string;id?:string;gateway?:ExecutionGateway;recoveryToken?:string}={}){
  const background=!!opts.background,gateway=opts.gateway??makeExecutionGateway();
  if(background){
    const p=await readExecutionPreferences(userId);if(!p.backgroundEnabled)return {claimed:0};
    if(opts.timezone&&p.dailyReview&&!p.paused)await prepareDailyReview(userId,opts.timezone,now,opts.recoveryToken);
  }
  let claimed=0;
  for(let i=0;i<(opts.id?1:3);i++){
    const row=await reserveExecution(userId,now,background,opts.id,opts.recoveryToken);
    if(!row)break;claimed++;const job:Claim={...row,recoveryToken:opts.recoveryToken};
    try{if(job.spec.provider==="dw_local")await runLocal(job,now,background);else await runRemote(job,now,background,gateway);}
    catch{await transient(job,now,background);}
  }
  return {claimed};
}
