import { serverCalendarInfo } from "./life-calendar-sync";
/** Derive actionable exceptions from the authoritative records; never create a
 * second approval or task register, never mark a stale item complete. */
import { and,eq,desc,sql,inArray,or,isNull } from "drizzle-orm";
import { db } from "../db";
import { dwExecutionAssignments as jobs,operatingCyclePreferences as prefs,notifications } from "@shared/schema";
import { readRecoveryCycle,readSupport } from "./recovery-cycle";
import { knowledgeList } from "./knowledge-store";
import { readLifeOs } from "./life-os-store";
import { calendarConnectionStatus } from "./life-calendar-sync";
import { readExecutionPreferences,executionSummary,executionTimezone } from "./execution-store";
import { makeExecutionGateway } from "./execution-gateway";
import type { RecoveryIssue,RecoveryView } from "@shared/recovery";

const knowledgeUrl="/my-plan?view=knowledge",assignmentUrl="/my-plan?view=assignments",calendarUrl="/my-plan?view=learning";
const priority={attention:0,review:1,automatic:2};
export async function readRecoveryView(userId:string,now=Date.now()):Promise<RecoveryView>{
  const zone=await executionTimezone(userId);
  const [run,settings,register,profile,calendar,execution,p,jobRows,[hq],notices]=await Promise.all([
    readRecoveryCycle(userId,now),readSupport(userId),knowledgeList(userId,now),readLifeOs(userId),calendarConnectionStatus(userId),
    executionSummary(userId,now,zone),readExecutionPreferences(userId),
    db.select({id:jobs.id,title:sql<string>`${jobs.spec}->>'title'`,provider:sql<string>`${jobs.spec}->>'provider'`,status:jobs.status,leaseUntil:jobs.leaseUntil,nextAttemptAt:jobs.nextAttemptAt,problem:jobs.problem,decision:sql<string|null>`${jobs.feedback}->>'decision'`}).from(jobs).where(and(eq(jobs.userId,userId),or(inArray(jobs.status,["awaiting_approval","blocked","failed","cancel_requested","queued","running","waiting_external"]),and(eq(jobs.status,"verified"),or(isNull(jobs.feedback),sql`${jobs.feedback}->>'decision'='needs_revision'`))))).orderBy(desc(jobs.updatedAt)).limit(150),
    db.select().from(prefs).where(eq(prefs.userId,userId)),
    db.select({createdAt:notifications.createdAt,state:sql<string|null>`${notifications.metadata}->>'pushState'`}).from(notifications).where(and(eq(notifications.userId,userId),eq(notifications.type,"operating_cycle"))).orderBy(desc(notifications.createdAt)).limit(10)
  ]);
  const issues:RecoveryIssue[]=[];
  const add=(issue:RecoveryIssue)=>issues.push(issue);
  if(hq?.enabled&&(!hq.lastReviewedAt||now-hq.lastReviewedAt.getTime()>30*60000||hq.lastError)){
    add({id:"hq",kind:"headquarters",severity:run.currentRun?.state==="running"?"automatic":"attention",title:"Background review needs verification",detail:run.currentRun?.state==="interrupted"?"An interrupted run is eligible for recovery on the next authorized server tick.":run.currentRun?.state==="running"?"A saved run is in progress; wait for its receipt.":"The saved review is missing, stale or failed. Check existing HQ settings and server status.",href:"/command-center"});
  }
  const snap=serverCalendarInfo(profile,now);
  if(snap&&(snap.stale||now<Date.parse(snap.coverageStart)||now>=Date.parse(snap.coverageEnd)||snap.live&&!calendar.available)){
    const canRead=calendar.available&&calendar.connected&&!!calendar.sync?.mapping.length;
    add({id:"calendar",kind:"calendar",severity:canRead&&hq?.enabled?"automatic":"attention",title:"Calendar availability needs verification",detail:canRead?"The last complete agenda is preserved. Read the exact selected calendars to verify availability; no external event is changed.":"Reconnect or import a complete approved calendar snapshot. Never schedule against unverified availability.",href:calendarUrl,...(canRead&&profile&&calendar.sync?{action:{kind:"calendar",generation:calendar.sync.generation,revision:profile.revision}}:{})});
  }
  const groups=new Map<string,typeof register.sources>();
  for(const source of register.sources){
    if(source.stale){
      const conn=register.connections.find(c=>c.provider===source.selector.provider),canRead=!!conn?.configured&&!!conn?.credentialStored;
      add({id:"source:"+source.id,kind:"source",severity:canRead&&source.background&&hq?.enabled?"automatic":"attention",title:source.title,detail:canRead?(source.status==="syncing"?"Selected read in progress or waiting for lease recovery.":"Selected record is stale or unverified. Last saved version has not been overwritten."):"The read-only connection is missing or disabled; saved history is not current.",href:knowledgeUrl+"&source="+source.id,...(canRead?{action:{kind:"source",id:source.id,revision:source.revision}}:{})});
    }else if(source.snapshot){
      const key=source.title.normalize("NFKC").toLowerCase().replace(/\s+/g," ").trim();
      const group=groups.get(key)??[];group.push(source);groups.set(key,group);
    }
  }
  for(const group of groups.values())if(new Set(group.map(s=>s.snapshot?.sha256)).size>1){
    add({id:"comparison:"+group[0].id,kind:"comparison",severity:"review",title:"Compare saved versions: "+group[0].title,detail:group.length+" similarly labeled records have different content. This is not proof of a contradiction. Review the originals; nothing is merged automatically.",href:knowledgeUrl});
  }
  const gateway=makeExecutionGateway();
  for(const job of jobRows){
    const href=assignmentUrl+"&job="+job.id;
    if(job.status==="awaiting_approval")add({id:"job:"+job.id,kind:"assignment",severity:"review",title:job.title,detail:"Review and approve or decline the exact existing scope. No task is dispatched by viewing this queue.",href});
    else if(job.status==="verified")add({id:"job:"+job.id,kind:"assignment",severity:"review",title:job.title,detail:job.decision==="needs_revision"?"Owner requested improvement. Review the saved feedback and scope before proposing new work.":"A verified receipt is ready for owner quality review.",href});
    else if(job.status==="blocked"||job.status==="failed"||job.status==="cancel_requested")add({id:"job:"+job.id,kind:"assignment",severity:"attention",title:job.title,detail:job.problem??(job.status==="cancel_requested"?"Cancellation is not yet confirmed. Reconcile the same assignment identity.":"Resolve the existing assignment before retrying."),href});
    else if(job.problem?.includes("upstream"))add({id:"job:"+job.id,kind:"dependency",severity:"automatic",title:job.title,detail:"Waiting for upstream verified work; no duplicate assignment will be created.",href});
    else if(job.leaseUntil&&job.leaseUntil.getTime()<=now)add({id:"job:"+job.id,kind:"assignment",severity:hq?.enabled&&p.backgroundEnabled&&!p.paused?"automatic":"attention",title:job.title,detail:"Execution lease expired. Reconcile the existing identity; do not create replacement work.",href});
    else if(job.provider!=="dw_local"&&!gateway.available(job.provider as Parameters<typeof gateway.available>[0]))add({id:"job:"+job.id,kind:"assignment",severity:"attention",title:job.title,detail:"No authorized zero-credit worker gateway is configured. No new dispatch should be assumed.",href});
    else if((job.status==="queued"||job.status==="waiting_external")&&(!hq?.enabled||!p.backgroundEnabled||p.paused))add({id:"job:"+job.id,kind:"assignment",severity:"attention",title:job.title,detail:"Background execution is paused or not authorized; review the existing assignment.",href});
  }
  const uncertain=notices.filter(n=>n.state==="unknown"||n.state==="not_delivered"||n.state==="pending"&&n.createdAt&&now-n.createdAt.getTime()>30*60000).length;
  if(uncertain)add({id:"notices",kind:"notification",severity:"review",title:"Check-in delivery not confirmed",detail:uncertain+" of the last ten inbox notices lack confirmed provider acceptance. Read the existing inbox; do not resend an uncertain push automatically.",href:"/command-center"});
  issues.sort((a,b)=>priority[a.severity]-priority[b.severity]||a.id.localeCompare(b.id));
  return {checkedAt:new Date(now).toISOString(),...run,settings,issues:issues.slice(0,100),totalIssues:issues.length,approvalCount:execution.awaitingApproval,reviewCount:execution.needsReview+execution.needsRevision,limitations:"Shows current saved exceptions from up to 150 recent actionable assignments, 100 selected sources and ten notices. Approval and review counts cover all assignments. No live scans or deployment; absence of issues is not proof of external service health."};
}
