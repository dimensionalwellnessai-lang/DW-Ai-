import { describe, expect, it } from "vitest";
import { hasMissedPreviousCheckIn } from "../lib/check-in-history";
describe("first check-in opportunity",()=>{
 const now=new Date("2026-12-29T02:30:00Z");
 it("does not invent a missed day for a new account across UTC midnight",()=>{
  expect(hasMissedPreviousCheckIn("2026-12-28T18:30:00Z",now,false)).toBe(false);
  expect(hasMissedPreviousCheckIn(now,now,false)).toBe(false);
 });
 it("counts only established prior opportunities without a recorded check-in",()=>{
  expect(hasMissedPreviousCheckIn("2026-12-27T02:30:00Z",now,false)).toBe(true);
  expect(hasMissedPreviousCheckIn("2026-12-27T02:30:00Z",now,true)).toBe(false);
  expect(hasMissedPreviousCheckIn("2026-12-30T00:00:00Z",now,false)).toBe(false);
  expect(hasMissedPreviousCheckIn("invalid",now,false)).toBe(false);
  expect(hasMissedPreviousCheckIn(undefined,now,false)).toBe(false);
 });
});
