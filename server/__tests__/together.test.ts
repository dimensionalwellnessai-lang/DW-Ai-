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
  feedback,
} from "@shared/together";
import { video } from "@shared/guided-workout";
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
