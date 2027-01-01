import { expect, it } from "vitest";
import { journeyView, JOURNEY_LENGTH, lessonForDay } from "@shared/transformation";
import { practiceExample } from "./practice-examples";

it("matches every default lesson to a distinct worked example without advancing progress", () => {
  const seen = new Set<string>();
  for (let day = 1; day <= JOURNEY_LENGTH; ++day) {
    const view = journeyView("active", day - 1);
    const before = JSON.stringify(view);
    const example = practiceExample(view.lesson!);
    expect(example, "Day " + day).toBeTruthy();
    expect(example).not.toBe(view.lesson!.practice);
    expect(JSON.stringify(view)).toBe(before);
    seen.add(example!);
  }
  expect(seen.size).toBe(90);
});

it("protects custom lessons from another lesson’s example at the same position", () => {
  const lesson = lessonForDay(38)!;
  expect(practiceExample(lesson)).toMatch(/original study/);
  for (const field of ["title", "practice", "reflection"]) {
    expect(practiceExample({ ...lesson, [field]: "Custom lesson" })).toBeUndefined();
  }
  expect(practiceExample({ ...lesson, day: 91 })).toBeUndefined();
});
