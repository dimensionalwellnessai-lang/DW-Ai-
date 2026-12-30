import { guidedCalendarKey, guidedCalendarSource, readGuidedCalendarKey, type GuidedCalendarReport, type GuidedCalendarSource, type GuidedCalendarStatus } from "./guided-calendar-outcome";
import { calendarOccurrenceOverrides, type CalendarOccurrenceDetails, type CalendarOccurrenceOverride } from "./calendar-occurrence";
/** DW's zero-provider operating cycle: project the existing life system into a
 * reviewable agenda and next-action proposals, without inventing user facts.
 * The server revalidates every scheduled action against current persisted data.
 */
export type CycleSourceKind = "goal" | "project" | "life_project" | "insight";
export type SourceRef = { kind: CycleSourceKind; id: string };
export type CycleSource = SourceRef & {
  title: string;
  description: string | null;
  proposal: string;
  instructions: string;
  state: "ready" | "in_progress" | "review";
  openCount: number;
  completedCount: number;
};
export type CycleTask = {
  id: string;
  title: string;
  description?: string | null;
  isCompleted?: boolean | null;
  status?: string | null;
  goalId?: string | null;
  projectId?: string | null;
  dueDate?: string | null;
  scheduledStart?: string | null;
  scheduledEnd?: string | null;
};
export type CycleEvent = {
  external?: boolean;
  allDay?: boolean;
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  eventType?: string | null;
  isRecurring?: boolean | null;
  recurrenceRule?: string | null;
  recurrenceEndDate?: string | null;
  linkedType?: string | null;
  linkedId?: string | null;
  linkedMeta?: unknown;
  linkedRoute?: string | null;
  description?: string | null;
};
export type CycleBlock = {
  id: string;
  title: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};
export type CycleAgendaItem = {
  id: string;
  title: string;
  description?: string | null;
  start: string;
  end: string;
  kind: "event" | "task" | "routine";
  external?: boolean;
  allDay?: boolean;
  taskId?: string;
  taskCompleted?: boolean;
  /** Existing legacy link to a directly editable Calendar record. */
  calendarEventId?: string;
  /** Owned Calendar occurrence, including exact generated series instances. */
  calendarSource?: GuidedCalendarSource;
  scheduleBlockId?: string;
  routineTransition?: { status: import("./transitions").TransitionStatus; revision: number };
  eventType?: string;
  guidedStatus?: GuidedCalendarStatus;
  completed?: boolean;
};
export type CycleInput = {
  profile?: { generatedDirection?: string | null; currentCapacity?: string | null } | null;
  pillars: Array<{ pillarId: string; level: string; enabled?: boolean | null; content?: unknown }>;
  goals: Array<{
    id: string;
    title: string;
    description?: string | null;
    isActive?: boolean | null;
    progress?: number | null;
    targetValue?: number | null;
  }>;
  projects: Array<{
    id: string;
    name: string;
    description?: string | null;
    isActive?: boolean | null;
    status?: string | null;
  }>;
  lifeProjects: Array<{
    id: string;
    name: string;
    description?: string | null;
    status?: string | null;
    nextAction?: string | null;
  }>;
  guidedCalendarReports?: GuidedCalendarReport[];
  /** Owned plan workspace milestones, joined through the existing projects table. */
  milestones?: Array<{ id: string; projectId: string; title: string; dueDate: Date | string | null; doneAt: Date | string | null }>;
  routines?: Array<{ id: string; name: string; steps?: unknown; isActive?: boolean | null }>;
  insights: Array<{ id: string; title: string; summary: string }>;
  followups: Array<{
    id: string;
    prompt: string;
    status?: string | null;
    snoozedUntil?: Date | string | null;
  }>;
  habits: Array<{
    id: string;
    title: string;
    frequency?: string | null;
    isActive?: boolean | null;
    streak?: number | null;
  }>;
  habitLogs: Array<{ habitId: string; completedAt: Date | string | null }>;
  tasks: CycleTask[];
  events: CycleEvent[];
  blocks: CycleBlock[];
  externalCalendar?: {capturedAt:string;coverageStart:string;coverageEnd:string;stale:boolean;sources:string[];eventCount:number;assistantOnly:number;live?:boolean};
};
export type ScheduleRequest = SourceRef & {
  requestId: string;
  title: string;
  instructions: string;
  start: string;
  end: string;
  timezone: string;
};
export type CycleSnapshot = ReturnType<typeof buildOperatingCycle>;
export type CycleAgendaInput = Pick<CycleInput, "events" | "tasks" | "blocks" | "externalCalendar" | "guidedCalendarReports">;
export type CycleAgendaView = ReturnType<typeof agendaFor> & {
  date: string;
  timezone: string;
  days?: number;
  calendar: NonNullable<CycleInput["externalCalendar"]> | null;
};
export const MAX_AGENDA_DAYS = 42;

const DAY = 86_400_000;
const weekdays = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const sourceKinds = new Set<string>(["goal", "project", "life_project", "insight"]);
const formatterCache = new Map<string, Intl.DateTimeFormat>();
export function isTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
function parts(ms: number, timezone: string) {
  let format = formatterCache.get(timezone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    if (formatterCache.size >= 32) formatterCache.clear();
    formatterCache.set(timezone, format);
  }
  const p = Object.fromEntries(format.formatToParts(ms).map((x) => [x.type, Number(x.value)]));
  return { y: p.year, m: p.month, d: p.day, h: p.hour, min: p.minute, s: p.second };
}
function wallDay(ms: number, timezone: string) {
  const p = parts(ms, timezone);
  return Date.UTC(p.y, p.m - 1, p.d);
}
function toInstant(
  day: number,
  hours: number,
  minutes: number,
  seconds: number,
  zone: string
): number | null {
  const wanted = day + (hours * 3600 + minutes * 60 + seconds) * 1000;
  let guess = wanted;
  for (let i = 0; i < 4; i++) {
    const p = parts(guess, zone);
    const actual = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s);
    if (actual === wanted) return guess;
    guess += wanted - actual;
  }
  return null; // nonexistent local time (e.g. a DST gap); do not invent it
}
export function dayBounds(now: number, zone: string): [number, number] {
  const day = wallDay(now, zone);
  const start = toInstant(day, 0, 0, 0, zone);
  const end = toInstant(day + DAY, 0, 0, 0, zone);
  if (start == null || end == null) throw new Error("Unable to resolve local day");
  return [start, end];
}
function calendarDayStamp(date: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const day = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(day) && new Date(day).toISOString().slice(0, 10) === date ? day : null;
}
export function localDateMidnight(date:string,zone:string):number {
  const day = calendarDayStamp(date);
  if (day === null || !isTimezone(zone)) throw Error("Invalid local calendar date");
  const instant=toInstant(day,0,0,0,zone);
  if(instant==null)throw Error("Unresolved local calendar date");
  return instant;
}
/** Resolve a local date and 24-hour clock in an explicit time zone. */
export function localDateTime(date: string, time: string, zone: string): number | null {
  const day = calendarDayStamp(date);
  const clock = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d{1,3}))?)?$/.exec(time);
  if (day === null || !clock || !isTimezone(zone)) return null;
  const instant = toInstant(day, Number(clock[1]), Number(clock[2]), Number(clock[3] ?? 0), zone);
  return instant === null ? null : instant + Number((clock[4] ?? "").padEnd(3, "0"));
}
/** The end is the exclusive next local midnight, including DST changes. */
export function agendaDateBounds(date: string, days: number, zone: string): [number, number] {
  if (!Number.isInteger(days) || days < 1 || days > MAX_AGENDA_DAYS) throw Error("Invalid calendar range");
  const start = localDateMidnight(date, zone);
  const endDate = new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
  return [start, localDateMidnight(endDate, zone)];
}
function validTime(s: string | null | undefined): number | null {
  if (!s) return null;
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}
/** Scheduled task instants need an offset to survive a different device zone. */
export function scheduledInstant(value?: string | null): number | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return null;
  return calendarDayStamp(value.slice(0, 10)) === null ? null : validTime(value);
}

export function scheduledTaskRange(startValue?: string | null, endValue?: string | null): [number, number] | null {
  const start = scheduledInstant(startValue);
  if (start === null) return null;
  if (endValue == null) return [start, start];
  const end = scheduledInstant(endValue);
  return end !== null && end > start ? [start, end] : null;
}
function overlaps(a: number, b: number, start: number, end: number) {
  return a < end && b > start;
}
export function isTaskDone(task: CycleTask) {
  return task.status !== "cancelled" && (task.isCompleted === true || task.status === "done" || task.status === "completed");
}
export function isTaskClosed(task: CycleTask) {
  return task.status === "cancelled" || isTaskDone(task);
}
function clock(value: string): [number, number] | null {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value);
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return [+m[1], +m[2]];
}
function toItem(
  id: string,
  title: string,
  start: number,
  end: number,
  kind: CycleAgendaItem["kind"],
  extra: Partial<CycleAgendaItem> = {}
): CycleAgendaItem {
  return {
    id,
    title,
    start: new Date(start).toISOString(),
    end: new Date(end).toISOString(),
    kind,
    ...extra,
  };
}
export function eventSource(event: CycleEvent): SourceRef | null {
  const meta = event.linkedMeta;
  if (!meta || typeof meta !== "object") return null;
  const link = (meta as Record<string, unknown>).operatingCycle;
  if (!link || typeof link !== "object") return null;
  const ref = link as Record<string, unknown>;
  return typeof ref.kind === "string" && sourceKinds.has(ref.kind) && typeof ref.id === "string"
    ? { kind: ref.kind as CycleSourceKind, id: ref.id }
    : null;
}

/** A linked cycle event is a calendar mirror; its task owns reminders. */
export function isCycleTaskMirror(event: CycleEvent): boolean {
  return event.linkedType === "task" && !!event.linkedId && (eventSource(event) !== null || event.linkedRoute === "/my-plan");
}

/** Preserve the creation zone across devices. Existing series without this
 * metadata keep their current viewer-zone behavior. */
function savedRecurrenceTimezone(event: Pick<CycleEvent, "linkedMeta" | "isRecurring">): string | undefined {
  const timezone = (event.linkedMeta as { recurrenceTimezone?: unknown } | null)?.recurrenceTimezone;
  return event.isRecurring && typeof timezone === "string" && isTimezone(timezone) ? timezone : undefined;
}

export function isCycleAllDayEvent(event: Pick<CycleEvent, "allDay" | "eventType" | "linkedMeta">): boolean {
  return event.allDay === true || (event.linkedMeta as { isAllDay?: unknown } | null)?.isAllDay === true ||
    ["all-day", "all_day", "allday"].includes(event.eventType?.toLowerCase() ?? "");
}

export function calendarOccurrenceSource(event: CycleEvent, start: string, timezone?: string): GuidedCalendarSource | undefined {
  if (event.external) return undefined;
  return guidedCalendarSource({ id: event.id, isRecurring: event.isRecurring, startTime: start }, savedRecurrenceTimezone(event) ?? timezone);
}

/** Expands the app's daily, weekly and monthly series. Unsupported rules surface
 * a warning and prevent automatic claims about free time. No provider calls. */
function baseOccurrences(
  event: CycleEvent,
  start: number,
  end: number,
  timezone: string
): { ranges: Array<[number, number]>; uncertain: boolean } {
  const a = validTime(event.startTime),
    b = validTime(event.endTime);
  if (a === null || b === null || b <= a) return { ranges: [], uncertain: true };
  if (!event.isRecurring)
    return { ranges: overlaps(a, b, start, end) ? [[a, b]] : [], uncertain: false };
  if (a >= end) return { ranges: [], uncertain: false };
  const zone = savedRecurrenceTimezone(event) ?? timezone;
  const raw = (event.recurrenceRule || "").trim().replace(/^RRULE:/i, "").toUpperCase();
  const frequencies = ["DAILY", "WEEKLY", "MONTHLY"];
  const rule = frequencies.includes(raw) ? `FREQ=${raw}` : raw;
  const fields: Record<string, string> = Object.create(null);
  for (const segment of rule.split(";").filter(Boolean)) {
    const [key, value, extra] = segment.split("=");
    if (!key || !value || extra !== undefined || Object.hasOwn(fields, key)) {
      return { ranges: overlaps(a, b, start, end) ? [[a, b]] : [], uncertain: true };
    }
    fields[key] = value;
  }
  const interval = fields.INTERVAL ? Number(fields.INTERVAL) : 1;
  const allowed = new Set(["FREQ", "BYDAY", "INTERVAL", "UNTIL", "COUNT"]);
  const days = fields.BYDAY ? fields.BYDAY.split(",") : [];
  const count = fields.COUNT == null ? null : Number(fields.COUNT);
  const unsupported =
    !frequencies.includes(fields.FREQ) ||
    Object.keys(fields).some((k) => !allowed.has(k)) ||
    !Number.isSafeInteger(interval) ||
    interval < 1 ||
    days.some((d) => !weekdays.includes(d)) ||
    (count != null && (!Number.isSafeInteger(count) || count < 1));
  let until = Infinity;
  if (fields.UNTIL) {
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z)?$/.exec(fields.UNTIL);
    if (!m) return { ranges: [], uncertain: true };
    if (m[4]) until = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
    else {
      try { until = agendaDateBounds(`${m[1]}-${m[2]}-${m[3]}`, 1, zone)[1] - 1; }
      catch { return { ranges: [], uncertain: true }; }
    }
  }
  if (event.recurrenceEndDate) {
    try {
      const last = /^\d{4}-\d{2}-\d{2}$/.test(event.recurrenceEndDate)
        ? agendaDateBounds(event.recurrenceEndDate, 1, zone)[1] - 1 : validTime(event.recurrenceEndDate);
      if (last == null) return { ranges: [], uncertain: true };
      until = Math.min(until, last);
    } catch { return { ranges: [], uncertain: true }; }
  }
  if (until < start - (b - a)) return { ranges: [], uncertain: false };
  if (unsupported) return { ranges: overlaps(a, b, start, end) ? [[a, b]] : [], uncertain: true };
  const origin = wallDay(a, zone),
    originParts = parts(a, zone);
  const firstDay = wallDay(start - (b - a), zone),
    lastDay = wallDay(end, zone);
  // COUNT requires enumerating from the origin, but cap work and fail safely.
  const scanStart = count == null ? Math.max(origin, firstDay) : origin;
  if ((lastDay - scanStart) / DAY > 10_000) return { ranges: [], uncertain: true };
  let seen = 0;
  const ranges: Array<[number, number]> = [];
  const originWeekday = new Date(origin).getUTCDay();
  const originMonday = origin - ((originWeekday + 6) % 7) * DAY;
  for (let day = scanStart; day <= lastDay; day += DAY) {
    const elapsed = Math.round((day - origin) / DAY);
    if (elapsed < 0) continue;
    const calendarDay = new Date(day);
    const weekday = calendarDay.getUTCDay();
    const weekIndex = Math.floor((day - originMonday) / (7 * DAY));
    const monthIndex = (calendarDay.getUTCFullYear() - originParts.y) * 12 + calendarDay.getUTCMonth() + 1 - originParts.m;
    const dayMatches = days.length
      ? days.includes(weekdays[weekday])
      : fields.FREQ === "MONTHLY" ? calendarDay.getUTCDate() === originParts.d : fields.FREQ === "DAILY" || weekday === originWeekday;
    const cadenceMatches =
      (fields.FREQ === "MONTHLY" ? monthIndex : fields.FREQ === "DAILY" ? elapsed : weekIndex) % interval === 0;
    if (!dayMatches || !cadenceMatches) continue;
    const second = toInstant(day, originParts.h, originParts.min, originParts.s, zone);
    if (second === null) continue; // Skip a nonexistent local wall time and continue the series.
    const t = second + ((a % 1000 + 1000) % 1000);
    if (t < a || t > until) continue;
    if (count != null && ++seen > count) break;
    if (overlaps(t, t + b - a, start, end)) ranges.push([t, t + b - a]);
  }
  return { ranges, uncertain: false };
}

type CalendarOccurrenceInstance = {
  start: number;
  end: number;
  originalStart: number;
  originalEnd: number;
  details?: CalendarOccurrenceDetails;
};

/** Resolve by the selected slot, independent of the new date of a moved occurrence. */
export function resolveCalendarOccurrence(event: CycleEvent, originalStart: string, timezone: string) {
  if (!event.isRecurring || event.external || !isTimezone(timezone)) return undefined;
  const start = scheduledInstant(originalStart);
  if (start === null) return undefined;
  const identity = new Date(start).toISOString();
  const override = calendarOccurrenceOverrides(event.linkedMeta).get(identity);
  if (override?.kind === "cancelled") return undefined;
  if (override) return {
    originalStart: identity, originalEnd: override.originalEnd, timezone: override.timezone,
    startTime: override.details.startTime, endTime: override.details.endTime, details: override.details, revision: override.revision,
  };
  const zone = savedRecurrenceTimezone(event) ?? timezone;
  const base = baseOccurrences(event, start, start + 1, zone);
  const range = base.ranges.find(([candidate]) => candidate === start);
  if (base.uncertain || !range) return undefined;
  const endTime = new Date(range[1]).toISOString();
  return { originalStart: identity, originalEnd: endTime, timezone: zone, startTime: identity, endTime, details: undefined, revision: 0 };
}

export function occurrences(event: CycleEvent, start: number, end: number, timezone: string) {
  const base = baseOccurrences(event, start, end, timezone);
  const overrides = event.isRecurring && !event.external ? calendarOccurrenceOverrides(event.linkedMeta) : new Map<string, CalendarOccurrenceOverride>();
  const instances: CalendarOccurrenceInstance[] = base.ranges.flatMap(([a, b]) => overrides.has(new Date(a).toISOString())
    ? [] : [{ start: a, end: b, originalStart: a, originalEnd: b }]);
  for (const [identity, override] of overrides) {
    if (override.kind !== "edited") continue;
    const a = Date.parse(override.details.startTime), b = Date.parse(override.details.endTime);
    if (overlaps(a, b, start, end)) instances.push({
      start: a, end: b, originalStart: Date.parse(identity), originalEnd: Date.parse(override.originalEnd), details: override.details,
    });
  }
  return { ranges: instances.map(({ start, end }) => [start, end] as [number, number]), instances, uncertain: base.uncertain };
}

/** A fallback timed item must stay visible if its Calendar mirror cannot
 * supply a valid representation. Check against the same expansion we render. */
export function isValidTimedCalendarMirror(event: CycleEvent, timezone: string): boolean {
  if (event.external || isCycleAllDayEvent(event)) return false;
  const timestamp = /^\d{4}-\d{2}-\d{2}T\S+(?:Z|[+-]\d{2}:\d{2})$/i;
  if (!timestamp.test(event.startTime) || !timestamp.test(event.endTime)) return false;
  const start = validTime(event.startTime), end = validTime(event.endTime);
  if (start === null || end === null || end <= start) return false;
  if (!event.isRecurring) return true;
  const projection = baseOccurrences(event, start, start + MAX_AGENDA_DAYS * DAY, timezone);
  return !projection.uncertain && projection.ranges.length > 0;
}

export function mirroredScheduleBlockIds(events: CycleEvent[], timezone: string): Set<string> {
  return new Set(events.flatMap(event =>
    event.linkedType === "schedule" && event.linkedId && isValidTimedCalendarMirror(event, timezone) ? [event.linkedId] : [],
  ));
}

/** Legacy series receipts refer to their saved anchor. A generated occurrence
 * carries its projection zone and must belong to the current supported series. */
export function isGuidedCalendarOccurrence(event: CycleEvent, source: GuidedCalendarSource): boolean {
  if (event.external || source.eventId !== event.id || (source.timezone && !isTimezone(source.timezone))) return false;
  const anchor = guidedCalendarSource(event);
  if (!event.isRecurring) return anchor?.occurrenceStart === source.occurrenceStart;
  if (!source.occurrenceStart) return false;
  const normalized = scheduledInstant(source.occurrenceStart);
  if (normalized === null) return false;
  const originalStart = new Date(normalized).toISOString();
  if (originalStart !== source.occurrenceStart) return false;
  const override = calendarOccurrenceOverrides(event.linkedMeta).get(originalStart);
  if (override) return override.kind === "edited";
  if (anchor?.occurrenceStart === originalStart) return true; // prior saved anchor sessions
  return !!source.timezone && !!resolveCalendarOccurrence(event, originalStart, source.timezone);
}

export function applyAgendaGuidedReports(
  items: CycleAgendaItem[], reports: Array<Pick<GuidedCalendarReport, "occurrenceKey" | "status">>,
): CycleAgendaItem[] {
  if (!reports.length) return items;
  const outcomes = new Map(reports.map(report => [report.occurrenceKey, report.status]));
  return items.map(item => {
    const guidedStatus = item.calendarSource && outcomes.get(guidedCalendarKey(item.calendarSource));
    if (!guidedStatus) return item;
    return { ...item, guidedStatus, ...(guidedStatus === "completed" ? { completed: true } : {}) };
  });
}

export function agendaFor(
  input: CycleAgendaInput,
  start: number,
  end: number,
  zone: string
) {
  const items: CycleAgendaItem[] = [];
  const uncertain: string[] = [];
  const source=input.externalCalendar;
  if(source&&(source.stale||start<Date.parse(source.coverageStart)||end>Date.parse(source.coverageEnd)))uncertain.push("External calendar snapshot needs refresh; free time is not verified.");
  const tasksById = new Map(input.tasks.map((t) => [t.id, t]));
  const linked = new Set(input.events.flatMap(event =>
    isCycleTaskMirror(event) && event.linkedId && isValidTimedCalendarMirror(event, zone) ? [event.linkedId] : [],
  ));
  for (const event of input.events) {
    const result = occurrences(event, start, end, zone);
    if (result.uncertain) uncertain.push(event.title);
    const task =
      event.linkedType === "task" && event.linkedId ? tasksById.get(event.linkedId) : undefined;
    // A deleted operating-cycle task must not silently appear as incomplete work.
    // Preserve the calendar record, but don't show an unsupported completion control.
    for (const { start: a, end: b, originalStart, details } of result.instances) {
      if (task && !event.external && !result.uncertain && !isCycleAllDayEvent(event)) linked.add(task.id);
      const calendarSource = calendarOccurrenceSource(event, new Date(originalStart).toISOString(), zone);
      const eventType = details ? details.eventType : event.eventType;
      items.push(
        toItem(`${event.id}:${originalStart}`, details?.title ?? event.title, a, b, "event", {
          description: details ? details.description : event.description,
          ...(event.external ? { external: true } : {}), ...((details?.isAllDay ?? isCycleAllDayEvent(event)) ? { allDay: true } : {}),
          ...(!event.external && eventType ? { eventType } : {}),
          ...(calendarSource ? { calendarSource } : {}),
          ...(!event.external && (!event.isRecurring || originalStart === Date.parse(event.startTime)) ? { calendarEventId: event.id } : {}),
          ...(task ? { taskId: task.id, taskCompleted: isTaskDone(task), completed: isTaskDone(task) } : {}),
        })
      );
    }
  }
  for (const task of input.tasks) {
    if (linked.has(task.id)) continue;
    const range = scheduledTaskRange(task.scheduledStart, task.scheduledEnd);
    if (!range) {
      if (task.scheduledStart && !isTaskDone(task)) uncertain.push(task.title);
      continue;
    }
    const [a, b] = range;
    if (a === b ? a >= start && a < end : overlaps(a, b, start, end))
      items.push(
        toItem(task.id, task.title, a, b, "task", {
          taskId: task.id,
          completed: isTaskDone(task),
          description: task.description,
        })
      );
  }
  const firstDay = wallDay(start, zone) - DAY,
    lastDay = wallDay(end, zone);
  const mirroredBlocks = mirroredScheduleBlockIds(input.events, zone);
  for (const block of input.blocks) {
    if (mirroredBlocks.has(block.id)) continue;
    const from = clock(block.startTime),
      to = clock(block.endTime);
    if (!from || !to || block.dayOfWeek < 0 || block.dayOfWeek > 6) {
      uncertain.push(block.title);
      continue;
    }
    for (let day = firstDay; day <= lastDay; day += DAY) {
      if (new Date(day).getUTCDay() !== block.dayOfWeek) continue;
      const a = toInstant(day, from[0], from[1], 0, zone);
      const endDay = to[0] * 60 + to[1] <= from[0] * 60 + from[1] ? day + DAY : day;
      const b = toInstant(endDay, to[0], to[1], 0, zone);
      if (a === null || b === null) {
        uncertain.push(block.title);
        continue;
      }
      if (!overlaps(a, b, start, end)) continue;
      items.push(toItem(`${block.id}:${a}`, block.title, a, b, "routine", { scheduleBlockId: block.id }));
    }
  }
  return {
    items: applyAgendaGuidedReports(items.sort(
      (a, b) => Date.parse(a.start) - Date.parse(b.start) || a.id.localeCompare(b.id)
    ), input.guidedCalendarReports ?? []),
    uncertain: Array.from(new Set(uncertain)),
  };
}
export function activeSources(input: CycleInput): CycleSource[] {
  const candidates: Array<
    SourceRef & { title: string; description?: string | null; nextAction?: string | null }
  > = [
    ...input.goals
      .filter((g) => g.isActive !== false && (g.progress ?? 0) < (g.targetValue ?? 100))
      .map((g) => ({
        kind: "goal" as const,
        id: g.id,
        title: g.title,
        description: g.description,
      })),
    ...input.projects
      .filter((p) => p.isActive !== false && (p.status == null || p.status === "active"))
      .map((p) => ({
        kind: "project" as const,
        id: p.id,
        title: p.name,
        description: p.description,
      })),
    ...input.lifeProjects
      .filter((p) => p.status === "active")
      .map((p) => ({
        kind: "life_project" as const,
        id: p.id,
        title: p.name,
        description: p.description,
        nextAction: p.nextAction,
      })),
    ...input.insights.map((i) => ({
      kind: "insight" as const,
      id: i.id,
      title: i.title,
      description: i.summary,
    })),
  ];
  return candidates.map((source) => {
    const links = new Set(
      input.events
        .filter((e) => {
          const s = eventSource(e);
          return s?.kind === source.kind && s.id === source.id && e.linkedType === "task";
        })
        .map((e) => e.linkedId)
    );
    const related = input.tasks.filter(
      (t) =>
        links.has(t.id) ||
        (source.kind === "goal" && t.goalId === source.id) ||
        (source.kind === "project" && t.projectId === source.id)
    );
    const completedCount = related.filter(isTaskDone).length;
    const openCount = related.filter(t => !isTaskClosed(t)).length;
    const state = openCount ? "in_progress" : completedCount ? "review" : "ready";
    const title = source.title.trim().slice(0, 140);
    const proposal = completedCount
      ? `Review progress on ${title}`
      : source.nextAction?.trim() ||
        (source.kind === "insight"
          ? `Reflect on ${title}`
          : `Choose the next concrete step for ${title}`);
    const instructions = completedCount
      ? "Review the actual outcome, note what worked or blocked progress, and decide whether to continue, adjust or pause. Completing one task does not complete the whole goal."
      : source.nextAction?.trim()
        ? "Work on the saved next action. Record the outcome or blocker; stop at the time you choose."
        : source.kind === "insight"
          ? "Review the saved conversational insight in your own words. Decide whether it is accurate and useful, then choose one practical action or leave it as a reflection."
          : "Define a small, observable outcome. Check what materials or information are needed, then take the first feasible step and record the result.";
    return {
      kind: source.kind,
      id: source.id,
      title: source.title,
      description: source.description ?? null,
      proposal: proposal.slice(0, 200),
      instructions,
      state,
      openCount,
      completedCount,
    };
  });
}
/** A read-only Monday–Sunday local-week projection. A schedule is not an
 * accomplishment. Milestones and habit-day logs have dated evidence; tasks
 * have a saved completion state but no completion timestamp in the schema. */
export function buildPlanWeek(input: CycleInput, now: number, timezone: string) {
  const today = wallDay(now, timezone);
  const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * DAY;
  const date = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const start = localDateMidnight(date(monday), timezone);
  const end = localDateMidnight(date(monday + 7 * DAY), timezone);
  const agenda = agendaFor(input, start, end, timezone);
  const stamp = (value: Date | string | null | undefined) => value == null ? NaN : new Date(value).getTime();
  const inWeek = (value: number) => value >= start && value < end;
  // Filter by existing owner-scoped parent IDs as a second boundary.
  const parents = new Map(input.projects.map(p => [p.id, p]));
  const milestones = (input.milestones ?? []).flatMap(m => {
    const p = parents.get(m.projectId);
    if (!p) return [];
    const due = stamp(m.dueDate), done = stamp(m.doneAt);
    const recorded = Number.isFinite(done) && done <= now;
    const completedThisWeek = recorded && inWeek(done);
    const open = !m.doneAt;
    if (!completedThisWeek && !(open && Number.isFinite(due) && due < end)) return [];
    return [{
      id: m.id, projectId: m.projectId, project: p.name, title: m.title,
      dueDate: Number.isFinite(due) ? new Date(due).toISOString() : null,
      doneAt: completedThisWeek ? new Date(done).toISOString() : null,
      state: completedThisWeek ? "completed" as const : due < now ? "overdue" as const : "due" as const,
    }];
  }).sort((a,b) => (a.state === "completed" ? 1 : 0) - (b.state === "completed" ? 1 : 0) ||
    (a.dueDate ?? a.doneAt ?? "").localeCompare(b.dueDate ?? b.doneAt ?? "") || a.id.localeCompare(b.id));
  const habitIds = new Set(input.habits.map(h => h.id));
  const loggedDays = new Set<string>();
  for (const log of input.habitLogs) {
    const when = stamp(log.completedAt);
    if (habitIds.has(log.habitId) && inWeek(when) && when <= now)
      loggedDays.add(JSON.stringify([log.habitId, date(wallDay(when,timezone))]));
  }
  // Count distinct tasks, never their calendar mirrors or recurring instances.
  const scheduledTasks = new Set(agenda.items.flatMap(i => i.taskId ? [i.taskId] : []));
  const markedDone = input.tasks.filter(t => scheduledTasks.has(t.id) && isTaskDone(t)).length;
  const localEvents = new Map(input.events.filter(event => !event.external).map(event => [event.id, event]));
  const guidedCalendarReports = (input.guidedCalendarReports ?? [])
    .filter(report => inWeek(stamp(report.reportedAt)) && stamp(report.reportedAt) <= now)
    .sort((a, b) => stamp(b.reportedAt) - stamp(a.reportedAt) || a.occurrenceKey.localeCompare(b.occurrenceKey))
    .map(report => {
      const event = localEvents.get(report.eventId);
      const key = readGuidedCalendarKey(report.occurrenceKey);
      const source = key?.eventId === report.eventId ? key : undefined;
      const calendarAvailable = !!event && !!source && isGuidedCalendarOccurrence(event, { ...source, timezone });
      return {
        ...report,
        reportedAt: new Date(stamp(report.reportedAt)).toISOString(),
        localDate: date(wallDay(stamp(report.reportedAt), timezone)),
        occurrenceStart: source?.occurrenceStart ?? null,
        calendarTimezone: event && source?.occurrenceStart && calendarAvailable ? savedRecurrenceTimezone(event) ?? timezone : null,
        calendarAvailable,
      };
    });
  return {
    startDate: date(monday), endDate: date(monday + 6 * DAY),
    scheduledOccurrences: agenda.items.length,
    scheduledTasksMarkedDone: markedDone,
    habitDaysLogged: loggedDays.size,
    milestonesDue: milestones.filter(m => m.state === "due").length,
    milestonesOverdue: milestones.filter(m => m.state === "overdue").length,
    milestonesCompleted: milestones.filter(m => m.state === "completed").length,
    milestones: milestones.slice(0, 30),
    guidedCalendarReports,
    scheduleUncertain: agenda.uncertain.length > 0,
  };
}
export function buildOperatingCycle(input: CycleInput, now: number, timezone: string) {
  const [start, end] = dayBounds(now, timezone);
  const agenda = agendaFor(input, start, end, timezone);
  const sources = activeSources(input);
  const followup =
    input.followups.find(
      (f) =>
        f.status === "pending" ||
        (f.status === "snoozed" && f.snoozedUntil && new Date(f.snoozedUntil).getTime() <= now)
    ) ?? null;
  const next =
    sources.find((s) => s.state === "review" && s.kind !== "insight") ??
    sources.find((s) => s.state === "ready" && s.kind !== "insight") ??
    sources.find((s) => s.state !== "in_progress") ??
    null;
  return {
    generatedAt: new Date(now).toISOString(),
    timezone,
    direction: input.profile?.generatedDirection ?? null,
    capacity: input.profile?.currentCapacity ?? null,
    pillarCount: input.pillars.filter((p) => p.enabled !== false).length,
    agenda: agenda.items,
    week: buildPlanWeek(input, now, timezone),
    totals: {
      activeGoals: input.goals.filter(g => g.isActive !== false && (g.progress ?? 0) < (g.targetValue ?? 100)).length,
      activeProjects: input.projects.filter(p => p.isActive !== false && (p.status ?? "active") === "active").length,
      activeHabits: input.habits.filter(h => h.isActive !== false).length,
    },
    maintenance: input.habits
      .filter((h) => h.isActive !== false)
      .map((h) => ({
        id: h.id,
        title: h.title,
        frequency: h.frequency ?? "daily",
        streak: h.streak ?? 0,
        loggedToday: input.habitLogs.some(
          (l) =>
            l.habitId === h.id &&
            l.completedAt != null &&
            new Date(l.completedAt).getTime() >= start &&
            new Date(l.completedAt).getTime() < end
        ),
      })),
    scheduleWarnings: agenda.uncertain,
    externalCalendar:input.externalCalendar,
    sources,
    next,
    followup: followup ? { id: followup.id, prompt: followup.prompt } : null,
    openTaskCount: input.tasks.filter((t) => !isTaskClosed(t)).length,
    completedTaskCount: input.tasks.filter(isTaskDone).length,
    unscheduledTasks: input.tasks
      .filter((t) => !isTaskClosed(t) && !t.scheduledStart)
      .map((t) => ({ id: t.id, title: t.title })),
    preparation: {
      status: "ready" as const,
      detail:
        "Reconciled saved goals, projects, insights, tasks and in-app schedule. No external work or AI generation was run.",
    },
  };
}
