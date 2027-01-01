import { it, expect } from "vitest";
import {
  intent,
  change,
  left,
  begin,
  practice,
  kinds,
  starter,
  planSchema,
  sessionSchema,
  agendaPlan,
  scheduledAgendaPlan,
  feedback,
  reportGuidedCalendar,
  isSameGuidedActivity,
} from "@shared/together";
import { video } from "@shared/guided-workout";
import { guidedCalendarKey, guidedCalendarSource } from "@shared/guided-calendar-outcome";
it("handles direct invitations and leaves unrelated chat alone", () => {
  expect(intent("DW, cook with me!")).toEqual({ kind: "cook" });
  expect(intent("Can you work out with me?")).toEqual({ kind: "workout" });
  expect(intent("Do this with me")).toEqual({});
  expect(intent("Don't pray with me")).toBeNull();
  expect(intent("I want to discuss my workout")).toBeNull();
  expect(intent("Please shop with me and place an order")).toBeNull();
});
it("all templates run, skip and return without inventing completion", () => {
  for (const kind of kinds) {
    let s = begin(planSchema.parse(starter(kind)));
    for (let i = 0; i < s.plan.steps.length; i++) s = change(s, "skip", 0);
    expect(sessionSchema.parse(s).index).toBe(s.plan.steps.length);
    expect(feedback(s)).toContain("0 steps confirmed");
    expect(change(s, "back", 0).index).toBe(s.index - 1);
    expect(change(s, "done", 0)).toEqual(s);
  }
});
it("uses real elapsed time and never completes work from a deadline", () => {
  const start = change(begin(starter("pray")), "start", 1000);
  expect(left(start, 61000)).toBe(60);
  const pause = change(start, "pause", 61000);
  expect(left(pause, 200000)).toBe(60);
  const resumed = change(pause, "start", 200000);
  expect(left(resumed, 260001)).toBe(0);
  expect(resumed.marks).toEqual([]);
  expect(change(resumed, "done", 260001).marks).toEqual(["done"]);
});
it("preserves movement order and keeps user-specific notes separate from generic presets", () => {
  const plan = agendaPlan({ title: "Monday", description: video("wall") + " " + video("chair") });
  expect(plan.steps.filter((s) => s.move).map((s) => s.move)).toEqual(["wall", "chair"]);
  const w = practice(["chair"], 2, 8);
  expect(w.steps.map((s) => s.seconds)).toEqual([0, 0, 45, 0]);
  expect(planSchema.safeParse({ ...w, steps: [] }).success).toBe(false);
  expect(sessionSchema.safeParse({ ...begin(w), index: 4 }).success).toBe(false);
});

it("guides only saved instructions and displays demonstration and reference links separately", () => {
  const source = guidedCalendarSource({ id: "owned-workout", startTime: "2026-12-30T17:00:00Z" })!;
  const guide = scheduledAgendaPlan({
    title: "Fictional movement",
    calendarSource: source,
    description: [
      "Fictional movement",
      "- Wall push-up · 2 sets of 6 reps",
      video("wall"),
      "Go for an easy [indoor walk](https://example.test/walk).",
      "Resources: [Warm-up reference](https://example.test/warm-up)",
      video("wall"),
    ].join("\n"),
  }, "workout");
  expect(planSchema.parse(guide)).toEqual({
    kind: "workout",
    title: "Fictional movement",
    calendarSource: source,
    steps: [
      { text: "Wall push-up · 2 sets of 6 reps", seconds: 0, move: "wall" },
      { text: "Go for an easy indoor walk.", seconds: 0 },
    ],
    resources: [
      { href: video("wall"), label: "Wall push-up demonstration" },
      { href: "https://example.test/walk", label: "indoor walk" },
      { href: "https://example.test/warm-up", label: "Warm-up reference" },
    ],
  });
  expect(scheduledAgendaPlan({ title: "Resources only", description: video("walk"), calendarSource: source }, "workout")).toBeNull();
});

it("uses a stable one-off calendar source across moves and an exact anchor for recurring events", () => {
  const event = { id: "own-event", startTime: "2026-12-28T17:00:00Z" };
  const moved = { ...event, startTime: "2026-12-29T19:00:00-08:00" };
  expect(guidedCalendarKey(guidedCalendarSource(event)!)).toBe(
    guidedCalendarKey(guidedCalendarSource(moved)!),
  );
  expect(guidedCalendarSource({ ...moved, isRecurring: true })?.occurrenceStart).toBe(
    "2026-12-30T03:00:00.000Z",
  );
  expect(guidedCalendarSource({ ...moved, isRecurring: true, startTime: "19:00" })).toBeUndefined();
  expect(guidedCalendarKey(guidedCalendarSource({ ...event, isRecurring: true })!)).not.toBe(
    guidedCalendarKey(guidedCalendarSource({ ...moved, isRecurring: true })!),
  );
});

it("explicit reporting pauses a calendar session without adding marks and permits safe retry and continuation", () => {
  const source = { eventId: "owned-event", occurrenceStart: null };
  const original = { revision: 2, session: change(begin({ ...starter("pray"), calendarSource: source }), "start", 1_000) };
  expect(original.session.calendarReceipt).toBeUndefined();
  const paused = reportGuidedCalendar(original, 2, "continue_later", 61_000)!;
  expect(paused).toMatchObject({
    revision: 3,
    session: {
      index: 0, marks: [], deadline: null, remaining: 60,
      calendarReceipt: { revision: 3, status: "continue_later" },
    },
  });
  expect(reportGuidedCalendar(paused, 2, "continue_later", 62_000)).toBe(paused);
  expect(reportGuidedCalendar(paused, 2, "completed", 62_000)).toBeNull();
  const partial = reportGuidedCalendar(paused, 3, "partial", 62_000)!;
  expect(reportGuidedCalendar(partial, 4, "completed", 63_000)?.session).toMatchObject({
    index: 0, marks: [], calendarReceipt: { status: "completed" },
  });
  expect(reportGuidedCalendar({ revision: 0, session: begin(starter("ready")) }, 0, "completed", 1_000)).toBeNull();
});

it("resumes the saved steps for a moved or renamed event instead of proposing a replacement", () => {
  const calendarSource = { eventId: "one-off", occurrenceStart: null };
  const saved = { ...starter("ready"), calendarSource };
  const reopened = { ...starter("study"), calendarSource, title: "New calendar title" };
  expect(isSameGuidedActivity(saved, reopened)).toBe(true);
  expect(isSameGuidedActivity(saved, { ...reopened, calendarSource: { ...calendarSource, eventId: "different" } })).toBe(false);
  const generic = starter("ready");
  expect(isSameGuidedActivity(generic, { steps: generic.steps, title: generic.title, kind: generic.kind })).toBe(true);
});

it("resumes a task by its saved ID and distinguishes two occurrences of the same routine", () => {
  const task = { ...starter("study"), scheduledSource: { kind: "task" as const, id: "task-1" } };
  expect(isSameGuidedActivity(task, { ...task, title: "Updated title" })).toBe(true);
  expect(isSameGuidedActivity(task, { ...task, scheduledSource: { kind: "task", id: "task-2" } })).toBe(false);
  expect(isSameGuidedActivity(task, starter("study"))).toBe(false);

  const routine = {
    ...starter("ready"),
    scheduledSource: {
      kind: "routine" as const, id: "routine-1", occurrenceStart: "2026-12-30T01:00:00.000Z", timezone: "America/Los_Angeles",
    },
  };
  expect(planSchema.safeParse(routine).success).toBe(true);
  expect(planSchema.safeParse({ ...routine, scheduledSource: { ...routine.scheduledSource, timezone: "fictional" } }).success).toBe(false);
  expect(planSchema.safeParse({ ...routine, calendarSource: { eventId: "owner-event", occurrenceStart: null } }).success).toBe(false);
  expect(isSameGuidedActivity(routine, { ...routine })).toBe(true);
  expect(isSameGuidedActivity(routine, {
    ...routine, scheduledSource: { ...routine.scheduledSource, occurrenceStart: "2026-12-31T01:00:00.000Z" },
  })).toBe(false);
});
