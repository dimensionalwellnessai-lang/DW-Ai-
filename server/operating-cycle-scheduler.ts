import {quietAllows} from "@shared/support-modes";
import { syncDueKnowledge,knowledgeSummary } from "./lib/knowledge-store";
import { claimRecoveryCycle,recoveryActive,recordRecoveryLane,finishRecoveryCycle,readSupport,stopRecoveryWithin } from "./lib/recovery-cycle";
import { runExecutionForUser } from "./lib/execution-runner";
import { executionSummary } from "./lib/execution-store";
/** Server-side, opt-in headquarters review: no model or paid API is used. */
import { refreshLifeCalendar } from "./lib/life-calendar-sync";
import { loadBusy, reviewJourney } from "./lib/journey";
import { createHash } from "node:crypto";
import { and, asc, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "./db";
import {
  notifications, notificationPreferences, users, adaptiveTransitionRecords, operatingCyclePreferences as prefs,
  operatingCycleNoticeLedger as ledger, transformationJourneys, type OperatingCyclePreferences,
} from "@shared/schema";
import { JOURNEY_VERSION } from "@shared/transformation";
import { attachTransformation, buildProactiveReview, dueReviewKinds, reviewMessage, type ProactiveStatus, type ReviewKind, type ReviewTiming } from "@shared/operating-cycle-proactive";
import type { TransitionStatus } from "@shared/transitions";
import { isTimezone } from "@shared/operating-cycle";
import { lockLifeSettings, synchronizeLifeTimezone } from "./lib/life-timezone";
import { readLifeOs } from "./lib/life-os-store";
import { personalizedJourney } from "@shared/life-os";
import { readCycle } from "./lib/operating-cycle-read";
import { isUserInShard, sendPushToUser } from "./push";

const REVIEW_INTERVAL = 15 * 60_000;
const DEFAULT_TIMING: ReviewTiming = {
  accountabilityEnabled: true, morningBriefingEnabled: true, eveningSummaryEnabled: true,
  morningBriefingTime: "08:00", eveningSummaryTime: "21:00",
  quietHoursEnabled: false, quietHoursStart: "22:00", quietHoursEnd: "08:00",
};
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
async function timingFor(connection: typeof db | Tx, userId: string): Promise<ReviewTiming> {
  const [timing] = await connection.select().from(notificationPreferences)
    .where(eq(notificationPreferences.userId, userId)).limit(1);
  // Expose only scheduling preferences, not unrelated user settings.
  return Object.fromEntries(Object.entries(DEFAULT_TIMING).map(([key, fallback]) =>
    [key, timing?.[key as keyof ReviewTiming] ?? fallback])) as ReviewTiming;
}

function status(row: OperatingCyclePreferences | undefined, timing: ReviewTiming): ProactiveStatus {
  return {
    enabled: row?.enabled ?? false, attentionEnabled: row?.attentionEnabled ?? true,
    timezone: row?.timezone ?? null, lastReviewedAt: row?.lastReviewedAt?.toISOString() ?? null,
    lastReview: row?.lastReview ?? null, lastError: row?.lastError ?? null, timing,
  };
}

export async function getOperatingCycleStatus(userId: string): Promise<ProactiveStatus> {
  const [row] = await db.select().from(prefs).where(eq(prefs.userId, userId)).limit(1);
  return status(row, await timingFor(db, userId));
}

export async function setOperatingCyclePreferences(userId: string, input: {
  enabled: boolean; attentionEnabled: boolean; timezone: string;
}): Promise<ProactiveStatus> {
  if (!isTimezone(input.timezone)) throw new Error("Invalid time zone");
  return db.transaction(async tx => {
    await lockLifeSettings(tx,userId);
    // Create if needed, then serialize changes with the background reviewer.
    await tx.insert(prefs).values({ userId, ...input }).onConflictDoNothing();
    const [current] = await tx.select().from(prefs).where(eq(prefs.userId,userId)).for("update");
    const reset = current.timezone !== input.timezone;
    const [row] = await tx.update(prefs).set({
      ...input, updatedAt: new Date(), lastError: null,
      ...(reset ? { lastReviewedAt: null, lastReview: null } : {}),
      ...(!current.enabled && input.enabled ? { lastReviewedAt: null } : {}),
    }).where(eq(prefs.userId,userId)).returning();
    if(!input.enabled||reset)await stopRecoveryWithin(tx,userId,Date.now());
    await synchronizeLifeTimezone(tx,userId,input.timezone);
    return status(row, await timingFor(tx,userId));
  });
}

function noticeId(userId: string, date: string, kind: ReviewKind) {
  return "cycle-" + createHash("sha256").update(JSON.stringify([userId,date,kind])).digest("hex");
}

export async function runOperatingCycleForUser(
  userId: string, now = Date.now(), notify: typeof sendPushToUser = sendPushToUser,
): Promise<boolean> {
  let lease:string|null=null;
  let disposition:"completed"|"partial"|"stopped"="stopped";
  try {
    lease=await claimRecoveryCycle(userId,now);
    if(!lease)return false;
    const token=lease;
    const [check]=await db.select().from(prefs).where(eq(prefs.userId,userId));
    if(!check?.enabled)return false;
    // A crash between transport and acknowledgement cannot prove delivery.
    // Recover the inbox receipt without resending a possibly accepted push.
    await db.update(notifications).set({metadata:sql`jsonb_set(coalesce(${notifications.metadata}, '{}'::jsonb), '{pushState}', '"unknown"'::jsonb)`})
      .where(and(eq(notifications.userId,userId),eq(notifications.type,"operating_cycle"),lt(notifications.createdAt,new Date(now-2*REVIEW_INTERVAL)),sql`${notifications.metadata}->>'pushState' = 'pending'`));
    if(!await recoveryActive(userId,token))return false;
    try {
      const state=await refreshLifeCalendar(userId,now,false,fetch,{background:true,recoveryToken:token});
      await recordRecoveryLane(userId,token,"calendar",{state:state==="refreshed"?"checked":state,detail:state==="refreshed"?"Selected calendar readback committed.":state==="unavailable"?"No configured selected-calendar connection; saved agenda preserved.":state==="failed"?"Calendar readback failed; last complete agenda retained.":"Calendar refresh not due or replaced by newer consent."},now);
    } catch {
      await recordRecoveryLane(userId,token,"calendar",{state:"failed",detail:"Calendar stage interrupted; existing records preserved."},now);
    }
    if(!await recoveryActive(userId,token))return false;
    let knowledge;
    try{
      const result=await syncDueKnowledge(userId,now,fetch,token);knowledge=await knowledgeSummary(userId,now,check.timezone);
      await recordRecoveryLane(userId,token,"knowledge",{state:result.some(r=>r.state==="failed")?"failed":result.some(r=>r.state==="superseded")?"superseded":"checked",detail:result.length+" selected read attempts; "+knowledge.stale+" stale or unverified saved sources."},now);
    }catch{knowledge={sources:0,verified:0,stale:0,blocked:0,syncing:0,changedToday:0,unknown:true};await recordRecoveryLane(userId,token,"knowledge",{state:"failed",detail:"Knowledge stage interrupted; no current evidence asserted."},now);}
    if(!await recoveryActive(userId,token))return false;
    let execution;
    try{
      const result=await runExecutionForUser(userId,now,{background:true,timezone:check.timezone,recoveryToken:token});
      execution=await executionSummary(userId,now,check.timezone);
      await recordRecoveryLane(userId,token,"execution",{state:"checked",detail:result.claimed+" approved assignments claimed; "+execution.blocked+" blocked; "+execution.awaitingApproval+" awaiting owner approval."},now);
    }catch{execution={queued:0,running:0,awaitingApproval:0,blocked:0,verifiedToday:0,needsReview:0,cancelPending:0,needsRevision:0,unknown:true};await recordRecoveryLane(userId,token,"execution",{state:"failed",detail:"Assignment stage interrupted; exact receipts remain authoritative."},now);}
    if(!await recoveryActive(userId,token))return false;
    let external:Awaited<ReturnType<typeof loadBusy>>;
    try{external=await loadBusy(userId,now);}catch{external=undefined;}
    const result = await db.transaction(async tx => {
      await lockLifeSettings(tx,userId);
      const [row] = await tx.select().from(prefs).where(eq(prefs.userId,userId))
        .for("update", {skipLocked:true});
      if (!row?.enabled || !isTimezone(row.timezone) || !await recoveryActive(userId,token,tx)) return null;
      if (row.lastReviewedAt && now - row.lastReviewedAt.getTime() < REVIEW_INTERVAL - 60_000) return null;
      const timing=await timingFor(tx,userId);
      const input=await readCycle(tx,userId,now);
      const [account] = await tx.select({lastActiveAt: users.lastActiveAt}).from(users).where(eq(users.id,userId));
      const lastActive = account?.lastActiveAt?.getTime();
      const journey=await reviewJourney(tx,userId,input,now,external,lastActive);
      const transitions = await tx.select({key:adaptiveTransitionRecords.occurrenceKey,status:adaptiveTransitionRecords.status}).from(adaptiveTransitionRecords).where(eq(adaptiveTransitionRecords.userId,userId));
      const review=buildProactiveReview(input,now,row.timezone,new Map(transitions.map(r=>[r.key,r.status as TransitionStatus])));
      review.away = journey ? journey.away : lastActive != null && now-lastActive >= 2*86400000;
      const support=await readSupport(userId,tx);
      if(support.revision>0)review.support={cue:support.cue,briefing:support.briefing};
      if(review.calendarSource&&!review.calendarSource.verified||knowledge?.stale||knowledge?.unknown||execution?.blocked||execution?.unknown)review.recoveryAttention=true;
      if(knowledge&&(knowledge.sources||knowledge.unknown)){review.knowledge=knowledge;review.hasSavedWork=true;}
      if(execution&&(execution.unknown||Object.values(execution).some(Boolean))){review.execution=execution;review.hasSavedWork=true;}
      if(journey){review.journey=journey;review.hasSavedWork=true;}
      const [guided] = await tx.select().from(transformationJourneys).where(eq(transformationJourneys.userId,userId));
      if(guided?.curriculumVersion===JOURNEY_VERSION){const personal=await readLifeOs(userId,tx);attachTransformation(review,{...guided,...(personal?{view:personalizedJourney(personal,guided.status,now)}:{})});}
      const queued: {id:string;kind:ReviewKind}[]=[];
      for (const kind of quietAllows(support.interaction,"operating_cycle",now)?dueReviewKinds(review,now,timing,row.attentionEnabled):[]) {
        const id=noticeId(userId,review.dateKey,kind);
        const [inserted]=await tx.insert(ledger).values({id,userId,dateKey:review.dateKey,kind,createdAt:new Date(now)})
          .onConflictDoNothing().returning({id:ledger.id});
        if (!inserted) continue;
        await tx.insert(notifications).values({
          id,userId,type:"operating_cycle",...reviewMessage(kind,review),actionUrl:"/command-center",
          metadata:{kind,dateKey:review.dateKey,pushState:"pending"},createdAt:new Date(now),
        }).onConflictDoNothing();
        queued.push({id,kind});
      }
      await tx.update(prefs).set({lastReviewedAt:new Date(now),lastReview:review,lastError:null})
        .where(eq(prefs.userId,userId));
      return {review,queued};
    });
    if (!result) return false;
    await recordRecoveryLane(userId,token,"journey",{state:"checked",detail:"Saved schedule, plans and journey reviewed without inferring personal completion."},now);
    // Commit the inbox first; the generic OS notification is best effort.
    // Recheck preferences immediately before a push; no names or private details
    // appear on a device's lock screen. No retry that might duplicate a push.
    let unknownDeliveries=0;
    for (const {id,kind} of result.queued) {
      let pushState = "suppressed";
      try {
        const current = await getOperatingCycleStatus(userId);
        if (quietAllows((await readSupport(userId)).interaction,"operating_cycle",now) && current.enabled && current.timezone === result.review.timezone && await recoveryActive(userId,token) &&
            dueReviewKinds(result.review,now,current.timing,current.attentionEnabled).includes(kind)) {
          const delivery = await notify(userId,{
            title:"DWAI",body:kind==="transition"?"Save your place. Your next practice is coming up.":"You have a new headquarters check-in.",notificationType:"operating_cycle",
            url:"/command-center",tag:id,
          });
          pushState = delivery.suppressed ? "suppressed" : delivery.sent > 0 ? "sent" : "not_delivered";
        }
      } catch { pushState = "not_delivered"; }
      if(pushState==="not_delivered")unknownDeliveries++;
      await db.update(notifications).set({metadata:{kind,dateKey:result.review.dateKey,pushState,deliveryEvidence:pushState==="sent"?"provider_accepted_not_device_confirmed":pushState}})
        .where(and(eq(notifications.id,id),eq(notifications.userId,userId)));
    }
    await recordRecoveryLane(userId,token,"notifications",{state:unknownDeliveries?"failed":"checked",detail:result.queued.length+" durable inbox notices; "+unknownDeliveries+" not accepted by push provider. Device receipt not asserted."},now);
    disposition="completed";
    return true;
  } catch {
    disposition="partial";
    // Never expose record contents, SQL details, or secrets in logs or status.
    await db.update(prefs).set({lastError:"Background review could not finish. DW will try again."})
      .where(and(eq(prefs.userId,userId),eq(prefs.enabled,true))).catch(()=>{});
    throw new Error("Background headquarters review failed");
  } finally {
    if(lease)await finishRecoveryCycle(userId,lease,disposition,now).catch(()=>{});
  }
}

/** Bounded pages; existing push lease sharding plus row locks and ledger prevent duplicates. */
export async function runOperatingCycleTick(now: number | undefined = undefined, notify: typeof sendPushToUser = sendPushToUser) {
  let cursor: string | undefined;
  let reviewed = 0, failed = 0;
  while (true) {
    const page: {userId:string}[] = await db.select({userId:prefs.userId}).from(prefs)
      .where(and(eq(prefs.enabled,true),cursor ? gt(prefs.userId,cursor) : undefined))
      .orderBy(asc(prefs.userId)).limit(100);
    if (!page.length) break;
    for (const row of page) {
      if (!isUserInShard(row.userId)) continue;
      try { if (await runOperatingCycleForUser(row.userId,now ?? Date.now(),notify)) reviewed++; }
      catch { failed++; }
    }
    cursor=page[page.length-1].userId;
    if (page.length<100) break;
  }
  return {reviewed,failed};
}

let interval: ReturnType<typeof setInterval> | undefined;
let initial: ReturnType<typeof setTimeout> | undefined;
let running=false;
export function startOperatingCycleScheduler() {
  if (interval) return;
  const tick=async () => {
    if (running) return;
    running=true;
    try {
      const result=await runOperatingCycleTick();
      if (result.failed) console.warn("[operating-cycle] Some reviews will retry next tick:",result.failed);
    } catch { console.warn("[operating-cycle] Background scan failed; will retry."); }
    finally { running=false; }
  };
  initial=setTimeout(()=>void tick(),15_000);
  interval=setInterval(()=>void tick(),REVIEW_INTERVAL);
  initial.unref?.(); interval.unref?.();
}
export function stopOperatingCycleScheduler() {
  if (initial) clearTimeout(initial);
  if (interval) clearInterval(interval);
  initial=undefined; interval=undefined;
}
