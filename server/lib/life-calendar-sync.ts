import { randomUUID } from "node:crypto";
import { eq,sql } from "drizzle-orm";
import { db } from "../db";
import { lifeOsProfiles as profiles,operatingCyclePreferences } from "@shared/schema";
import { snapshotInfo,type LifeOsProfile,type CalendarMapping,type CalendarSyncState } from "@shared/life-os";
import { lockLifeSettings } from "./life-timezone";
import { recoveryActive } from "./recovery-cycle";
import { calendarOAuthConfig } from "./journey-calendar";
import { completeMapping,fetchCalendarSnapshot,listReadableCalendars,refreshCalendarAccess } from "./life-calendar-provider";

const HOUR=3600000,LEASE=2*60000;
export const calendarReadPath="/api/life-os/calendar";
export function liveCalendarAvailable(){return !!calendarOAuthConfig(calendarReadPath+"/callback");}
/** A live mapping is not currently verified when its server gate disappears.
 * Preserve the prior snapshot as history, but block new schedule decisions. */
export function serverCalendarInfo(profile:LifeOsProfile|undefined,now=Date.now()){
  const snapshot=snapshotInfo(profile,now);
  return snapshot&&profile?.calendarSync?.mapping.length&&!liveCalendarAvailable()?{...snapshot,stale:true}:snapshot;
}
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
const locked=(tx:Tx,userId:string)=>tx.select().from(profiles).where(eq(profiles.userId,userId)).for("update").then(r=>r[0]);
export async function calendarConnectionStatus(userId:string){
  const [row]=await db.select({
    sync:profiles.calendarSync,
    connected:sql<boolean>`${profiles.calendarCredential} is not null`,
    hasSourceSnapshot:sql<boolean>`jsonb_typeof(${profiles.bundle}->'calendar') = 'object'`,
  }).from(profiles).where(eq(profiles.userId,userId));
  return {
    available:liveCalendarAvailable(),
    connected:row?.connected??false,
    hasSourceSnapshot:row?.hasSourceSnapshot??false,
    sync:row?.sync??null,
  };
}
export async function connectLifeCalendar(userId:string,revision:number,credential:string){
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);const p=await locked(tx,userId);
    if(!p?.bundle.calendar||p.revision!==revision||p.calendarCredential)return false;
    await tx.update(profiles).set({calendarCredential:credential,calendarSync:{generation:randomUUID(),mapping:[],error:"Connected. Select and verify every source before scheduling."},updatedAt:new Date()}).where(eq(profiles.userId,userId));
    return true;
  });
}
export async function disconnectLifeCalendar(userId:string){
  await db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);const p=await locked(tx,userId);if(!p)return;
    // Local authorization and all future sync stop. Preserve the last read-only
    // snapshot but mark it unverified until an approved source refresh.
    await tx.update(profiles).set({calendarCredential:null,calendarSync:{generation:randomUUID(),mapping:[],error:"Live connection disconnected. Refresh the approved source before scheduling."},updatedAt:new Date()}).where(eq(profiles.userId,userId));
  });
}
export async function availableLifeCalendars(userId:string,send=fetch){
  const [p]=await db.select({credential:profiles.calendarCredential}).from(profiles).where(eq(profiles.userId,userId));
  if(!p?.credential||!liveCalendarAvailable())throw Error("Read-only calendar connection required");
  return listReadableCalendars(await refreshCalendarAccess(userId,p.credential,send),send);
}
export async function configureLifeCalendar(userId:string,mapping:CalendarMapping[],generation:string,send=fetch){
  const [before]=await db.select().from(profiles).where(eq(profiles.userId,userId));
  if(!before?.calendarCredential||!before.bundle.calendar||before.calendarSync?.generation!==generation||!completeMapping(before.bundle.calendar.sources,mapping))return false;
  const available=await availableLifeCalendars(userId,send);
  if(mapping.some(m=>!available.some(c=>c.id===m.calendarId)))return false;
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);const p=await locked(tx,userId);
    if(!p?.calendarCredential||p.calendarCredential!==before.calendarCredential||!p.bundle.calendar||p.calendarSync?.generation!==generation||!completeMapping(p.bundle.calendar.sources,mapping))return false;
    const sync:CalendarSyncState={generation:randomUUID(),mapping,error:"Selected calendars are awaiting a complete refresh."};
    await tx.update(profiles).set({calendarSync:sync,updatedAt:new Date()}).where(eq(profiles.userId,userId));
    return true;
  });
}
export type CalendarRefreshResult="refreshed"|"not_due"|"unavailable"|"failed"|"superseded";
/** Reserve a bounded refresh lease, fetch outside the transaction, atomically
 * commit only the current consent and selection. No new background job. */
export async function refreshLifeCalendar(userId:string,now=Date.now(),manual=false,send=fetch,options:{background?:boolean;generation?:string;revision?:number;recoveryToken?:string}={}):Promise<CalendarRefreshResult>{
  if(!liveCalendarAvailable())return "unavailable";
  const attemptId=randomUUID(),time=new Date(now).toISOString();
  const reservation=await db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);const p=await locked(tx,userId);
    const s=p?.calendarSync;
    if(options.recoveryToken&&!await recoveryActive(userId,options.recoveryToken,tx))return "superseded" as const;
    if(options.background){const [hq]=await tx.select({enabled:operatingCyclePreferences.enabled}).from(operatingCyclePreferences).where(eq(operatingCyclePreferences.userId,userId));if(!hq?.enabled)return "unavailable" as const;}
    if(options.generation&&(s?.generation!==options.generation||p?.revision!==options.revision))return "superseded" as const;
    if(!p?.calendarCredential||!p.bundle.calendar||!s?.mapping.length)return "unavailable" as const;
    const elapsed=s.lastAttemptAt?now-Date.parse(s.lastAttemptAt):Infinity;
    if(elapsed<LEASE||(!manual&&!s.error&&elapsed<6*HOUR)||(!manual&&!!s.error&&elapsed<15*60000))return null;
    await tx.update(profiles).set({calendarSync:{...s,lastAttemptAt:time,attemptId}}).where(eq(profiles.userId,userId));
    return {credential:p.calendarCredential,calendar:p.bundle.calendar,zone:p.bundle.timezone,generation:s.generation,mapping:s.mapping};
  });
  if(!reservation)return "not_due";
  if(reservation==="unavailable"||reservation==="superseded")return reservation;
  let snapshot:Awaited<ReturnType<typeof fetchCalendarSnapshot>>|undefined;
  try{
    const token=await refreshCalendarAccess(userId,reservation.credential,send);
    snapshot=await fetchCalendarSnapshot(token,reservation.mapping,reservation.calendar,reservation.zone,now,send);
  }catch{/* Preserve the previous complete snapshot; never expose provider text or tokens. */}
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);const p=await locked(tx,userId);const s=p?.calendarSync;
    if(!p||p.calendarCredential!==reservation.credential||s?.generation!==reservation.generation||s.attemptId!==attemptId)return "superseded";
    if(options.background){const [hq]=await tx.select({enabled:operatingCyclePreferences.enabled}).from(operatingCyclePreferences).where(eq(operatingCyclePreferences.userId,userId));if(!hq?.enabled||options.recoveryToken&&!await recoveryActive(userId,options.recoveryToken,tx)){await tx.update(profiles).set({calendarSync:{...s,attemptId:undefined,lastAttemptAt:undefined}}).where(eq(profiles.userId,userId));return "superseded";}}
    const sync:CalendarSyncState={...s,attemptId:undefined,lastAttemptAt:time,
      ...(snapshot?{lastSuccessAt:time,error:undefined}:{error:"Could not verify every selected calendar. The last saved agenda is retained; scheduling is unverified."})};
    await tx.update(profiles).set({calendarSync:sync,updatedAt:new Date(),
      ...(snapshot?{bundle:{...p.bundle,calendar:snapshot},revision:p.revision+1}:{})}).where(eq(profiles.userId,userId));
    return snapshot?"refreshed":"failed";
  });
}
