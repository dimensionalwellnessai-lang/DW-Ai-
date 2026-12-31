import { isTerminal, type TransitionItem, type TransitionView } from "@shared/transitions";
import type { JourneyView } from "@shared/transformation";
import type { ExecutionSummary } from "@shared/execution";
import { guidedActivityFinished, type TogetherWorkspaceState } from "@shared/together";

export const railIds = ["transition","journey","resume","work"] as const;
export type RailId = typeof railIds[number];
type HomeRailCardId = RailId | "setup" | "capacity";
export const railLabels:Record<RailId,string> = {transition:"Now & next",journey:"Becoming Me",resume:"Resume with DW",work:"DW’s work"};
export function validRailPin(value:unknown):value is RailId {
  return railIds.includes(value as RailId);
}
export function resumeActivity(record: TogetherWorkspaceState | undefined) {
  const session = record?.session;
  if (session && !guidedActivityFinished(session)) return session;
  return record?.savedActivities?.find(item => !item.finished) ?? null;
}

export function hasSavedSession(record: TogetherWorkspaceState | undefined) {
  return resumeActivity(record) !== null;
}

export function workAwaitingAttention(work?: ExecutionSummary): number {
  if (!work || work.unknown) return 0;
  return work.awaitingApproval + work.needsReview + work.needsRevision + work.blocked + work.cancelPending;
}

export function homeTransition(view: TransitionView, now: number): {
  item: TransitionItem;
  timing: "now" | "next" | "recent";
  imminent: boolean;
} | null {
  const actionable = (item: TransitionItem | null): item is TransitionItem =>
    !!item && Number.isFinite(Date.parse(item.start)) && !isTerminal(item.record.status);
  const items = [view.now, view.next, view.recent].filter(actionable);
  const endTime = (item: TransitionItem) => Date.parse(item.end ?? item.start);
  const current = items.find(item => Date.parse(item.start) <= now && endTime(item) > now);
  if (current) return { item: current, timing: "now", imminent: true };
  const next = items.find(item => Date.parse(item.start) > now);
  if (next && Date.parse(next.start) <= now + view.preferences.leadMinutes * 60_000) {
    return { item: next, timing: "next", imminent: true };
  }
  const recent = items.filter(item => endTime(item) <= now && endTime(item) >= now - 12 * 60 * 60_000)
    .sort((left, right) => endTime(right) - endTime(left))[0];
  if (recent) return { item: recent, timing: "recent", imminent: false };
  if (next) return { item: next, timing: "next", imminent: false };
  return null;
}
/** Contextual ordering, not a new plan or permission to act.
 * An explicit user pin overrides the default ranking. An
 * unverified source contributes no urgency or completed-work claim. */
export function rankHomeRail(input:{
  now:number; transitions?:TransitionView; journey?:JourneyView|null;
  execution?:ExecutionSummary; session?:TogetherWorkspaceState; pin?:RailId|null;
  reducedCapacity?:boolean; setupAvailable?:boolean;
}):HomeRailCardId[] {
  const { now, transitions, journey, execution, session, pin, reducedCapacity, setupAvailable } = input;
  const transition = transitions ? homeTransition(transitions, now) : null;
  const resume = hasSavedSession(session);
  const workNeedsAttention = workAwaitingAttention(execution) > 0;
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
