import { randomUUID } from "node:crypto";
import { and,asc,desc,eq,inArray,isNull,lte,or,sql } from "drizzle-orm";
import { db } from "../db";
import { dwKnowledgeSources as sources,dwKnowledgeCredentials as credentials,dwKnowledgeVersions as versions,dwKnowledgeLinks as links,operatingCyclePreferences, dwWorkerChecks } from "@shared/schema";
import { knowledgeSourceSchema,sourceStale,sourceSelector,connectedProviders,type ConnectedProvider,type KnowledgeSourceInput,type KnowledgeSource,type Snapshot,type LinkTarget,type KnowledgeLink,type KnowledgeSummary,type SourceSelector } from "@shared/knowledge";
import { lockLifeSettings } from "./life-timezone";
import { recoveryActive } from "./recovery-cycle";
import { hashText,manualSnapshot,sealKnowledgeCredential,readSelectedSource,knowledgeProviderAvailable,KnowledgeProviderError } from "./knowledge-provider";
import { localDate } from "@shared/life-os";
import { readLifeOs } from "./life-os-store";
import { readCycle } from "./operating-cycle-read";
export type KnowledgeTx=Parameters<Parameters<typeof db.transaction>[0]>[0];
export type KnowledgeRow=typeof sources.$inferSelect;
export class KnowledgeError extends Error{constructor(public status:number,m:string){super(m);}}
const HOUR=3600000,LEASE=120000;
const own=(userId:string,id:string)=>and(eq(sources.userId,userId),eq(sources.id,id));
const lockSource=async(tx:KnowledgeTx,userId:string,id:string)=>(await tx.select().from(sources).where(own(userId,id)).for("update"))[0];
const credentialFor=async(conn:KnowledgeTx|typeof db,userId:string,provider:ConnectedProvider)=>(await conn.select().from(credentials).where(and(eq(credentials.userId,userId),eq(credentials.provider,provider))))[0];
const asISO=(x:Date|null)=>x?.toISOString()??null;
function sourceKey(s:SourceSelector){
  // Normalize repository names only; paths and source IDs are case-sensitive.
  const v=sourceSelector.parse(s);
  return hashText(JSON.stringify(v.provider==="github"?{...v,owner:v.owner.toLowerCase(),repo:v.repo.toLowerCase()}:v));
}
export function presentSource(r:KnowledgeRow,now=Date.now()):KnowledgeSource{
  const {snapshot:s}=r;
  return {id:r.id,selector:r.selector,title:r.title,background:r.background,revision:r.revision,status:r.status,snapshot:s?{title:s.title,sha256:s.sha256,capturedAt:s.capturedAt,sourceVersion:s.sourceVersion,url:s.url,limitations:s.limitations}:null,lastAttemptAt:asISO(r.lastAttemptAt),lastSuccessAt:asISO(r.lastSuccessAt),nextAttemptAt:asISO(r.nextAttemptAt),problem:r.problem,stale:sourceStale(r.status,asISO(r.lastSuccessAt),r.selector.provider,now)||(r.selector.provider!=="manual"&&!knowledgeProviderAvailable(r.selector.provider)),sourceKey:r.sourceKey};
}
export async function saveKnowledgeSource(userId:string,raw:KnowledgeSourceInput,now=Date.now()){
  const data=knowledgeSourceSchema.parse(raw),key=sourceKey(data.selector);
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);
    const prior=(await tx.select().from(sources).where(and(eq(sources.userId,userId),eq(sources.sourceKey,key))))[0];
    if(prior){if(prior.title===data.title&&prior.background===data.background&&(!data.content||prior.snapshot?.sha256===manualSnapshot(data.title,data.content,now).sha256))return presentSource(prior,now);throw new KnowledgeError(409,"This selected source already exists. Open it and update its saved revision.");}
    const count=await tx.select({count:sql<number>`count(*)::int`}).from(sources).where(eq(sources.userId,userId));
    if(count[0].count>=100)throw new KnowledgeError(409,"Review saved sources before adding more (100 selected sources per account).");
    const s=data.selector.provider==="manual"?manualSnapshot(data.title,data.content!,now):null;
    const [r]=await tx.insert(sources).values({id:randomUUID(),userId,sourceKey:key,title:data.title,selector:data.selector,background:data.background,status:s?"verified":"awaiting_read",snapshot:s,lastSuccessAt:s?new Date(now):null,nextAttemptAt:s?null:new Date(now),createdAt:new Date(now),updatedAt:new Date(now)}).returning();
    if(s)await recordVersion(tx,r,s,now);
    return presentSource(r,now);
  });
}
async function recordVersion(tx:KnowledgeTx,row:KnowledgeRow,snapshot:Snapshot,now:number){
  await tx.insert(versions).values({id:randomUUID(),userId:row.userId,sourceId:row.id,snapshot,createdAt:new Date(now)});
  // Bounded revision history. Deleting a source purges all its saved revisions.
  const old=await tx.select({id:versions.id}).from(versions).where(and(eq(versions.userId,row.userId),eq(versions.sourceId,row.id))).orderBy(desc(versions.createdAt),desc(versions.id)).offset(10);
  if(old.length)await tx.delete(versions).where(and(eq(versions.userId,row.userId),inArray(versions.id,old.map(v=>v.id))));
}
export async function updateKnowledgeSource(userId:string,id:string,input:{revision:number;title:string;background:boolean;content?:string},now=Date.now()){
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);const row=await lockSource(tx,userId,id);if(!row)throw new KnowledgeError(404,"Selected source not found.");
    if(row.revision!==input.revision)throw new KnowledgeError(409,"Source changed. Reload before saving.");
    const manual=row.selector.provider==="manual";
    if((manual&&input.background)||(!manual&&input.content!==undefined))throw new KnowledgeError(400,"Use verified readback to update external content.");
    const snapshot=manual?manualSnapshot(input.title,input.content??row.snapshot!.text,now):row.snapshot;
    if(manual&&snapshot?.sha256!==row.snapshot?.sha256)await recordVersion(tx,row,snapshot!,now);
    const [out]=await tx.update(sources).set({title:input.title,background:input.background,snapshot,revision:row.revision+1,leaseToken:null,leaseUntil:null,status:manual?"verified":row.status==="syncing"?"awaiting_read":row.status,lastSuccessAt:manual?new Date(now):row.lastSuccessAt,nextAttemptAt:!manual?new Date(now):null,attempts:0,updatedAt:new Date(now)}).where(own(userId,id)).returning();
    return presentSource(out,now);
  });
}
export async function removeKnowledgeSource(userId:string,id:string,revision:number){
  return db.transaction(async tx=>{await lockLifeSettings(tx,userId);const r=await lockSource(tx,userId,id);if(!r)throw new KnowledgeError(404,"Selected source not found.");if(r.revision!==revision)throw new KnowledgeError(409,"Source changed. Reload before removing.");await tx.delete(sources).where(own(userId,id));return {deleted:true};});
}
export async function installKnowledgeCredential(userId:string,provider:ConnectedProvider,token:string,expectedGeneration:string|null,now=Date.now()){
  const sealed=sealKnowledgeCredential(userId,provider,token);
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);const prior=await credentialFor(tx,userId,provider);
    // OAuth callback or reconnect cannot revive a superseded/revoked connection.
    if((prior?.generation??null)!==expectedGeneration)throw new KnowledgeError(409,"Connection changed; start authorization again.");
    const generation=randomUUID();
    await tx.insert(credentials).values({userId,provider,generation,sealed,updatedAt:new Date(now)}).onConflictDoUpdate({target:[credentials.userId,credentials.provider],set:{generation,sealed,updatedAt:new Date(now)}});
    await tx.update(sources).set({status:"awaiting_read",background:false,leaseToken:null,leaseUntil:null,nextAttemptAt:new Date(now),problem:"New connection requires verified selected-record readback.",revision:sql`${sources.revision}+1`,attempts:0,updatedAt:new Date(now)}).where(and(eq(sources.userId,userId),sql`${sources.selector}->>'provider'=${provider}`));
    return {connected:true,generation};
  });
}
export async function disconnectKnowledgeCredential(userId:string,provider:ConnectedProvider,now=Date.now()){
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);
    const generation=randomUUID();
    await tx.insert(credentials).values({userId,provider,generation,sealed:null,updatedAt:new Date(now)}).onConflictDoUpdate({target:[credentials.userId,credentials.provider],set:{generation,sealed:null,updatedAt:new Date(now)}});
    // Retain read-only stale versions privately for export/review; never
    // silently reuse them for chat or execution after disconnect.
    await tx.update(sources).set({status:"disconnected",background:false,leaseToken:null,leaseUntil:null,nextAttemptAt:null,problem:"Disconnected. Saved history is stale and excluded from current knowledge.",revision:sql`${sources.revision}+1`,updatedAt:new Date(now)}).where(and(eq(sources.userId,userId),sql`${sources.selector}->>'provider'=${provider}`));
    return {connected:false};
  });
}
export async function connectionGeneration(userId:string,provider:ConnectedProvider){return (await credentialFor(db,userId,provider))?.generation??null;}
export async function knowledgeConnections(userId:string){
  const rows=await db.select({provider:credentials.provider,hasSecret:sql<boolean>`${credentials.sealed} IS NOT NULL`,updatedAt:credentials.updatedAt}).from(credentials).where(eq(credentials.userId,userId));
  return connectedProviders.map(provider=>({provider,configured:knowledgeProviderAvailable(provider),credentialStored:rows.some(r=>r.provider===provider&&r.hasSecret),credentialUpdatedAt:rows.find(r=>r.provider===provider)?.updatedAt.toISOString()??null,limitation:"Stored credential is not proof of current provider access; verify selected source readback."}));
}
export async function knowledgeList(userId:string,now=Date.now()){
  const rows=await db.select().from(sources).where(eq(sources.userId,userId)).orderBy(desc(sources.updatedAt));
  const [cycle]=await db.select({enabled:operatingCyclePreferences.enabled}).from(operatingCyclePreferences).where(eq(operatingCyclePreferences.userId,userId));
  return {sources:rows.map(r=>presentSource(r,now)),connections:await knowledgeConnections(userId),headquartersEnabled:!!cycle?.enabled};
}
export async function knowledgeDetail(userId:string,id:string,now=Date.now()){
  const [row]=await db.select().from(sources).where(own(userId,id));
  if(!row)throw new KnowledgeError(404,"Selected source not found.");
  const vs=await db.select({id:versions.id,snapshot:versions.snapshot,createdAt:versions.createdAt}).from(versions).where(and(eq(versions.userId,userId),eq(versions.sourceId,id))).orderBy(desc(versions.createdAt));
  const ls=await db.select().from(links).where(and(eq(links.userId,userId),eq(links.sourceId,id)));
  return {source:presentSource(row,now),text:row.snapshot?.text??null,versions:vs.map(v=>({id:v.id,...v.snapshot})),links:ls.map(presentLink)};
}
const presentLink=(r:typeof links.$inferSelect):KnowledgeLink=>({id:r.id,sourceId:r.sourceId,target:r.target,label:r.label,createdAt:r.createdAt.toISOString()});
export async function knowledgeTargets(userId:string,conn?:KnowledgeTx){
  const read=async(tx:KnowledgeTx)=>{
    const input=await readCycle(tx,userId),personal=await readLifeOs(userId,tx);
    return [...input.goals.map(x=>({kind:"goal" as const,id:x.id,title:x.title})),...input.projects.map(x=>({kind:"project" as const,id:x.id,title:x.name})),...input.lifeProjects.map(x=>({kind:"life_project" as const,id:x.id,title:x.name})),...input.tasks.map(x=>({kind:"task" as const,id:x.id,title:x.title})),...(personal?.bundle.lessons.map(x=>({kind:"lesson" as const,id:String(x.day),title:x.title}))??[])];
  };return conn?read(conn):db.transaction(read,{isolationLevel:"repeatable read",accessMode:"read only"});
}
export async function addKnowledgeLink(userId:string,id:string,target:LinkTarget,label:string,now=Date.now()){
  return db.transaction(async tx=>{await lockLifeSettings(tx,userId);const source=await lockSource(tx,userId,id);if(!source)throw new KnowledgeError(404,"Selected source not found.");if(!(await knowledgeTargets(userId,tx)).some(x=>x.kind===target.kind&&x.id===target.id))throw new KnowledgeError(404,"Target is not a saved record in this account.");
    const key=JSON.stringify(target);const [prior]=await tx.select().from(links).where(and(eq(links.userId,userId),eq(links.sourceId,id),eq(links.targetKey,key)));if(prior)return presentLink(prior);
    const [r]=await tx.insert(links).values({id:randomUUID(),userId,sourceId:id,target,targetKey:key,label,createdAt:new Date(now)}).returning();return presentLink(r);});
}
export async function removeKnowledgeLink(userId:string,sourceId:string,id:string){
  const [r]=await db.delete(links).where(and(eq(links.userId,userId),eq(links.sourceId,sourceId),eq(links.id,id))).returning({id:links.id});if(!r)throw new KnowledgeError(404,"Link not found.");return {deleted:true};
}
export async function knowledgeSummary(userId:string,now:number,timezone:string,conn:KnowledgeTx|typeof db=db):Promise<KnowledgeSummary>{
  const rows=await conn.select({provider:sql<string>`${sources.selector}->>'provider'`,status:sources.status,lastSuccessAt:sources.lastSuccessAt,leaseUntil:sources.leaseUntil,snapshot:sql<string|null>`${sources.snapshot}->>'sha256'`}).from(sources).where(eq(sources.userId,userId));
  const today=localDate(now,timezone);
  const changed=await conn.selectDistinct({id:versions.sourceId}).from(versions).where(and(eq(versions.userId,userId),sql`(${versions.createdAt} AT TIME ZONE 'UTC' AT TIME ZONE ${timezone})::date::text = ${today}`));
  const stale=rows.filter(r=>sourceStale(r.status,asISO(r.lastSuccessAt),r.provider as SourceSelector["provider"],now)||!r.snapshot||(r.provider!=="manual"&&!knowledgeProviderAvailable(r.provider as ConnectedProvider))).length;
  return {sources:rows.length,verified:rows.length-stale,stale,blocked:rows.filter(r=>r.status==="error"||r.status==="disconnected"||r.status==="awaiting_read"||r.status==="syncing"&&!!r.leaseUntil&&r.leaseUntil.getTime()<=now).length,syncing:rows.filter(r=>r.status==="syncing"&&!!r.leaseUntil&&r.leaseUntil.getTime()>now).length,changedToday:changed.length};
}
export async function knowledgeExport(userId:string){
  const [rows,history,relations,checks]=await Promise.all([db.select().from(sources).where(eq(sources.userId,userId)),db.select().from(versions).where(eq(versions.userId,userId)),db.select().from(links).where(eq(links.userId,userId)),db.select({check:dwWorkerChecks.check}).from(dwWorkerChecks).where(eq(dwWorkerChecks.userId,userId))]);
  return {sources:rows.map(r=>({source:presentSource(r),text:r.snapshot?.text??null})),versions:history.map(r=>({sourceId:r.sourceId,snapshot:r.snapshot})),links:relations.map(presentLink),workerChecks:checks.map(r=>r.check)};
}
type Reservation={row:KnowledgeRow;generation:string;sealed:string;lease:string};
async function reserve(userId:string,id:string,now:number,background:boolean,expectedRevision?:number,recoveryToken?:string):Promise<Reservation|null>{
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);const row=await lockSource(tx,userId,id);
    if(!row)throw new KnowledgeError(404,"Selected source not found.");
    if(expectedRevision!==undefined&&row.revision!==expectedRevision)throw new KnowledgeError(409,"Source changed. Reload before refreshing.");
    if(recoveryToken&&!await recoveryActive(userId,recoveryToken,tx))return null;
    if(row.selector.provider==="manual"||(row.leaseUntil&&row.leaseUntil.getTime()>now))return null;
    if(background){const [p]=await tx.select({enabled:operatingCyclePreferences.enabled}).from(operatingCyclePreferences).where(eq(operatingCyclePreferences.userId,userId));if(!p?.enabled||!row.background||row.nextAttemptAt&&row.nextAttemptAt.getTime()>now||!row.nextAttemptAt&&!["disconnected","awaiting_read"].includes(row.status))return null;}
    const provider=row.selector.provider,c=await credentialFor(tx,userId,provider);
    if(!c?.sealed||!knowledgeProviderAvailable(provider)){
      await tx.update(sources).set({status:"disconnected",problem:"No currently configured authorized read-only connection. Source was not fetched.",nextAttemptAt:c?.sealed&&row.background?new Date(now+HOUR):null,leaseToken:null,leaseUntil:null,revision:row.revision+1,updatedAt:new Date(now)}).where(own(userId,id));return null;
    }
    if(row.lastAttemptAt&&now-row.lastAttemptAt.getTime()<60000&&!row.leaseToken)return null;
    const lease=randomUUID();
    const [claimed]=await tx.update(sources).set({status:"syncing",leaseToken:lease,leaseUntil:new Date(now+LEASE),lastAttemptAt:new Date(now),updatedAt:new Date(now),revision:row.revision+1}).where(own(userId,id)).returning();
    return {row:claimed,generation:c.generation,sealed:c.sealed,lease};
  });
}
export async function syncKnowledgeSource(userId:string,id:string,now=Date.now(),background=false,send=fetch,expectedRevision?:number,recoveryToken?:string){
  const claim=await reserve(userId,id,now,background,expectedRevision,recoveryToken);if(!claim)return {state:"not_eligible"};
  let s:Snapshot|undefined,problem:string|undefined;
  try{s=await readSelectedSource(userId,claim.row.selector,claim.sealed,now,send);}
  catch(e){problem=e instanceof KnowledgeProviderError?e.message:"Selected source could not be verified. Last saved version retained.";}
  return db.transaction(async tx=>{
    await lockLifeSettings(tx,userId);
    const row=await lockSource(tx,userId,id);if(!row||row.leaseToken!==claim.lease||row.revision!==claim.row.revision||row.selector.provider==="manual")return {state:"superseded"};
    const c=await credentialFor(tx,userId,row.selector.provider);if(c?.generation!==claim.generation)return {state:"superseded"};
    if(recoveryToken&&!await recoveryActive(userId,recoveryToken,tx)){await tx.update(sources).set({status:"awaiting_read",leaseToken:null,leaseUntil:null,revision:row.revision+1,problem:"Background review was superseded; fetched data was discarded.",nextAttemptAt:new Date(now)}).where(own(userId,id));return {state:"superseded"};}
    if(background){const [p]=await tx.select({enabled:operatingCyclePreferences.enabled}).from(operatingCyclePreferences).where(eq(operatingCyclePreferences.userId,userId));if(!p?.enabled||!row.background){await tx.update(sources).set({status:"awaiting_read",leaseToken:null,leaseUntil:null,revision:row.revision+1,problem:"Background authorization changed; no fetched data was saved.",nextAttemptAt:null}).where(own(userId,id));return {state:"superseded"};}}
    if(s){
      const changed=s.sha256!==row.snapshot?.sha256;
      if(changed)await recordVersion(tx,row,s,now);
      await tx.update(sources).set({status:"verified",snapshot:s,lastSuccessAt:new Date(now),nextAttemptAt:new Date(now+6*HOUR),attempts:0,problem:null,leaseToken:null,leaseUntil:null,revision:row.revision+1,updatedAt:new Date(now)}).where(own(userId,id));
      return {state:changed?"changed":"unchanged",sha256:s.sha256};
    }
    const attempts=row.attempts+1;
    await tx.update(sources).set({status:"error",attempts,problem:problem??"Readback unavailable.",nextAttemptAt:new Date(now+Math.min(6*HOUR,15*60000*2**Math.min(attempts,5))),leaseToken:null,leaseUntil:null,revision:row.revision+1,updatedAt:new Date(now)}).where(own(userId,id));
    return {state:"failed"};
  });
}
/** At most two selected sources per existing per-user HQ tick; lease is shared
 * with manual refresh. No background IO for manual or unapproved sources. */
export async function syncDueKnowledge(userId:string,now=Date.now(),send=fetch,recoveryToken?:string){
  const rows=await db.select({id:sources.id}).from(sources).where(and(eq(sources.userId,userId),eq(sources.background,true),
    or(lte(sources.nextAttemptAt,new Date(now)),and(isNull(sources.nextAttemptAt),inArray(sources.status,["disconnected","awaiting_read"]),sql`EXISTS (SELECT 1 FROM ${credentials} WHERE ${credentials.userId}=${sources.userId} AND ${credentials.provider}=${sources.selector}->>'provider' AND ${credentials.sealed} IS NOT NULL)`)),
    or(isNull(sources.leaseUntil),lte(sources.leaseUntil,new Date(now))))).orderBy(asc(sources.nextAttemptAt)).limit(2);
  const results=[];for(const row of rows)results.push(await syncKnowledgeSource(userId,row.id,now,true,send,undefined,recoveryToken));return results;
}
