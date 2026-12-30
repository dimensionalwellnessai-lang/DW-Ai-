import { serverCalendarInfo } from "./life-calendar-sync";
import { readSupport } from "./recovery-cycle";
import { pool, db } from "../db";
import { adaptiveTransitionPreferences, guidedCalendarReports } from "@shared/schema";
import { and, eq } from "drizzle-orm";
import { lockLifeSettings, synchronizeLifeTimezone } from "./life-timezone";
import { readLifeOs } from "./life-os-store";
import { externalEvents,type LifeOsProfile } from "@shared/life-os";
import { storage } from "../storage";
import { resolveCalendarOccurrence } from "@shared/operating-cycle";
import {
  applyTransition, blankRecord, buildTransitionView, collectOccurrences, transitionWindow,
  validTimeZone, type TransitionAction, type TransitionPreferences, type TransitionRecord,
  type TransitionStatus, type TransitionView,
} from "../../shared/transitions";

type RecordRow = { occurrence_key: string; status: TransitionStatus; note: string | null; revision: number };
const fromRow = (row: RecordRow): TransitionRecord => ({ key: row.occurrence_key, status: row.status, note: row.note, revision: row.revision });
export async function readTransitionPreferences(userId: string): Promise<TransitionPreferences> {
  const { rows } = await pool.query<{ enabled: boolean | null; time_zone: string | null; pre_task_minutes: number | null; accountability_enabled: boolean | null; pre_task_enabled: boolean | null }>(
    `SELECT p.enabled, p.time_zone, n.pre_task_minutes, n.accountability_enabled, n.pre_task_enabled
     FROM users u LEFT JOIN adaptive_transition_preferences p ON p.user_id = u.id
     LEFT JOIN notification_preferences n ON n.user_id = u.id WHERE u.id = $1`, [userId]);
  const row = rows[0];
  if (!row) throw new Error("Account unavailable");
  const zone = validTimeZone(row.time_zone) ? row.time_zone : null;
  return { enabled: !!row.enabled && !!zone, timeZone: zone, leadMinutes: Math.min(1440, Math.max(0, row.pre_task_minutes ?? 15)), notificationsEnabled: !!row.accountability_enabled && !!row.pre_task_enabled };
}
export async function setTransitionPreferences(userId: string, enabled: boolean, timeZone: string) {
  if (!validTimeZone(timeZone)) throw new Error("Invalid time zone");
  await db.transaction(async tx => {
    await lockLifeSettings(tx,userId);
    // Acquire the cycle row before the transition row, as in cycle settings.
    await synchronizeLifeTimezone(tx,userId,timeZone);
    await tx.insert(adaptiveTransitionPreferences).values({userId,enabled,timeZone}).onConflictDoUpdate({
      target:adaptiveTransitionPreferences.userId,set:{enabled,timeZone,updatedAt:new Date()}
    });
  });
  return readTransitionPreferences(userId);
}
export async function readTransitionStates(userId: string): Promise<Map<string, TransitionStatus>> {
  const result = await pool.query<{occurrence_key:string;status:TransitionStatus}>("SELECT occurrence_key,status FROM adaptive_transition_records WHERE user_id=$1", [userId]);
  return new Map(result.rows.map(r => [r.occurrence_key, r.status]));
}
export async function readTransitionRecords(userId: string): Promise<TransitionRecord[]> {
  const result = await pool.query<RecordRow>("SELECT occurrence_key,status,note,revision FROM adaptive_transition_records WHERE user_id=$1", [userId]);
  return result.rows.map(fromRow);
}
export async function readCompletedGuidedCalendarKeys(userId: string): Promise<Set<string>> {
  const completed = await db.select({ key: guidedCalendarReports.occurrenceKey }).from(guidedCalendarReports).where(and(
    eq(guidedCalendarReports.userId, userId),
    eq(guidedCalendarReports.status, "completed"),
  ));
  return new Set(completed.map(row => row.key));
}
export async function fetchTransitionView(userId: string, now = new Date()): Promise<TransitionView> {
  const [tasks, events, records, preferences, blocks, personal,support,completed] = await Promise.all([
    storage.getTasks(userId), storage.getCalendarEvents(userId), readTransitionRecords(userId), readTransitionPreferences(userId), storage.getScheduleBlocks(userId), readLifeOs(userId),readSupport(userId),readCompletedGuidedCalendarKeys(userId),
  ]);
  return {...buildTransitionView(tasks,[...events,...(serverCalendarInfo(personal,now.getTime())?.stale?[]:externalEvents(personal,events,tasks,true))],records,preferences,now,blocks,completed),...(support.revision?{support:{cue:support.cue,feedback:support.feedback}}:{})};
}

export class TransitionConflict extends Error {
  readonly code: 404 | 409 | 400;
  constructor(message: string, code: 404 | 409 | 400 = 409) { super(message); this.code = code; }
}
export async function recordTransition(userId: string, key: string, revision: number, action: TransitionAction, note?: string, routineTimezone?: string): Promise<TransitionRecord> {
  // Validate against authoritative, user-scoped current sources. A moved
  // series occurrence keeps its original key and resolves at its current time.
  const [tasks, events, preferences, blocks,personal] = await Promise.all([storage.getTasks(userId), storage.getCalendarEvents(userId), readTransitionPreferences(userId), storage.getScheduleBlocks(userId),readLifeOs(userId)]);
  const timezone = routineTimezone ?? preferences.timeZone;
  let start = NaN;
  let kind: unknown;
  try {
    const [sourceKind, id, originalStart] = JSON.parse(key);
    kind = sourceKind;
    const event = kind === "event" && events.find(event => event.id === id);
    const selected = event && preferences.timeZone && resolveCalendarOccurrence(event, originalStart, preferences.timeZone);
    start = Date.parse(selected ? selected.startTime : originalStart);
  } catch { /* invalid key */ }
  if (routineTimezone && (kind !== "routine" || action !== "complete" || !validTimeZone(routineTimezone))) {
    throw new TransitionConflict("Choose an exact routine occurrence.", 400);
  }
  const window = timezone && Number.isFinite(start) ? transitionWindow(start, timezone, blocks) : undefined;
  const item = collectOccurrences(tasks,[...events,...(serverCalendarInfo(personal)?.stale?[]:externalEvents(personal,events,tasks,true))],window).items.find(i => i.key === key);
  if (!item && action !== "clear_note" && action !== "save_note") throw new TransitionConflict("This activity has changed or is unavailable. Refresh your plan.", 404);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (item) {
      // Revalidate the precise current source under a lock before writing.
      const [lockedTasks, lockedEvents, lockedBlocks] = await Promise.all([
        client.query<import("../../shared/transitions").TimedTask>('SELECT id,title,scheduled_start AS "scheduledStart",scheduled_end AS "scheduledEnd",is_completed AS "isCompleted",status FROM tasks WHERE user_id=$1 FOR SHARE',[userId]),
        client.query<import("../../shared/transitions").TimedEvent>('SELECT id,title,start_time AS "startTime",end_time AS "endTime",event_type AS "eventType",linked_type AS "linkedType",linked_id AS "linkedId",linked_route AS "linkedRoute",linked_meta AS "linkedMeta",is_recurring AS "isRecurring",recurrence_rule AS "recurrenceRule",recurrence_end_date AS "recurrenceEndDate" FROM calendar_events WHERE user_id=$1 FOR SHARE',[userId]),
        client.query<import("../../shared/operating-cycle").CycleBlock>('SELECT id,title,day_of_week AS "dayOfWeek",start_time AS "startTime",end_time AS "endTime" FROM schedule_blocks WHERE user_id=$1 FOR SHARE',[userId]),
      ]);
      const lockedWindow = window ? { ...window, blocks: lockedBlocks.rows } : undefined;
      const lockedProfile=await client.query<LifeOsProfile>('SELECT revision,bundle,outcomes,calendar_sync AS "calendarSync" FROM life_os_profiles WHERE user_id=$1 FOR SHARE',[userId]);
      const p=lockedProfile.rows[0];
      const combined=[...lockedEvents.rows,...(serverCalendarInfo(p)?.stale?[]:externalEvents(p,lockedEvents.rows,lockedTasks.rows,true))];
      if (!collectOccurrences(lockedTasks.rows,combined,lockedWindow).items.some(i => i.key === key)) {
        throw new TransitionConflict("This activity changed. Refresh your plan.");
      }
    }
    const result = await client.query<RecordRow>("SELECT occurrence_key,status,note,revision FROM adaptive_transition_records WHERE user_id=$1 AND occurrence_key=$2 FOR UPDATE",[userId,key]);
    const existing = result.rows[0];
    // A note from an old/deleted event is editable by its owner only; do not
    // allow arbitrary keys to create orphan notes.
    if (!item && !existing) throw new TransitionConflict("Activity not found.", 404);
    const current = existing ? fromRow(existing) : blankRecord(key);
    const next = applyTransition(current,action,note);
    if (!next) throw new TransitionConflict("That transition is no longer available. Refresh and choose a valid action.");
    // Identical retries return the existing receipt, but stale conflicting
    // requests cannot overwrite a newer action.
    if (next === current) { await client.query("COMMIT"); return current; }
    if (current.revision !== revision) throw new TransitionConflict("Your plan changed on another device. Refresh and try again.");
    if (existing) {
      await client.query("UPDATE adaptive_transition_records SET status=$3,note=$4,revision=$5,updated_at=NOW() WHERE user_id=$1 AND occurrence_key=$2 AND revision=$6",[userId,key,next.status,next.note,next.revision,revision]);
    } else {
      const inserted = await client.query("INSERT INTO adaptive_transition_records(user_id,occurrence_key,status,note,revision) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING revision",[userId,key,next.status,next.note,next.revision]);
      if (!inserted.rowCount) throw new TransitionConflict("Your plan changed on another device. Refresh and try again.");
    }
    await client.query("COMMIT");
    return next;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally { client.release(); }
}
