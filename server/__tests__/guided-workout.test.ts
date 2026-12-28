import { it, expect } from "vitest";
import {
  asksForWorkout,
  workoutReply,
  fromNotes,
  ids,
  video,
  suggest,
  logSchema,
  instructions,
} from "@shared/guided-workout";
it("round trips the guided catalog in calendar order", () => {
  const reversed = ids.slice().reverse();
  expect(fromNotes(instructions(reversed, 2, 8))).toEqual(reversed);
  expect(new Set(ids.map(video)).size).toBe(ids.length);
  expect(fromNotes("https://example.org/watch?v=unknown")).toEqual([]);
});
it("respects constraints", () => {
  expect(suggest("strength", false, false, false)).toEqual(["march", "chair", "wall", "cool"]);
  expect(suggest("strength", true, true, true)).toEqual(["shoulder", "knee", "press", "arm"]);
});
it("answers explicit workout questions locally without reflecting arbitrary notes", () => {
  expect(asksForWorkout("Show me my workout videos")).toBe(true);
  expect(asksForWorkout("Cancel my workout")).toBe(false);
  const reply = workoutReply([{ description: "private notes " + video("wall") }]);
  expect(reply).not.toContain("private notes");
  expect(reply).toContain(video("wall"));
  expect(workoutReply([])).not.toContain("youtube.com");
});
it("accepts only explicit positive activity without owner overrides", () => {
  const payload = {
    requestId: "f49ad662-1292-45d5-a2a0-dd5f0d26c92d",
    effort: "hard",
    entries: [{ move: "wall", values: [7, 6] }],
  };
  expect(logSchema.safeParse(payload).success).toBe(true);
  for (const bad of [
    { userId: "other" },
    { entries: [] },
    { entries: [{ move: "wall", values: [0] }] },
    { entries: payload.entries.concat(payload.entries) },
  ])
    expect(logSchema.safeParse({ ...payload, ...bad }).success).toBe(false);
});
