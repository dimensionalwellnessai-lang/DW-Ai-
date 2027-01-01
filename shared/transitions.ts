import { agendaFor, calendarOccurrenceSource, isCycleAllDayEvent, isCycleTaskMirror, isValidTimedCalendarMirror, mirroredScheduleBlockIds, occurrences, scheduledInstant, type CycleBlock } from "./operating-cycle";
import type { SupportPreference } from "./recovery";
import { guidedCalendarKey, type GuidedCalendarSource } from "./guided-calendar-outcome";
import { calendarOccurrenceOverrides } from "./calendar-occurrence";
// Deterministic, provider-free transition policy. The schedule is not evidence
// that the user is doing any activity. Only explicit actions record outcomes.
export const transitionStatuses = ["pending", "preparing", "ready", "started", "completed", "partial", "skipped", "rest"] as const;
export type TransitionStatus = typeof transitionStatuses[number];
export const transitionActions = ["prepare", "ready", "start", "complete", "partial", "skip", "rest", "save_note", "clear_note"] as const;
export type TransitionAction = typeof transitionActions[number];
export type SourceKind = "task" | "event" | "routine";
export type TimedTask = { id: string; title: string; scheduledStart?: string | null; scheduledEnd?: string | null; isCompleted?: boolean | null; status?: string | null };
export type TimedEvent = { external?: boolean; allDay?: boolean; id: string; title: string; startTime: string; endTime: string; eventType?: string | null; linkedType?: string | null; linkedId?: string | null; isRecurring?: boolean | null; recurrenceRule?: string | null; recurrenceEndDate?: string | null; linkedRoute?: string | null; linkedMeta?: unknown };
export type Occurrence = { key: string; kind: SourceKind; sourceId: string; title: string; start: string; end: string | null; recurring: boolean; external?: boolean; reminderTaskId?: string; calendarSource?: GuidedCalendarSource };
export type TransitionRecord = { key: string; status: TransitionStatus; note: string | null; revision: number };
export type TransitionItem = Occurrence & { record: TransitionRecord; conflicts: number };
export type TransitionPreferences = { enabled: boolean; timeZone: string | null; leadMinutes: number; notificationsEnabled: boolean };
export type TransitionReminderState = { preferences: TransitionPreferences; states: Record<string, TransitionStatus> };
export type TransitionView = { preferences: TransitionPreferences; now: TransitionItem | null; next: TransitionItem | null; recent: TransitionItem | null; lastReported: TransitionItem | null; savedNotes: TransitionRecord[]; excluded: number; asOf: string; support?:Pick<SupportPreference,"cue"|"feedback"> };
const TERMINAL = new Set<TransitionStatus>(["completed", "partial", "skipped", "rest"]);
export const isTerminal = (status: TransitionStatus) => TERMINAL.has(status);

export function validTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 100 || !value) return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: value }); return true; } catch { return false; }
}
export function instant(value?: string | null): string | null {
  const ms = scheduledInstant(value);
  return ms === null ? null : new Date(ms).toISOString();
}
export function occurrenceKey(kind: SourceKind, id: string, start: string, end: string | null): string {
  return JSON.stringify([kind, id, start, end]);
}
export function makeOccurrence(kind: SourceKind, sourceId: string, title: string, startValue?: string | null, endValue?: string | null, recurring = false): Occurrence | null {
  const start = instant(startValue), end = instant(endValue);
  if (!start || (endValue != null && !end) || (end && end <= start)) return null;
  return { key: occurrenceKey(kind, sourceId, start, end), kind, sourceId, title, start, end, recurring };
}
export type OccurrenceWindow = { start: number; end: number; timezone: string; blocks?: CycleBlock[] };
export function transitionWindow(now: number, timezone: string, blocks?: CycleBlock[]): OccurrenceWindow {
  return { start: now - 14 * 86400000, end: now + 14 * 86400000, timezone, blocks };
}
export function collectOccurrences(tasks: TimedTask[], events: TimedEvent[], window?: OccurrenceWindow): { items: Occurrence[]; excluded: number } {
  const items: Occurrence[] = [];
  const linked = new Set<string>();
  let excluded = 0;
  const tasksById = new Map(tasks.map(t => [t.id, t]));
  for (const event of events) {
    if (event.linkedMeta && typeof event.linkedMeta === "object" && "journeyBookingReleased" in event.linkedMeta && event.linkedMeta.journeyBookingReleased === true) continue;
    const base = makeOccurrence("event", event.id, event.title, event.startTime, event.endTime, !!event.isRecurring);
    if (!base) { excluded++; continue; }
    const task = event.linkedType === "task" && event.linkedId ? tasksById.get(event.linkedId) : undefined;
    const mirror = task && isCycleTaskMirror(event) && isValidTimedCalendarMirror(event, window?.timezone ?? "UTC");
    if (task && mirror) linked.add(task.id);
    // Use the same recurrence and DST logic as Today and slot availability.
    const expanded = event.isRecurring && window ? occurrences(event, window.start, window.end, window.timezone) : null;
    if (expanded?.uncertain) excluded++;
    const anchorOverride = !window && event.isRecurring ? calendarOccurrenceOverrides(event.linkedMeta).get(base.start) : undefined;
    if (anchorOverride?.kind === "cancelled") continue;
    const defaultInstance = { start: Date.parse(base.start), end: Date.parse(base.end!), originalStart: Date.parse(base.start),
      originalEnd: Date.parse(base.end!), details: anchorOverride?.details };
    if (anchorOverride?.kind === "edited") {
      defaultInstance.start = Date.parse(anchorOverride.details.startTime);
      defaultInstance.end = Date.parse(anchorOverride.details.endTime);
      defaultInstance.originalEnd = Date.parse(anchorOverride.originalEnd);
    }
    for (const instance of expanded?.instances ?? [defaultInstance]) {
      if (instance.details?.isAllDay ?? isCycleAllDayEvent(event)) continue;
      const original = new Date(instance.originalStart).toISOString();
      const item = makeOccurrence("event", event.id, instance.details?.title ?? event.title,
        new Date(instance.start).toISOString(), new Date(instance.end).toISOString(), !!event.isRecurring);
      if (!item) continue;
      item.key = occurrenceKey("event", event.id, original, new Date(instance.originalEnd).toISOString());
      if(event.external)item.external=true;
      if (task?.isCompleted || task?.status === "completed" || task?.status === "done" || task?.status === "cancelled") continue;
      if (task && !event.external && ((!expanded?.uncertain && instant(task.scheduledStart) === item.start) || (mirror && !event.isRecurring))) {
        linked.add(task.id);
        item.reminderTaskId = task.id;
      }
      const source = calendarOccurrenceSource(event, original, window?.timezone);
      if (source) item.calendarSource = source;
      items.push(item);
    }
  }
  for (const task of tasks) {
    if (task.isCompleted || task.status === "completed" || task.status === "done" || task.status === "cancelled" || linked.has(task.id)) continue;
    if (!task.scheduledStart) continue;
    const item = makeOccurrence("task", task.id, task.title, task.scheduledStart, task.scheduledEnd);
    if (!item) { excluded++; continue; }
    items.push(item);
  }
  if (window?.blocks?.length) {
    const mirroredRoutines = mirroredScheduleBlockIds(events, window.timezone);
    const blocks = window.blocks.filter(block => !mirroredRoutines.has(block.id));
    const projection = agendaFor({ tasks: [], events: [], blocks }, window.start, window.end, window.timezone);
    excluded += projection.uncertain.length;
    for (const entry of projection.items) {
      const id = entry.scheduleBlockId;
      const item = id && makeOccurrence("routine", id, entry.title, entry.start, entry.end, true);
      if (item) items.push(item);
    }
  }
  return { items: items.sort((a,b) => a.start.localeCompare(b.start) || a.key.localeCompare(b.key)), excluded };
}
// An undated legacy reminder ID is fine for a one-off, but not for a series:
// skipping Tuesday must not silence Wednesday. Routines use the generic event
// reminder category (no calendar event ID is sent in adaptive push payloads).
export function reminderIdentity(item: Occurrence): { id: string; kind: "task" | "event" } {
  if (item.reminderTaskId) return { id: "task:" + item.reminderTaskId, kind: "task" };
  const kind = item.kind === "task" ? "task" : "event";
  const source = item.kind === "routine" ? "routine:" + item.sourceId : item.sourceId;
  return { id: kind + ":" + source + (item.recurring ? ":" + Date.parse(item.start) : ""), kind };
}
export function reminderOccurrences(tasks: TimedTask[], events: TimedEvent[], states: ReadonlyMap<string, TransitionStatus>, window?: OccurrenceWindow) {
  return collectOccurrences(tasks, events, window).items.filter(item => {
    if(item.external)return false; // external calendar owns its reminders
    const status = states.get(item.key);
    return !status || !isTerminal(status);
  });
}
export function blankRecord(key: string): TransitionRecord {
  return { key, status: "pending", note: null, revision: 0 };
}
export function applyTransition(record: TransitionRecord, action: TransitionAction, note?: string): TransitionRecord | null {
  if (action === "save_note" || action === "clear_note") {
    const nextNote = action === "clear_note" ? null : note?.trim();
    if (nextNote === undefined || (nextNote !== null && (!nextNote || nextNote.length > 500))) return null;
    return nextNote === record.note ? record : { ...record, note: nextNote, revision: record.revision + 1 };
  }
  const requested: TransitionStatus = ({ prepare: "preparing", ready: "ready", start: "started", complete: "completed", partial: "partial", skip: "skipped", rest: "rest" } as const)[action];
  if (record.status === requested) return record;
  if (isTerminal(record.status)) return null;
  if (requested === "preparing" && record.status !== "pending") return null;
  if (requested === "ready" && !["pending", "preparing"].includes(record.status)) return null;
  return { ...record, status: requested, revision: record.revision + 1 };
}
export function buildTransitionView(tasks: TimedTask[], events: TimedEvent[], records: TransitionRecord[], preferences: TransitionPreferences, now: Date, blocks?: CycleBlock[], completedGuided = new Set<string>()): TransitionView {
  const { items, excluded } = collectOccurrences(tasks, events, preferences.timeZone ? transitionWindow(now.getTime(), preferences.timeZone, blocks) : undefined);
  const at = now.toISOString();
  const states = new Map(records.map(r => [r.key, r]));
  const decorated = items.map(item => {
    const end = item.end || item.start;
    const conflicts = items.filter(other => other.key !== item.key && other.end && item.end && other.start < end && other.end > item.start).length;
    return { ...item, conflicts, record: states.get(item.key) || blankRecord(item.key) };
  });
  const unresolved = decorated.filter(item => !isTerminal(item.record.status) && !isGuidedComplete(item, completedGuided));
  const current = unresolved.find(item => item.start <= at && !!item.end && item.end > at) || null;
  // Never treat elapsed time as completion; a recent elapsed activity is
  // labeled as awaiting outcome, not assumed missed or performed.
  const recent = unresolved.filter(item => (item.end || item.start) <= at && Date.parse(item.end || item.start) >= now.getTime() - 12 * 3600000).at(-1) || null;
  const next = unresolved.find(item => item.start > at) || null;
  const lastReported = decorated.filter(item => isTerminal(item.record.status)).at(-1) || null;
  return { preferences, now: current, next, recent, lastReported, savedNotes: records.filter(record => !!record.note), excluded, asOf: at };
}
export function isGuidedComplete(item: Occurrence, completed: ReadonlySet<string>) {
  return item.kind === "event" && !item.external && completed.has(guidedCalendarKey(item.calendarSource ?? {
    eventId: item.sourceId,
    occurrenceStart: item.recurring ? item.start : null,
  }));
}
export function localMinutes(when: Date, zone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(when);
  return Number(parts.find(p => p.type === "hour")?.value) * 60 + Number(parts.find(p => p.type === "minute")?.value);
}
export function inQuietHours(when: Date, zone: string, enabled: boolean, from: string | null, to: string | null): boolean {
  if (!enabled) return false;
  const parse = (s: string | null, fallback: number) => {
    if (!s || !/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) return fallback;
    const [h,m] = s.split(":").map(Number);
    return h * 60 + m;
  };
  const minute = localMinutes(when, zone), start = parse(from, 1320), end = parse(to, 480);
  return start === end ? false : start < end ? minute >= start && minute < end : minute >= start || minute < end;
}
export function transitionChatUrl(): string {
  return "/talk?prefill=" + encodeURIComponent("Help me transition to my next scheduled activity.");
}
export function isTransitionHelp(message: string): boolean {
  return /^(?:help me transition to my next scheduled activity|what(?:'s| is) my next scheduled activity|what should i do next on my schedule)\s*[.!?]?$/i.test(message.trim());
}
