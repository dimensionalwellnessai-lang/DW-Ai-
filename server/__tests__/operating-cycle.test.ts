import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import {
  buildOperatingCycle,
  dayBounds,
  agendaFor,
  isCycleTaskMirror,
  type CycleInput,
  type ScheduleRequest,
} from "@shared/operating-cycle";
import { planAction, scheduleRequestSchema } from "../lib/operating-cycle-action";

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
    input.events = [{ ...input.events[0], recurrenceRule: "FREQ=MONTHLY" }];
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
});
