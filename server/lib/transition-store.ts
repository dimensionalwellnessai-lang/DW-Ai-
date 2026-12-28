import { pool } from "../db";
import { storage } from "../storage";
import {
  applyTransition, blankRecord, buildTransitionView, collectOccurrences, makeOccurrence,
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
  await pool.query(`INSERT INTO adaptive_transition_preferences(user_id, enabled, time_zone)
    VALUES ($1,$2,$3) ON CONFLICT(user_id) DO UPDATE SET enabled=EXCLUDED.enabled,time_zone=EXCLUDED.time_zone,updated_at=NOW()`,
    [userId, enabled, timeZone]);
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
export async function fetchTransitionView(userId: string, now = new Date()): Promise<TransitionView> {
  const [tasks, events, records, preferences] = await Promise.all([
    storage.getTasks(userId), storage.getCalendarEvents(userId), readTransitionRecords(userId), readTransitionPreferences(userId),
  ]);
  return buildTransitionView(tasks, events, records, preferences, now);
}

export class TransitionConflict extends Error {
  readonly code: 404 | 409 | 400;
  constructor(message: string, code: 404 | 409 | 400 = 409) { super(message); this.code = code; }
}
export async function recordTransition(userId: string, key: string, revision: number, action: TransitionAction, note?: string): Promise<TransitionRecord> {
  // Validate against authoritative, user-scoped current sources. The key
  // includes the exact scheduled start/end, invalidating stale notifications.
  const [tasks, events] = await Promise.all([storage.getTasks(userId), storage.getCalendarEvents(userId)]);
  const item = collectOccurrences(tasks, events).items.find(i => i.key === key);
  if (!item && action !== "clear_note" && action !== "save_note") throw new TransitionConflict("This activity has changed or is unavailable. Refresh your plan.", 404);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (item) {
      // Revalidate the precise current source under a lock before writing.
      const result = item.kind === "task"
        ? await client.query<{ title: string; start: string; end: string | null; is_completed: boolean; status: string | null }>(
            "SELECT title,scheduled_start AS start,scheduled_end AS end,is_completed,status FROM tasks WHERE id=$1 AND user_id=$2 FOR SHARE", [item.sourceId,userId])
        : await client.query<{ title: string; start: string; end: string | null; is_completed: boolean; status: string | null }>(
            "SELECT title,start_time AS start,end_time AS end,false AS is_completed,NULL AS status FROM calendar_events WHERE id=$1 AND user_id=$2 FOR SHARE", [item.sourceId,userId]);
      const source = result.rows[0];
      if (!source || source.is_completed || source.status === "completed" || source.status === "cancelled" ||
          makeOccurrence(item.kind,item.sourceId,source.title,source.start,source.end)?.key !== key) {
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
