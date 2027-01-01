/** A single durable HQ lease surrounds the already-existing per-source and
 * per-assignment leases. No new schedule, dispatch mechanism or approvals. */
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { dwRecoveryCycles as cycles,dwSupportPreferences as support,operatingCyclePreferences as prefs } from "@shared/schema";
import { defaultSupport,supportPreferenceSchema,type SupportPreference,type RecoveryRun,type RecoveryLane,type LaneEvidence } from "@shared/recovery";
import { lockLifeSettings } from "./life-timezone";
import { defaultInteraction, type Interaction } from "@shared/support-modes";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
export class RecoveryError extends Error{constructor(public status:number,message:string){super(message);}}
const MAX_HISTORY=20;
export const RECOVERY_LEASE_MS=10*60000;
const owned=(userId:string)=>eq(cycles.userId,userId);
const stamp=(now:number)=>new Date(now).toISOString();
const append=(history:RecoveryRun[],r:RecoveryRun)=>[r,...history].slice(0,MAX_HISTORY);
export async function claimRecoveryCycle(userId:string,now:number){
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);
    const [p]=await tx.select().from(prefs).where(eq(prefs.userId,userId));
    if(!p?.enabled||p.lastReviewedAt&&now-p.lastReviewedAt.getTime()<14*60000)return null;
    await tx.insert(cycles).values({userId}).onConflictDoNothing();
    const [row]=await tx.select().from(cycles).where(owned(userId)).for("update");
    if(row.leaseToken&&row.leaseUntil&&row.leaseUntil.getTime()>now)return null;
    const history=row.currentRun?append(row.history,{...row.currentRun,state:"interrupted",finishedAt:stamp(now)}):row.history;
    const token=randomUUID();
    await tx.update(cycles).set({leaseToken:token,leaseUntil:new Date(now+RECOVERY_LEASE_MS),currentRun:{startedAt:stamp(now),state:"running",lanes:{}},history,updatedAt:new Date(now)}).where(owned(userId));
    return token;
  });
}
export async function recoveryActive(userId:string,token:string,conn:Tx|typeof db=db){
  const [row]=await conn.select({leaseToken:cycles.leaseToken}).from(cycles).where(owned(userId));
  const [p]=await conn.select({enabled:prefs.enabled}).from(prefs).where(eq(prefs.userId,userId));
  return row?.leaseToken===token&&!!p?.enabled;
}
/** Called under the same owner settings lock as preference changes. An old
 * run cannot resume after the user turns HQ off and immediately back on. */
export async function stopRecoveryWithin(tx:Tx,userId:string,now:number){
  const [row]=await tx.select().from(cycles).where(owned(userId)).for("update");
  if(!row?.currentRun)return;
  await tx.update(cycles).set({leaseToken:null,leaseUntil:null,currentRun:null,history:append(row.history,{...row.currentRun,state:"stopped",finishedAt:stamp(now)}),updatedAt:new Date(now)}).where(owned(userId));
}
export async function recordRecoveryLane(userId:string,token:string,lane:RecoveryLane,evidence:LaneEvidence,now:number){
  // Never allow a late result to overwrite a newer run; do not hold DB locks
  // over network requests.
  return db.transaction(async tx=>{
    const [row]=await tx.select().from(cycles).where(owned(userId)).for("update");
    if(row?.leaseToken!==token||!row.currentRun)return false;
    await tx.update(cycles).set({currentRun:{...row.currentRun,lanes:{...row.currentRun.lanes,[lane]:evidence}},updatedAt:new Date(now)}).where(owned(userId));
    return true;
  });
}
export async function finishRecoveryCycle(userId:string,token:string,state:"completed"|"partial"|"stopped",now:number){
  return db.transaction(async tx=>{
    const [row]=await tx.select().from(cycles).where(owned(userId)).for("update");
    if(row?.leaseToken!==token||!row.currentRun)return false;
    const partial=Object.values(row.currentRun.lanes).some(l=>l.state==="failed"||l.state==="superseded");
    await tx.update(cycles).set({leaseToken:null,leaseUntil:null,currentRun:null,history:append(row.history,{...row.currentRun,state:state==="completed"&&partial?"partial":state,finishedAt:stamp(now)}),updatedAt:new Date(now)}).where(owned(userId));
    return true;
  });
}
export async function readRecoveryCycle(userId:string,now:number){
  const [row]=await db.select({currentRun:cycles.currentRun,history:cycles.history,leaseUntil:cycles.leaseUntil}).from(cycles).where(owned(userId));
  return {currentRun:row?.currentRun?{...row.currentRun,state:row.leaseUntil&&row.leaseUntil.getTime()<=now?"interrupted" as const:row.currentRun.state}:null,history:row?.history??[]};
}
export async function readSupport(userId:string,conn:Tx|typeof db=db){
  const [row]=await conn.select({settings:support.settings}).from(support).where(eq(support.userId,userId));
  return {...(row?.settings??defaultSupport),interaction:row?.settings.interaction??defaultInteraction};
}
export async function saveSupport(userId:string,settings:SupportPreference){
  const input=supportPreferenceSchema.parse(settings);
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);
    const previous=await readSupport(userId,tx);
    if(previous.revision!==input.revision)throw new RecoveryError(409,"Your support preferences changed. Reload before saving.");
    // Feedback refers to the saved cue, not the new cue; a changed cue has
    // not been tried just because a previous one was helpful.
    const next={...input,interaction:input.interaction??previous.interaction,revision:input.revision+1,feedback:input.cue===previous.cue?input.feedback:null};
    await tx.insert(support).values({userId,settings:next}).onConflictDoUpdate({target:support.userId,set:{settings:next,updatedAt:new Date()}});
    return next;
  });
}

/** Narrow atomic update for an explicit conversational support preference. */
export async function updateInteraction(userId:string, mutate:(prior:Interaction)=>Interaction){
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);
    const previous=await readSupport(userId,tx);
    const prior=previous.interaction??defaultInteraction;
    const interaction=mutate(prior);
    if(JSON.stringify(interaction)===JSON.stringify(prior))return previous;
    const next=supportPreferenceSchema.parse({...previous,interaction,revision:previous.revision+1});
    await tx.insert(support).values({userId,settings:next}).onConflictDoUpdate({target:support.userId,set:{settings:next,updatedAt:new Date()}});
    return next;
  });
}
