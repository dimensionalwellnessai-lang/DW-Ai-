import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import {
  buildOperatingCycle,
  agendaDateBounds,
  dayBounds,
  agendaFor,
  isGuidedCalendarOccurrence,
  localDateTime,
  isCycleTaskMirror,
  type CycleInput,
  type ScheduleRequest,
} from "@shared/operating-cycle";
import { planAction, scheduleRequestSchema } from "../lib/operating-cycle-action";
import { collectOccurrences, isGuidedComplete, reminderIdentity } from "@shared/transitions";
import { calendarOccurrenceMetadataKey } from "@shared/calendar-occurrence";
import { guidedCalendarKey } from "@shared/guided-calendar-outcome";
import { chooseSlot } from "@shared/journey";

const now = Date.parse("2026-03-08T16:00:00Z");
const empty = (): CycleInput => ({
  pillars: [],
  goals: [],
  projects: [],
  lifeProjects: [],
  insights: [],
  followups: [],
  tasks: [],
  events: [],
  blocks: [],
  habits: [],
  habitLogs: [],
});
const withGoal = (): CycleInput => ({
  ...empty(),
  goals: [{ id: "g", title: "Practice a skill", isActive: true }],
});
const request = (): ScheduleRequest => ({
  kind: "goal",
  id: "g",
  requestId: randomUUID(),
  title: "Practice for 25 minutes",
  instructions: "Choose a small exercise and note the result.",
  start: "2026-03-08T17:00:00Z",
  end: "2026-03-08T17:25:00Z",
  timezone: "America/Los_Angeles",
});

describe("operating cycle", () => {
  it("does not invent goals or maintenance for a brand-new user", () => {
    const s = buildOperatingCycle(empty(), now, "UTC");
    expect(s.next).toBeNull();
    expect(s.agenda).toEqual([]);
    expect(s.maintenance).toEqual([]);
    expect(s.direction).toBeNull();
  });
  it("builds transformation proposals and displays actual maintenance logs", () => {
    const input = withGoal();
    input.habits = [
      { id: "h", title: "Daily reading", frequency: "daily" },
      { id: "off", title: "Paused", isActive: false },
    ];
    input.habitLogs = [{ habitId: "h", completedAt: "2026-03-08T10:00:00Z" }];
    const s = buildOperatingCycle(input, now, "America/Los_Angeles");
    expect(s.next?.id).toBe("g");
    expect(s.maintenance).toHaveLength(1);
    expect(s.maintenance[0].loggedToday).toBe(true);
    expect(s.openTaskCount).toBe(0);
  });
  it("uses the user's local DST day", () => {
    const [a, b] = dayBounds(now, "America/Los_Angeles");
    expect(new Date(a).toISOString()).toBe("2026-03-08T08:00:00.000Z");
    expect(b - a).toBe(23 * 3600000);
    expect(localDateTime("2026-03-08", "02:30", "America/Los_Angeles")).toBeNull();
    expect(localDateTime("2026-02-30", "12:00", "America/Los_Angeles")).toBeNull();
    expect(localDateTime("2026-03-08", "03:30:30.250", "America/Los_Angeles")).toBe(Date.parse("2026-03-08T10:30:30.250Z"));
  });
  it("deduplicates linked tasks and events and adapts based on recorded completion", () => {
    const input = withGoal(),
      req = request(),
      plan = planAction(input, "u", req, now);
    if (plan.replay) throw new Error("Unexpected replay");
    input.tasks.push({ ...plan.task, id: plan.taskId });
    input.events.push({ ...plan.event, id: plan.eventId });
    expect(isCycleTaskMirror(input.events[0])).toBe(true);
    const active = buildOperatingCycle(input, now, req.timezone);
    expect(active.agenda).toHaveLength(1);
    expect(active.next).toBeNull();
    expect(active.sources[0].state).toBe("in_progress");
    expect(planAction(input, "u", req, now + 86400000).replay).toBe(true);
    expect(() => planAction(input, "u", { ...req, title: "Changed title" }, now)).toThrow(
      /already used/
    );
    input.tasks[0].isCompleted = true;
    const done = buildOperatingCycle(input, now, req.timezone);
    expect(done.agenda[0].completed).toBe(true);
    expect(done.next?.state).toBe("review");
    expect(done.next?.proposal).toMatch(/Review progress/);
    expect(done.completedTaskCount).toBe(1);
  });
  it("rejects unowned or inactive sources, pending work, past times and invalid input", () => {
    expect(() => planAction(empty(), "u", request(), now)).toThrow(/no longer available/);
    const input = withGoal();
    input.tasks.push({ id: "open", title: "Already doing this", goalId: "g" });
    expect(() => planAction(input, "u", request(), now)).toThrow(/unfinished/);
    expect(() =>
      planAction(withGoal(), "u", { ...request(), start: "2026-03-07T10:00:00Z" }, now)
    ).toThrow(/future/);
    expect(scheduleRequestSchema.safeParse({ ...request(), userId: "other" }).success).toBe(false);
    expect(
      scheduleRequestSchema.safeParse({ ...request(), timezone: "Invalid/Zone" }).success
    ).toBe(false);
  });
  it("rejects clashes with calendar, recurring events, routines, and uncertain entries", () => {
    const input = withGoal(),
      req = request();
    input.events = [
      {
        id: "e",
        title: "Meeting",
        startTime: "2026-03-08T17:10:00Z",
        endTime: "2026-03-08T18:00:00Z",
      },
    ];
    expect(() => planAction(input, "u", req, now)).toThrow(/overlaps/);
    input.events = [
      {
        id: "r",
        title: "Weekly appointment",
        startTime: "2026-03-01T18:00:00Z",
        endTime: "2026-03-01T18:30:00Z",
        isRecurring: true,
        recurrenceRule: "FREQ=WEEKLY;BYDAY=SU",
      },
    ];
    expect(() => planAction(input, "u", req, now)).toThrow(/overlaps/);
    input.events = [{ ...input.events[0], recurrenceRule: "FREQ=MONTHLY;BYDAY=2SU" }];
    expect(() => planAction(input, "u", req, now)).toThrow(/could not be checked/);
    input.events = [];
    input.blocks = [
      { id: "b", title: "Weekly routine", dayOfWeek: 0, startTime: "10:00", endTime: "10:30" },
    ];
    expect(() => planAction(input, "u", req, now)).toThrow(/overlaps/);
    expect(
      agendaFor(input, Date.parse(req.start), Date.parse(req.end), req.timezone).items[0].kind
    ).toBe("routine");
  });
  it("shows a start-only task at its exact point without reserving a duration", () => {
    const input = withGoal();
    const req = request();
    const point = "2026-03-08T17:10:00.000Z";
    const start = Date.parse(point);
    input.tasks = [{ id: "point", title: "Check my notes", scheduledStart: point, scheduledEnd: null }];
    const projection = agendaFor(input, start, start + 1, req.timezone);
    expect(projection.uncertain).toEqual([]);
    expect(projection.items).toEqual([expect.objectContaining({ start: point, end: point, taskId: "point" })]);
    expect(agendaFor(input, start - 60000, start, req.timezone).items).toEqual([]);
    expect(collectOccurrences(input.tasks, input.events).items[0]).toMatchObject({ start: point, end: null });
    expect(planAction(input, "u", req, now).replay).toBe(false);
    expect(chooseSlot(input, [], {
      start: "2026-03-08", timezone: req.timezone, hour: 10, revision: 1, paused: false,
      steps: [], position: 0, lastVisit: now, log: [],
    }, now)).toBe("2026-03-08T17:00:00.000Z");

    input.tasks[0].scheduledEnd = "";
    const invalid = agendaFor(input, start, start + 1, req.timezone);
    expect(invalid).toEqual({ items: [], uncertain: ["Check my notes"] });
    expect(collectOccurrences(input.tasks, input.events).items).toEqual([]);
    expect(() => planAction(input, "u", req, now)).toThrow(/could not be checked/);
  });
  it("preserves the guided and timed transition identity when an exact occurrence moves", () => {
    const startTime = "2026-03-08T17:00:00.000Z", endTime = "2026-03-08T17:30:00.000Z";
    const movedStart = "2026-03-09T18:00:00.000Z", movedEnd = "2026-03-09T18:45:00.000Z";
    const event = { id: "series", title: "Weekly practice", startTime, endTime, isRecurring: true, recurrenceRule: "weekly" };
    const before = collectOccurrences([], [event], { start: Date.parse(startTime), end: Date.parse(endTime), timezone: "UTC" }).items[0];
    const revised = { ...event, linkedMeta: { recurrenceTimezone: "UTC", [calendarOccurrenceMetadataKey]: { [startTime]: {
      revision: 1, kind: "edited", originalEnd: endTime, timezone: "UTC",
      details: { title: "Moved practice", startTime: movedStart, endTime: movedEnd, eventType: "event", description: null, isAllDay: false, location: null, meetingLink: null },
    } } } };
    const after = collectOccurrences([], [revised], { start: Date.parse(movedStart), end: Date.parse(movedEnd), timezone: "UTC" }).items[0];
    expect(after).toMatchObject({ key: before.key, calendarSource: before.calendarSource, start: movedStart, title: "Moved practice" });
    expect(isGuidedComplete(after, new Set([guidedCalendarKey(before.calendarSource!)]))).toBe(true);
    expect(collectOccurrences([], [revised], { start: Date.parse(startTime), end: Date.parse(endTime), timezone: "UTC" }).items).toEqual([]);
  });
  it("projects a local multi-day timeline with DST, owner-only links and exact series sources", () => {
    const zone = "America/Los_Angeles";
    const [start, end] = agendaDateBounds("2026-03-07", 3, zone);
    expect((end - start) / 3600000).toBe(71);
    expect(() => agendaDateBounds("2026-03-07", 43, zone)).toThrow();
    expect(() => agendaDateBounds("2026-02-30", 1, zone)).toThrow();

    const recurring = { id: "movement", title: "Evening practice", eventType: "workout", isRecurring: true,
      startTime: "2026-03-08T05:30:00.000Z", endTime: "2026-03-08T06:00:00.000Z",
      recurrenceRule: "daily", recurrenceEndDate: "2026-03-08" };
    const projectedStart = "2026-03-09T04:30:00.000Z";
    const result = agendaFor({
      events: [recurring, { id: "imported", title: "Imported", external: true, allDay: true,
        startTime: "2026-03-08T08:00:00.000Z", endTime: "2026-03-09T07:00:00.000Z" }],
      tasks: [{ id: "task", title: "Prepare", scheduledStart: "2026-03-08T17:00:00.000Z", scheduledEnd: "2026-03-08T17:30:00.000Z" }],
      blocks: [{ id: "routine", title: "Journal", dayOfWeek: 0, startTime: "08:00", endTime: "08:30" }],
      guidedCalendarReports: [{ occurrenceKey: JSON.stringify([recurring.id, projectedStart]), eventId: recurring.id,
        title: recurring.title, status: "partial", reportedAt: projectedStart }],
    }, start, end, zone);
    expect(result.uncertain).toEqual([]);
    expect(result.items.filter(item => item.eventType === "workout").map(item => item.start)).toEqual([recurring.startTime, projectedStart]);
    const instance = result.items.find(item => item.start === projectedStart)!;
    expect(instance).toMatchObject({ calendarSource: { eventId: "movement", occurrenceStart: projectedStart, timezone: zone }, guidedStatus: "partial" });
    expect(instance.calendarEventId).toBeUndefined();
    expect(isGuidedCalendarOccurrence(recurring, instance.calendarSource!)).toBe(true);
    expect(isGuidedCalendarOccurrence(recurring, { ...instance.calendarSource!, occurrenceStart: "2026-03-09T05:30:00.000Z" })).toBe(false);
    const fixed = { ...recurring, linkedMeta: { recurrenceTimezone: zone } };
    const crossDeviceRange = agendaDateBounds("2026-03-09", 1, "UTC");
    const crossDevice = agendaFor({ events: [fixed], tasks: [], blocks: [] }, ...crossDeviceRange, "UTC");
    expect(crossDevice.items).toEqual([expect.objectContaining({ id: instance.id, calendarSource: instance.calendarSource })]);
    expect(collectOccurrences([], [fixed], { start: crossDeviceRange[0], end: crossDeviceRange[1], timezone: "UTC" }).items)
      .toEqual([expect.objectContaining({ start: projectedStart, calendarSource: instance.calendarSource })]);
    expect(isGuidedCalendarOccurrence(fixed, { ...instance.calendarSource!, timezone: "UTC" })).toBe(true);
    expect(result.items.find(item => item.title === "Imported")).toMatchObject({ external: true, allDay: true });
    expect(result.items.find(item => item.title === "Imported")?.calendarSource).toBeUndefined();
    expect(result.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: "task", taskId: "task" }),
      expect.objectContaining({ kind: "routine", scheduleBlockId: "routine" }),
    ]));
  });

  it("skips invalid monthly dates and leaves an explicitly moved task mirror at its saved event time", () => {
    const zone = "America/Los_Angeles";
    const [start, end] = agendaDateBounds("2026-02-28", 42, zone);
    const monthly = { id: "monthly", title: "Month-end review", startTime: "2026-01-31T17:00:00.000Z",
      endTime: "2026-01-31T17:30:00.000Z", isRecurring: true, recurrenceRule: "monthly" };
    const mirror = { id: "mirror", title: "Moved task", startTime: "2026-05-08T17:00:00.000Z", endTime: "2026-05-08T17:30:00.000Z",
      linkedId: "moved-task", linkedType: "task", linkedRoute: "/my-plan" };
    const items = agendaFor({ events: [monthly, mirror], blocks: [], tasks: [{ id: "moved-task", title: "Moved task",
      scheduledStart: "2026-03-05T17:00:00.000Z", scheduledEnd: "2026-03-05T17:30:00.000Z" }] }, start, end, zone).items;
    expect(items.map(item => item.start)).toEqual(["2026-03-31T16:00:00.000Z"]);
  });

  it("keeps a moved task mirror to one transition and leaves all-day records in the timeline", () => {
    const event = { id: "mirror", title: "Moved task", startTime: "2026-03-08T18:00:00.000Z", endTime: "2026-03-08T18:30:00.000Z",
      linkedId: "moved-task", linkedType: "task", linkedRoute: "/my-plan" };
    const allDay = { id: "all-day", title: "Rest day", startTime: "2026-03-08T00:00:00.000Z", endTime: "2026-03-08T23:59:00.000Z",
      linkedMeta: { isAllDay: true } };
    const tasks = [{ id: "moved-task", title: event.title, scheduledStart: "2026-03-08T17:00:00.000Z", scheduledEnd: "2026-03-08T17:30:00.000Z" }];
    const events = [event, allDay];
    const transitions = collectOccurrences(tasks, events).items;
    expect(transitions).toEqual([expect.objectContaining({ start: event.startTime,
      calendarSource: { eventId: event.id, occurrenceStart: null } })]);
    expect(reminderIdentity(transitions[0])).toEqual({ id: "task:moved-task", kind: "task" });
    const timeline = agendaFor({ events, tasks, blocks: [] }, ...agendaDateBounds("2026-03-08", 1, "UTC"), "UTC").items;
    expect(timeline.map(item => item.title)).toEqual([allDay.title, event.title]);
    expect(timeline[0].allDay).toBe(true);
  });

  it("deduplicates schedule blocks only by explicit valid links, including a renamed and moved event", () => {
    const block = { id: "schedule", title: "Practice", dayOfWeek: 0, startTime: "10:00", endTime: "10:30" };
    const independent = { id: "independent", title: block.title, startTime: "2026-03-08T10:00:00.000Z", endTime: "2026-03-08T10:30:00.000Z" };
    const moved = { id: "mirror", title: "Renamed practice", startTime: "2026-03-09T12:00:00.000Z", endTime: "2026-03-09T12:30:00.000Z",
      isRecurring: true, recurrenceRule: "weekly", linkedType: "schedule", linkedId: block.id };
    const [start, end] = agendaDateBounds("2026-03-08", 2, "UTC");
    const range = { start, end, timezone: "UTC", blocks: [block] };
    const rows = (events: Parameters<typeof agendaFor>[0]["events"]) =>
      agendaFor({ events, tasks: [], blocks: [block] }, start, end, "UTC").items;
    expect(rows([independent]).map(row => row.kind)).toEqual(["event", "routine"]);
    expect(collectOccurrences([], [independent], range).items.map(row => row.kind)).toEqual(["event", "routine"]);
    expect(rows([independent, moved]).map(row => row.title)).toEqual([independent.title, moved.title]);
    expect(collectOccurrences([], [independent, moved], range).items.map(row => row.title)).toEqual([independent.title, moved.title]);
    const [onlySunday, untilMonday] = agendaDateBounds("2026-03-08", 1, "UTC");
    expect(agendaFor({ events: [moved], tasks: [], blocks: [block] }, onlySunday, untilMonday, "UTC").items).toEqual([]);
    expect(collectOccurrences([], [moved], { ...range, start: onlySunday, end: untilMonday }).items).toEqual([]);

    const unsupported = { ...moved, recurrenceRule: "FREQ=MONTHLY;BYDAY=2MO" };
    const invalid = { ...moved, endTime: moved.startTime };
    for (const rejectedMirror of [unsupported, invalid, { ...moved, external: true }]) {
      expect(rows([rejectedMirror]).some(row => row.scheduleBlockId === block.id)).toBe(true);
      expect(collectOccurrences([], [rejectedMirror], range).items.some(row => row.kind === "routine" && row.sourceId === block.id)).toBe(true);
    }
  });
});
