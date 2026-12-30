import {describe,it,expect} from "vitest";
import {defaultInteraction,detectSupport,quietAllows,quietActive,permitsTool,supportDomain,type SupportMode} from "@shared/support-modes";
import {adjustDay,dayCheckFromMessage,dayConditions} from "@shared/day-adjustment";
import {agendaFor, dayBounds} from "@shared/operating-cycle";
import {guidedCalendarKey, type GuidedCalendarReport} from "@shared/guided-calendar-outcome";
import {buildTransitionView} from "@shared/transitions";
describe("universal support preference and intent fences",()=>{
 const cases:[string,SupportMode][]=[
 ["Could you prepare a lesson for me?","execute"],["Cook with me","together"],["Teach me how to make this meal","teach"],["Help me figure out what happened","think"],["Remind me to check the oven in 10 minutes","remind"],["Hold me accountable for practicing","accountable"],["I just want to vent, no advice","listen"],["Keep me company while I clean","company"],["Give me some space for the rest of the evening","space"]];
 it.each(cases)("recognizes %s", (text,mode)=>expect(detectSupport(text).modes).toEqual([mode]));
 it("explicit request overrides domain default, combines modes, handles correction",()=>{
  const pref={...defaultInteraction,defaults:{nutrition:["teach" as const]}};
  expect(detectSupport("What's for dinner?",pref,supportDomain("meal","")).modes).toEqual(["teach"]);
  expect(detectSupport("Teach me and do it with me",pref).modes).toEqual(["teach","together"]);
  expect(detectSupport("Teach me. Actually, keep me company",pref).modes).toEqual(["company"]);
  expect(detectSupport("I'm overwhelmed by cleaning").ambiguous).toBe(true);
 });
 it("does not mistake hypothetical or quoted commands, narration, or listening for authorization",()=>{
  for(const text of ['What if I create a goal?','"Create a goal"', "I could create a goal","I just want to vent about creating a goal","Teach me how to create a goal","Don't create a goal"])expect(permitsTool(text,"create_goal",detectSupport(text))).toBe(false);
  expect(permitsTool("Please create a goal for study","create_goal",detectSupport("Please create a goal for study"))).toBe(true);
 });
 it("honors quiet, independently permitted reminders, expiry and explicit resume",()=>{
  const now=Date.parse("2027-01-01T04:00:00Z");
  const state={...defaultInteraction,active:["space" as const],quiet:{enabled:true,until:new Date(now+60000).toISOString(),keepScheduleReminders:true,keepCustomReminders:false}};
  expect(quietActive(state,now)).toBe(true);expect(quietAllows(state,"transition",now)).toBe(true);expect(quietAllows(state,"custom",now)).toBe(false);expect(quietAllows(state,"daily",now)).toBe(false);
  expect(quietAllows(state,"daily",now+60001)).toBe(true);expect(detectSupport("Hello",state,"general",now+60001).modes).toEqual([]);
  expect(detectSupport("I'm ready to talk",state).quiet).toBe("resume");
 });
 it("protects the reported first action and no fabricated completion in late morning",()=>{
  const check=dayCheckFromMessage("I woke up later, interrupted sleep, neutral, I want to be by myself today, haven't had my water, I'm about to get in the shower.")!;
  expect(check.conditions).toEqual(["late","poor_sleep","solitude"]);expect(check.waterAfter).toBe(true);
  const result=adjustDay(check,[],Date.now(),true);expect(result.first).toContain("shower");expect(result.guidance.join(" ")).toContain("water");expect(result.unchanged).toBe(true);
 });
 it.each(dayConditions)("returns read-only adjustment for %s",condition=>{
  const result=adjustDay({conditions:[condition]},[],Date.now());expect(result.unchanged).toBe(true);expect(result.first.length).toBeGreaterThan(0);
 });
});

it("keeps a completed guided occurrence out of the next action without completing another occurrence", () => {
  const now = new Date("2026-12-31T02:10:00Z");
  const zone = "America/Los_Angeles";
  const started = "2026-12-31T02:00:00.000Z";
  const finished = "2026-12-31T02:25:00.000Z";
  const workout = { id: "fictional-workout", title: "Workout", startTime: started, endTime: finished };
  const other = { id: "fictional-reading", title: "Reading", startTime: "2026-12-31T03:00:00.000Z", endTime: "2026-12-31T03:25:00.000Z" };
  const report: GuidedCalendarReport = {
    occurrenceKey: guidedCalendarKey({ eventId: workout.id, occurrenceStart: null }),
    eventId: workout.id, title: workout.title, reportedAt: now, status: "completed",
  };
  const events = [workout, other];
  const agenda = agendaFor({ events, tasks: [], blocks: [], guidedCalendarReports: [report] }, ...dayBounds(now.getTime(), zone), zone);
  expect(agenda.items.find(item => item.calendarEventId === workout.id)?.completed).toBe(true);
  expect(adjustDay({ conditions: ["low_energy"] }, agenda.items, now.getTime()).nextCommitment?.calendarEventId).toBe(other.id);
  const view = buildTransitionView([], events, [], {enabled: true, timeZone: zone, leadMinutes: 15, notificationsEnabled: false}, now, [], new Set([report.occurrenceKey]));
  expect(view.now).toBeNull();
  expect(view.next?.sourceId).toBe(other.id);
});
