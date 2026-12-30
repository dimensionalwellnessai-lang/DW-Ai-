import { isTerminal, type TransitionItem, type TransitionView } from "@shared/transitions";
import type { JourneyView } from "@shared/transformation";
import type { ExecutionSummary } from "@shared/execution";
import type { RecordState } from "@shared/together";

export const railIds = ["transition","journey","resume","work"] as const;
export type RailId = typeof railIds[number];
type HomeRailCardId = RailId | "setup" | "capacity";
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

export function homeTransition(view: TransitionView, now: number): {
  item: TransitionItem;
  timing: "now" | "next" | "recent";
  imminent: boolean;
} | null {
  const { next, recent } = view;
  const current = view.now;
  const actionable = (item: TransitionItem | null): item is TransitionItem =>
    !!item && Number.isFinite(Date.parse(item.start)) && !isTerminal(item.record.status);
  if (actionable(current)) return { item: current, timing: "now", imminent: true };
  if (actionable(next) && Date.parse(next.start) <= now + view.preferences.leadMinutes * 60_000) {
    return { item: next, timing: "next", imminent: true };
  }
  if (actionable(recent)) return { item: recent, timing: "recent", imminent: false };
  if (actionable(next)) return { item: next, timing: "next", imminent: false };
  return null;
}
/** Contextual ordering, not a new plan or permission to act.
 * An explicit user pin overrides the default ranking. An
 * unverified source contributes no urgency or completed-work claim. */
export function rankHomeRail(input:{
  now:number; transitions?:TransitionView; journey?:JourneyView|null;
  execution?:ExecutionSummary; session?:RecordState; pin?:RailId|null;
  reducedCapacity?:boolean; setupAvailable?:boolean;
}):HomeRailCardId[] {
  const { now, transitions, journey, execution, session, pin, reducedCapacity, setupAvailable } = input;
  const transition = transitions ? homeTransition(transitions, now) : null;
  const resume = hasSavedSession(session);
  const workNeedsAttention = execution && !execution.unknown &&
    execution.awaitingApproval + execution.needsReview + execution.needsRevision + execution.blocked + execution.cancelPending > 0;
  const priorities: HomeRailCardId[] = [];
  if (pin && (pin !== "resume" || resume)) priorities.push(pin);
  if (transition?.imminent) priorities.push("transition");
  if (resume) priorities.push("resume");
  if (setupAvailable) priorities.push("setup");
  if (reducedCapacity) priorities.push("capacity");
  if (transition?.timing === "recent") priorities.push("transition");
  if (workNeedsAttention) priorities.push("work");
  if (journey?.status === "active") priorities.push("journey");
  priorities.push("transition", "journey", "work");
  return [...new Set(priorities)];
}
