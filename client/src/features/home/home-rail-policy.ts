import type { TransitionView } from "@shared/transitions";
import type { JourneyView } from "@shared/transformation";
import type { ExecutionSummary } from "@shared/execution";
import type { RecordState } from "@shared/together";

export const railIds = ["transition","journey","resume","work"] as const;
export type RailId = typeof railIds[number];
export const railLabels:Record<RailId,string> = {transition:"Now & next",journey:"Becoming Me",resume:"Resume with DW",work:"DW’s work"};
export function validRailPin(value:unknown):value is RailId {
  return railIds.includes(value as RailId);
}
export function hasSavedSession(record:RecordState|undefined) {
  const s=record?.session;
  if (!s) return false;
  if (s.plan.calendarSource) return s.calendarReceipt?.status !== "completed";
  return s.index < s.plan.steps.length;
}
/** Contextual ordering, not a new plan or permission to act.
 * An explicit user pin overrides the default ranking. An
 * unverified source contributes no urgency or completed-work claim. */
export function rankHomeRail(input:{
  now:number; transitions?:TransitionView; journey?:JourneyView|null;
  execution?:ExecutionSummary; session?:RecordState; pin?:RailId|null;
  reducedCapacity?:boolean;
}):RailId[] {
  const {now,transitions,journey,execution,session,pin,reducedCapacity}=input;
  const leadMinutes = Math.max(15, transitions?.preferences.leadMinutes ?? 15);
  const imminent = [transitions?.now, transitions?.next].some(item =>
    item &&
    !["completed", "partial", "skipped", "rest"].includes(item.record.status) &&
    Date.parse(item.start) <= now + leadMinutes * 60_000
  );
  const resume=hasSavedSession(session);
  const available:RailId[]=resume?["transition","journey","resume","work"]:["transition","journey","work"];
  const priorities:RailId[]=[
    ...(pin&&available.includes(pin)?[pin]:[]),
    ...(imminent?["transition" as const]:[]),
    ...(resume?["resume" as const]:[]),
    ...(reducedCapacity?["transition" as const]:[]),
    ...(execution&&!execution.unknown&&(execution.awaitingApproval+execution.needsReview+execution.needsRevision+execution.blocked+execution.cancelPending)>0 ? ["work" as const]:[]),
    ...(journey?.status==="active"&&!imminent?["journey" as const]:[]),
    ...available,
  ];
  return [...new Set(priorities)].filter(id=>available.includes(id));
}
