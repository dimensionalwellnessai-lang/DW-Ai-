import { db } from "../db";
import { lifeOsProfiles, transformationJourneys } from "@shared/schema";
import { eq } from "drizzle-orm";
import { createHash } from "node:crypto";
import { countComplete, type LifeOsBundle, type LifeOsProfile, type LessonOutcome } from "@shared/life-os";
import { JOURNEY_VERSION } from "@shared/transformation";
import { lockLifeSettings } from "./life-timezone";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function readLifeOs(userId:string,connection:Tx|typeof db=db):Promise<LifeOsProfile|undefined>{
  const [row]=await connection.select({revision:lifeOsProfiles.revision,bundle:lifeOsProfiles.bundle,outcomes:lifeOsProfiles.outcomes,calendarSync:lifeOsProfiles.calendarSync}).from(lifeOsProfiles).where(eq(lifeOsProfiles.userId,userId));
  return row;
}
function canonical(data:unknown):string{
  if(Array.isArray(data))return "["+data.map(canonical).join(",")+"]";
  if(data!==null&&typeof data==="object"){const obj=data as Record<string,unknown>;return "{"+Object.keys(obj).filter(k=>obj[k]!==undefined).sort().map(k=>JSON.stringify(k)+":"+canonical(obj[k])).join(",")+"}";}
  return JSON.stringify(data)??"null";
}
export function bundleDigest(bundle:LifeOsBundle){return createHash("sha256").update(canonical(bundle)).digest("hex");}
export class LifeOsConflict extends Error {}
export async function installLifeOs(userId:string,bundle:LifeOsBundle,expected:number,carryExisting:boolean){
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);
    const prior=await readLifeOs(userId,tx);
    const [journey]=await tx.select().from(transformationJourneys).where(eq(transformationJourneys.userId,userId)).for("update");
    if(prior&&bundleDigest(prior.bundle)===bundleDigest(bundle))return prior; // exact retry
    if((prior?.revision??0)!==expected)throw new LifeOsConflict("Your source changed. Preview it again.");
    if(!prior&&journey?.completedDays&&!carryExisting)throw new LifeOsConflict("Confirm how your existing recorded progress maps to the new curriculum.");
    if(prior&&bundle.lessons.some((l,i)=>prior.outcomes[l.day]?.status==="completed"&&canonical(l)!==canonical(prior.bundle.lessons[i])))throw new LifeOsConflict("A completed lesson has changed. Review its history before replacing it.");
    const outcomes={...(prior?.outcomes??{})},now=new Date().toISOString();
    if(!prior&&journey?.completedDays)for(let i=1;i<=journey.completedDays;i++)outcomes[i]={status:"completed",updatedAt:now};
    for(const r of bundle.initialReported)if(!outcomes[r.day])outcomes[r.day]={status:r.status,updatedAt:now};
    const revision=(prior?.revision??0)+1;
    const [profile]=await tx.insert(lifeOsProfiles).values({userId,bundle,outcomes,revision}).onConflictDoUpdate({target:lifeOsProfiles.userId,set:{bundle,outcomes,revision,calendarCredential:null,calendarSync:null,updatedAt:new Date()}}).returning();
    await tx.insert(transformationJourneys).values({userId,curriculumVersion:JOURNEY_VERSION,completedDays:countComplete(outcomes),status:journey?.status??"active"}).onConflictDoNothing();
    return {revision:profile.revision,bundle:profile.bundle,outcomes:profile.outcomes,calendarSync:profile.calendarSync};
  });
}
export async function recordPersonalOutcome(userId:string,day:number,outcome:Pick<LessonOutcome,"status"|"privateNote"|"approvedPublicText">,expected?:number){
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);
    return recordPersonalOutcomeLocked(tx,userId,day,outcome,expected);
  });
}
export async function recordPersonalOutcomeLocked(tx:Tx,userId:string,day:number,outcome:Pick<LessonOutcome,"status"|"privateNote"|"approvedPublicText">,expected?:number){
    const profile=await readLifeOs(userId,tx);
    if(!profile||day<1||day>90||!Number.isInteger(day))throw new LifeOsConflict("Personal curriculum or lesson unavailable.");
    const [journey]=await tx.select().from(transformationJourneys).where(eq(transformationJourneys.userId,userId)).for("update");
    const old=profile.outcomes[day];
    if(!journey||journey.status==="paused"||(!old&&journey.status==="completed"))throw new LifeOsConflict("Resume the journey first.");
    if(expected!==undefined&&profile.revision!==expected)throw new LifeOsConflict("Your progress changed. Refresh before saving.");
    if(old?.status==="completed"&&outcome.status!=="completed")throw new LifeOsConflict("Recorded completion cannot be silently undone.");
    const next={...old,...outcome,updatedAt:new Date().toISOString()};
    const outcomes={...profile.outcomes,[day]:next},count=countComplete(outcomes);
    await tx.update(transformationJourneys).set({completedDays:count,status:count===90?"completed":"active",updatedAt:new Date()}).where(eq(transformationJourneys.userId,userId));
    const [updated]=await tx.update(lifeOsProfiles).set({outcomes,revision:profile.revision+1,updatedAt:new Date()}).where(eq(lifeOsProfiles.userId,userId)).returning();
    return {revision:updated.revision,bundle:updated.bundle,outcomes:updated.outcomes,calendarSync:updated.calendarSync};
}
